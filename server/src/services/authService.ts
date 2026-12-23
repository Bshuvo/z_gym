import bcrypt from 'bcrypt';
import { prisma } from '../config/prisma';
import { safeUserSelect } from '../models/selects';
import type { AuthUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { hashPassword, verifyPassword } from '../utils/password';
import { signToken } from '../utils/token';

// A throw-away hash so an unknown email takes about as long as a wrong password
// (avoids leaking which emails exist through response timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordOk) throw new AppError(401, 'Invalid email or password.');
  if (!user.isActive) throw new AppError(403, 'Your account has been deactivated. Contact the gym.');

  const token = signToken({ userId: user.id, role: user.role });
  return { token, user: await getCurrentUserProfile(user.id) };
}

export async function getCurrentUserProfile(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...safeUserSelect,
      member: {
        select: {
          id: true,
          qrCode: true,
          dateOfBirth: true,
          gender: true,
          address: true,
          emergencyContact: true,
          joinedAt: true,
        },
      },
      trainer: {
        select: { id: true, specialization: true, experienceYears: true, bio: true, isAvailable: true },
      },
    },
  });
  if (!user) throw new AppError(404, 'User not found.');
  return user;
}

interface ProfileInput {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  dateOfBirth?: Date | null;
  gender?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
  bio?: string | null;
}

function hasValues(object: Record<string, unknown>) {
  return Object.values(object).some((value) => value !== undefined);
}

export async function updateOwnProfile(user: AuthUser, input: ProfileInput) {
  const memberData = {
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    address: input.address,
    emergencyContact: input.emergencyContact,
  };
  const trainerData = { bio: input.bio };

  await prisma.user.update({
    where: { id: user.id },
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      ...(user.memberId && hasValues(memberData) ? { member: { update: memberData } } : {}),
      ...(user.trainerId && hasValues(trainerData) ? { trainer: { update: trainerData } } : {}),
    },
  });
  return getCurrentUserProfile(user.id);
}

export async function changeOwnPassword(userId: number, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, 'User not found.');
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(400, 'Your current password is incorrect.');
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword) },
  });
}
