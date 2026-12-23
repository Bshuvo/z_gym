import type { CurrentUser, Role } from '../types';

export interface NavItem {
  label: string;
  to: string;
  roles: Role[];
}

const ALL: Role[] = ['ADMIN', 'RECEPTIONIST', 'TRAINER', 'MEMBER'];
const STAFF: Role[] = ['ADMIN', 'RECEPTIONIST'];

// The sidebar is built from this list: each user only sees links their role may open.
// (The backend enforces permissions too - hiding a link is a convenience, not security.)
export const navItems: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', roles: STAFF },
  { label: 'Members', to: '/members', roles: STAFF },
  { label: 'Attendance', to: '/attendance', roles: STAFF },
  { label: 'Payments', to: '/payments', roles: STAFF },
  { label: 'Membership plans', to: '/plans', roles: ALL },
  { label: 'Trainers', to: '/trainers', roles: ALL },
  { label: 'Bookings', to: '/bookings', roles: ['ADMIN', 'TRAINER', 'MEMBER'] },
  { label: 'Workout plans', to: '/workouts', roles: ['ADMIN', 'TRAINER', 'MEMBER'] },
  { label: 'Retention alerts', to: '/alerts', roles: STAFF },
  { label: 'Staff accounts', to: '/staff', roles: ['ADMIN'] },
  { label: 'Activity log', to: '/activity-logs', roles: ['ADMIN'] },
];

export function navForUser(user: CurrentUser): NavItem[] {
  const items = navItems.filter((item) => item.roles.includes(user.role));
  if (user.role === 'MEMBER' && user.member) {
    items.unshift({ label: 'My membership', to: `/members/${user.member.id}`, roles: ['MEMBER'] });
  }
  return items;
}

export function homePathFor(user: CurrentUser): string {
  if (user.role === 'ADMIN' || user.role === 'RECEPTIONIST') return '/dashboard';
  if (user.role === 'TRAINER') return '/bookings';
  return user.member ? `/members/${user.member.id}` : '/profile';
}
