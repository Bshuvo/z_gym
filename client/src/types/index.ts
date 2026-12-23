// TypeScript descriptions of the JSON the API returns. Money arrives as a string or number
// (PostgreSQL decimals are serialised as strings), so we always convert with Number().

export type Role = 'ADMIN' | 'RECEPTIONIST' | 'TRAINER' | 'MEMBER';
export type MembershipStatus = 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER';
export type PaymentStatus = 'PAID' | 'PENDING' | 'FAILED' | 'CANCELLED';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
export type AlertType = 'INACTIVITY' | 'EXPIRING_SOON' | 'ATTENDANCE_DROP';
export type Money = string | number;

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  collected?: number;
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

export interface Person {
  firstName: string;
  lastName: string;
  email?: string;
}

export interface UserBasic extends Person {
  id: number;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface MemberProfileFields {
  id: number;
  qrCode: string;
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  emergencyContact: string | null;
  joinedAt: string;
}

export interface CurrentUser extends UserBasic {
  member: MemberProfileFields | null;
  trainer: {
    id: number;
    specialization: string;
    experienceYears: number;
    bio: string | null;
    isAvailable: boolean;
  } | null;
}

export interface CurrentMembership {
  id: number;
  status: MembershipStatus;
  startDate: string;
  endDate: string;
  plan: { name: string };
}

export interface Member extends Omit<MemberProfileFields, 'qrCode'> {
  qrCode?: string;
  user: UserBasic;
  memberships: CurrentMembership[];
}

export interface Plan {
  id: number;
  name: string;
  description: string | null;
  durationDays: number;
  price: Money;
  isActive: boolean;
}

export interface Membership {
  id: number;
  memberId: number;
  status: MembershipStatus;
  startDate: string;
  endDate: string;
  price: Money;
  amountPaid: number;
  outstanding: number;
  renewedFromId: number | null;
  plan: { id: number; name: string; durationDays: number };
  member: { id: number; user: Person };
}

export interface Payment {
  id: number;
  amount: Money;
  method: PaymentMethod;
  status: PaymentStatus;
  receiptReference: string;
  paidAt: string;
  notes: string | null;
  member: { id: number; user: Person };
  membership: { id: number; plan: { name: string } } | null;
}

export interface Receipt {
  gymName: string;
  receiptReference: string;
  paidAt: string;
  amount: Money;
  method: PaymentMethod;
  status: PaymentStatus;
  notes: string | null;
  member: { id: number; name: string; email: string };
  membership: { planName: string; startDate: string; endDate: string; price: Money } | null;
  receivedBy: string | null;
}

export interface Attendance {
  id: number;
  checkInAt: string;
  checkOutAt: string | null;
  member: { id: number; user: Person };
}

export interface EligibilityResult {
  eligible: boolean;
  alreadyCheckedIn: boolean;
  reason: string | null;
  member: { id: number; firstName: string; lastName: string; email: string };
  membership?: { id: number; planName: string; endDate: string };
}

export interface AvailabilitySlot {
  id?: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface Trainer {
  id: number;
  specialization: string;
  experienceYears: number;
  bio: string | null;
  isAvailable: boolean;
  isActive: boolean;
  user: Person & { id: number; phone: string | null; isActive: boolean };
  availability: AvailabilitySlot[];
}

export interface Booking {
  id: number;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  notes: string | null;
  member: { id: number; user: Person };
  trainer: { id: number; specialization: string; user: Person };
}

export interface Exercise {
  id: number;
  name: string;
  instructions: string | null;
  sets: number;
  reps: number;
  durationMinutes: number | null;
  restSeconds: number | null;
  orderIndex: number;
}

export interface WorkoutPlan {
  id: number;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  member: { id: number; user: Person };
  trainer: { id: number; user: Person } | null;
  exercises: Exercise[];
}

export interface WorkoutProgress {
  id: number;
  setsCompleted: number | null;
  repsCompleted: number | null;
  weightKg: Money | null;
  notes: string | null;
  completedAt: string;
  exercise: { name: string } | null;
}

export interface RetentionAlert {
  id: number;
  type: AlertType;
  status: 'OPEN' | 'RESOLVED';
  message: string;
  createdAt: string;
  member: { id: number; user: Person };
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLogItem {
  id: number;
  action: string;
  entity: string;
  entityId: number | null;
  details: string | null;
  createdAt: string;
  actor: { firstName: string; lastName: string; role: Role } | null;
}

export interface DashboardSummary {
  period: { from: string; to: string };
  activeMembers: number;
  newMembers: number;
  activeMemberships: number;
  expiredMemberships: number;
  expiringSoonCount: number;
  expiringSoon: { id: number; endDate: string; plan: { name: string }; member: { id: number; user: Person } }[];
  todayAttendance: number;
  recentAttendance: { id: number; checkInAt: string; member: { id: number; user: Person } }[];
  unresolvedAlerts: number;
  upcomingBookings: {
    id: number;
    startTime: string;
    endTime: string;
    status: BookingStatus;
    member: { user: Person };
    trainer: { user: Person };
  }[];
  revenue: { total: number; paymentCount: number } | null;
  recentPayments:
    | {
        id: number;
        amount: Money;
        status: PaymentStatus;
        method: PaymentMethod;
        paidAt: string;
        receiptReference: string;
        member: { user: Person };
      }[]
    | null;
}

export interface DashboardCharts {
  revenueByDay: { day: string; total: number }[] | null;
  registrationsByDay: { day: string; count: number }[];
  attendanceByDay: { day: string; count: number }[];
  membershipsByStatus: { status: MembershipStatus; count: number }[];
}
