import type { Prisma } from '@prisma/client';

interface ActivityEntry {
  actorId?: number | null;
  action: string; // e.g. MEMBER_CREATED
  entity: string; // e.g. Member
  entityId?: number | null;
  details?: string; // short human text. NEVER put passwords, tokens or secrets here.
}

// Pass `tx` inside a transaction so the log is saved (or rolled back) together with the change.
export async function logActivity(client: Prisma.TransactionClient, entry: ActivityEntry) {
  await client.activityLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId ?? null,
      details: entry.details,
    },
  });
}
