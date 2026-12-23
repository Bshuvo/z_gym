// Starts the scheduled retention check with node-cron. Called once from server.ts
// (NOT from app.ts, so automated tests never start background jobs).
import cron from 'node-cron';
import { env } from '../config/env';
import { runRetentionChecks } from './retentionService';

export function startRetentionScheduler() {
  if (!cron.validate(env.RETENTION_CRON)) {
    console.warn(`RETENTION_CRON "${env.RETENTION_CRON}" is not a valid cron expression. Scheduler not started.`);
    return;
  }
  cron.schedule(env.RETENTION_CRON, async () => {
    try {
      const summary = await runRetentionChecks();
      console.log('[retention] scheduled run finished:', summary);
    } catch (error) {
      console.error('[retention] scheduled run failed:', error);
    }
  });
  console.log(`[retention] scheduler started (cron: "${env.RETENTION_CRON}")`);
}
