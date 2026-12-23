// Development seed data. Run with:  npm run prisma:seed   (from /server)
// Creates demo accounts, plans, memberships, payments, attendance, bookings and a workout plan.
// All accounts share the password in SEED_PASSWORD (default "ChangeMe123"). DEVELOPMENT ONLY.
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);
const utcDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo data in production.');
  }
  if (await prisma.user.findUnique({ where: { email: 'admin@zgym.example' } })) {
    console.log('Seed data already exists. Nothing to do. (Reset with: npx prisma migrate reset)');
    return;
  }

  const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD ?? 'ChangeMe123', 10);

  // ----- Staff -----
  await prisma.user.create({
    data: { email: 'admin@zgym.example', passwordHash, firstName: 'Ava', lastName: 'Admin', role: 'ADMIN' },
  });
  await prisma.user.create({
    data: { email: 'reception@zgym.example', passwordHash, firstName: 'Rita', lastName: 'Reception', role: 'RECEPTIONIST' },
  });

  // ----- Trainers (with weekly availability: Mon-Fri 09:00-17:00 gym time) -----
  const trainerData = [
    { email: 'trainer1@zgym.example', firstName: 'Tom', lastName: 'Strong', specialization: 'Strength & Conditioning', experienceYears: 8 },
    { email: 'trainer2@zgym.example', firstName: 'Yara', lastName: 'Flex', specialization: 'Yoga & Mobility', experienceYears: 5 },
  ];
  const trainers = [];
  for (const t of trainerData) {
    trainers.push(
      await prisma.trainer.create({
        data: {
          specialization: t.specialization,
          experienceYears: t.experienceYears,
          bio: `${t.firstName} helps members build sustainable habits.`,
          user: { create: { email: t.email, passwordHash, firstName: t.firstName, lastName: t.lastName, role: 'TRAINER' } },
          availability: {
            create: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, startTime: '09:00', endTime: '17:00' })),
          },
        },
      }),
    );
  }

  // ----- Plans -----
  const monthly = await prisma.membershipPlan.create({
    data: { name: 'Monthly', description: 'Full gym access for 30 days', durationDays: 30, price: 40 },
  });
  const quarterly = await prisma.membershipPlan.create({
    data: { name: 'Quarterly', description: 'Three months, save 10%', durationDays: 90, price: 108 },
  });
  await prisma.membershipPlan.create({
    data: { name: 'Annual', description: 'Best value: a full year', durationDays: 365, price: 380 },
  });
  await prisma.membershipPlan.create({
    data: { name: 'Student (retired)', description: 'No longer sold', durationDays: 30, price: 25, isActive: false },
  });

  // ----- Members -----
  const memberNames = [
    ['Mia', 'Active'], ['Noah', 'Regular'], ['Liam', 'Expiring'], ['Emma', 'Expired'], ['Olivia', 'Inactive'], ['Ethan', 'Newbie'],
  ];
  const members = [];
  for (let i = 0; i < memberNames.length; i++) {
    const [firstName, lastName] = memberNames[i];
    members.push(
      await prisma.member.create({
        data: {
          qrCode: `ZG-DEMO-${String(i + 1).padStart(4, '0')}`,
          joinedAt: daysFromNow(-60 + i * 5),
          user: { create: { email: `member${i + 1}@zgym.example`, passwordHash, firstName, lastName, role: 'MEMBER' } },
        },
      }),
    );
  }
  const [mia, noah, liam, emma, olivia] = members;

  // ----- Memberships + payments -----
  async function addMembership(memberId: number, planId: number, price: number, startOffset: number, durationDays: number, status: 'ACTIVE' | 'EXPIRED', paid: number) {
    const membership = await prisma.membership.create({
      data: { memberId, planId, price, startDate: daysFromNow(startOffset), endDate: daysFromNow(startOffset + durationDays), status },
    });
    if (paid > 0) {
      await prisma.payment.create({
        data: {
          memberId, membershipId: membership.id, amount: paid, method: 'CASH', status: 'PAID',
          receiptReference: `ZG-SEED-${membership.id.toString().padStart(4, '0')}`, paidAt: daysFromNow(startOffset),
        },
      });
    }
    return membership;
  }
  await addMembership(mia.id, quarterly.id, 108, -20, 90, 'ACTIVE', 108);
  await addMembership(noah.id, monthly.id, 40, -10, 30, 'ACTIVE', 40);
  await addMembership(liam.id, monthly.id, 40, -27, 30, 'ACTIVE', 20); // expires in ~3 days, half paid
  await addMembership(emma.id, monthly.id, 40, -50, 30, 'EXPIRED', 40);
  await addMembership(olivia.id, monthly.id, 40, -25, 30, 'ACTIVE', 40);

  // ----- Attendance (Mia + Noah visit often, Olivia has not visited recently) -----
  for (let d = 0; d < 12; d++) {
    for (const member of [mia, noah]) {
      if ((d + member.id) % 3 === 0) continue;
      const checkIn = daysFromNow(-d);
      await prisma.attendance.create({ data: { memberId: member.id, checkInAt: checkIn, attendanceDate: utcDay(checkIn) } });
    }
  }
  const oldVisit = daysFromNow(-30);
  await prisma.attendance.create({ data: { memberId: olivia.id, checkInAt: oldVisit, attendanceDate: utcDay(oldVisit) } });

  // ----- A booking and a workout plan -----
  const start = new Date(daysFromNow(2).setUTCHours(10, 0, 0, 0));
  await prisma.trainerBooking.create({
    data: { memberId: mia.id, trainerId: trainers[0].id, startTime: start, endTime: new Date(start.getTime() + 60 * 60_000), status: 'CONFIRMED' },
  });
  await prisma.workoutPlan.create({
    data: {
      name: 'Starter Strength', description: 'Three full-body sessions per week.',
      memberId: mia.id, trainerId: trainers[0].id, startDate: utcDay(new Date()),
      exercises: {
        create: [
          { name: 'Goblet Squat', instructions: 'Keep your chest up.', sets: 3, reps: 10, restSeconds: 60, orderIndex: 1 },
          { name: 'Push-up', sets: 3, reps: 12, restSeconds: 45, orderIndex: 2 },
          { name: 'Plank', sets: 3, reps: 1, durationMinutes: 1, restSeconds: 30, orderIndex: 3 },
        ],
      },
    },
  });

  console.log('Seed finished. Demo logins (password from SEED_PASSWORD, default "ChangeMe123"):');
  console.log('  admin@zgym.example, reception@zgym.example, trainer1@zgym.example, member1@zgym.example');
  console.log('Demo QR values: ZG-DEMO-0001 ... ZG-DEMO-0006');
  console.log('Tip: log in as admin and press "Run retention check" on the Alerts page.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
