import type { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { addDays, parseDateRange } from '../utils/dates';
import { canTransition, isWithinAvailability, validateSessionTimes } from '../utils/bookingRules';
import { buildPageMeta, getPagination } from '../utils/pagination';
import type { CreateBookingInput, ListBookingsQuery } from '../validators/booking.validators';
import { createNotification } from './notificationService';
import { syncMembershipStatuses } from './membershipService';

const bookingInclude = {
  member: { select: { id: true, user: { select: { firstName: true, lastName: true, email: true } } } },
  trainer: { select: { id: true, specialization: true, user: { select: { firstName: true, lastName: true } } } },
} satisfies Prisma.TrainerBookingInclude;

const BLOCKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED']; // statuses that occupy a time slot

// Two bookings overlap when: existing.start < new.end AND existing.end > new.start
function overlapFilter(start: Date, end: Date) {
  return { startTime: { lt: end }, endTime: { gt: start } };
}

export async function createBooking(user: AuthUser, input: CreateBookingInput) {
  // 1. Who is the session for?
  let memberId: number;
  if (user.role === 'MEMBER') {
    if (!user.memberId) throw new AppError(403, 'Member profile not found.');
    memberId = user.memberId; // members can only book for themselves, whatever the body says
  } else if (user.role === 'ADMIN') {
    if (!input.memberId) throw new AppError(400, 'memberId is required when an admin books a session.');
    memberId = input.memberId;
  } else {
    throw new AppError(403, 'You do not have permission to create bookings.');
  }

  // 2. Basic time validation (pure rules, no database).
  const timeError = validateSessionTimes(input.startTime, input.endTime);
  if (timeError) throw new AppError(400, timeError);

  return prisma.$transaction(async (tx) => {
    // 3. Lock the trainer row. Concurrent requests for the SAME trainer queue up here, so the
    //    overlap check below cannot be fooled by two requests running at the same instant.
    await tx.$queryRaw`SELECT id FROM "Trainer" WHERE id = ${input.trainerId} FOR UPDATE`;

    const trainer = await tx.trainer.findUnique({
      where: { id: input.trainerId },
      include: { availability: true, user: { select: { id: true, isActive: true } } },
    });
    if (!trainer) throw new AppError(404, 'Trainer not found.');
    if (!trainer.isActive || !trainer.isAvailable || !trainer.user.isActive) {
      throw new AppError(400, 'This trainer is not accepting bookings right now.');
    }

    const member = await tx.member.findUnique({
      where: { id: memberId },
      include: { user: { select: { isActive: true } } },
    });
    if (!member || !member.user.isActive) throw new AppError(404, 'Member not found or inactive.');

    // 4. The member needs a valid membership that covers the whole session.
    await syncMembershipStatuses(tx);
    const coveringMembership = await tx.membership.findFirst({
      where: {
        memberId,
        status: { in: ['ACTIVE', 'PENDING'] },
        startDate: { lte: input.startTime },
        endDate: { gte: input.endTime },
      },
    });
    if (!coveringMembership) {
      throw new AppError(403, 'The member needs an active membership that covers the session time.');
    }

    // 5. Trainer weekly availability (only enforced when the trainer has defined slots).
    if (trainer.availability.length > 0 && !isWithinAvailability(trainer.availability, input.startTime, input.endTime)) {
      throw new AppError(400, "The session is outside the trainer's available hours.");
    }

    // 6. Conflict checks.
    const trainerConflict = await tx.trainerBooking.findFirst({
      where: { trainerId: input.trainerId, status: { in: BLOCKING_STATUSES }, ...overlapFilter(input.startTime, input.endTime) },
    });
    if (trainerConflict) throw new AppError(409, 'The trainer is already booked for part of this time.');

    const memberConflict = await tx.trainerBooking.findFirst({
      where: { memberId, status: { in: BLOCKING_STATUSES }, ...overlapFilter(input.startTime, input.endTime) },
    });
    if (memberConflict) throw new AppError(409, 'The member already has a session at this time.');

    // 7. Save the booking, notify the trainer, write the activity log.
    const booking = await tx.trainerBooking.create({
      data: {
        memberId,
        trainerId: input.trainerId,
        startTime: input.startTime,
        endTime: input.endTime,
        status: 'CONFIRMED',
        notes: input.notes,
      },
      include: bookingInclude,
    });
    await createNotification(tx, {
      userId: trainer.user.id,
      title: 'New session booked',
      message: `${booking.member.user.firstName} ${booking.member.user.lastName} booked a session on ${input.startTime.toISOString()}.`,
      type: 'BOOKING',
    });
    await logActivity(tx, {
      actorId: user.id,
      action: 'BOOKING_CREATED',
      entity: 'TrainerBooking',
      entityId: booking.id,
      details: `Booked trainer #${input.trainerId} for member #${memberId}`,
    });
    return booking;
  });
}

// Each role sees a different slice of bookings. The filter is forced by the SERVER, not the client.
export async function listBookings(user: AuthUser, query: ListBookingsQuery) {
  const and: Prisma.TrainerBookingWhereInput[] = [];

  if (user.role === 'MEMBER') and.push({ memberId: user.memberId ?? -1 });
  else if (user.role === 'TRAINER') and.push({ trainerId: user.trainerId ?? -1 });
  else if (user.role !== 'ADMIN') throw new AppError(403, 'You do not have access to bookings.');
  else {
    if (query.memberId) and.push({ memberId: query.memberId });
    if (query.trainerId) and.push({ trainerId: query.trainerId });
  }

  if (query.status) and.push({ status: query.status });
  if (query.from || query.to) {
    const { start, end } = parseDateRange(query.from, query.to, 365);
    and.push({ startTime: { gte: start, lte: end } });
  }
  const now = new Date();
  if (query.when === 'upcoming') {
    and.push({ endTime: { gte: now }, status: { in: BLOCKING_STATUSES } });
  } else if (query.when === 'past') {
    and.push({ OR: [{ endTime: { lt: now } }, { status: { in: ['CANCELLED', 'COMPLETED'] } }] });
  }

  const where: Prisma.TrainerBookingWhereInput = { AND: and };
  const [items, total] = await prisma.$transaction([
    prisma.trainerBooking.findMany({
      where,
      include: bookingInclude,
      orderBy: { startTime: query.when === 'past' ? 'desc' : 'asc' },
      ...getPagination(query),
    }),
    prisma.trainerBooking.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

function assertCanSeeBooking(user: AuthUser, booking: { memberId: number; trainerId: number }) {
  const allowed =
    user.role === 'ADMIN' ||
    (user.role === 'MEMBER' && user.memberId === booking.memberId) ||
    (user.role === 'TRAINER' && user.trainerId === booking.trainerId);
  if (!allowed) throw new AppError(403, 'You do not have access to this booking.');
}

export async function getBooking(id: number, user: AuthUser) {
  const booking = await prisma.trainerBooking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw new AppError(404, 'Booking not found.');
  assertCanSeeBooking(user, booking);
  return booking;
}

export async function updateBookingStatus(id: number, newStatus: BookingStatus, user: AuthUser) {
  const booking = await prisma.trainerBooking.findUnique({ where: { id } });
  if (!booking) throw new AppError(404, 'Booking not found.');
  assertCanSeeBooking(user, booking);

  const now = new Date();
  if (user.role === 'MEMBER') {
    if (newStatus !== 'CANCELLED') throw new AppError(403, 'Members can only cancel their bookings.');
    if (booking.startTime <= now) throw new AppError(400, 'You cannot cancel a session that has already started.');
  }
  if (!canTransition(booking.status, newStatus)) {
    throw new AppError(400, `A ${booking.status.toLowerCase()} booking cannot be changed to ${newStatus.toLowerCase()}.`);
  }
  if (newStatus === 'COMPLETED' && booking.startTime > now) {
    throw new AppError(400, 'A session can only be completed after it has started.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.trainerBooking.update({
      where: { id },
      data: { status: newStatus, cancelledAt: newStatus === 'CANCELLED' ? now : undefined },
      include: bookingInclude,
    });
    await logActivity(tx, {
      actorId: user.id,
      action: newStatus === 'CANCELLED' ? 'BOOKING_CANCELLED' : 'BOOKING_STATUS_CHANGED',
      entity: 'TrainerBooking',
      entityId: id,
      details: `Booking #${id}: ${booking.status} -> ${newStatus}`,
    });
    return updated;
  });
}

// Busy time ranges for one trainer (no member details) so members can pick a free time.
export async function getTrainerBusySlots(trainerId: number, from?: string, to?: string) {
  const range = from || to ? parseDateRange(from, to, 14) : { start: new Date(), end: addDays(new Date(), 14) };
  return prisma.trainerBooking.findMany({
    where: {
      trainerId,
      status: { in: BLOCKING_STATUSES },
      startTime: { lte: range.end },
      endTime: { gte: range.start },
    },
    select: { startTime: true, endTime: true },
    orderBy: { startTime: 'asc' },
  });
}
