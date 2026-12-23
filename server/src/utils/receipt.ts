import { randomBytes } from 'crypto';

// Example: ZG-20261030-A1B2C3D4 (date + random hex). The database also enforces uniqueness.
export function generateReceiptReference(now = new Date()): string {
  const day = now.toISOString().slice(0, 10).replace(/-/g, '');
  return `ZG-${day}-${randomBytes(4).toString('hex').toUpperCase()}`;
}
