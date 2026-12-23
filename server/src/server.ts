// Starts everything: database connection -> HTTP server -> scheduled jobs.
import app from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { startRetentionScheduler } from './services/retentionScheduler';

async function start() {
  try {
    await prisma.$connect();
    console.log('Connected to PostgreSQL.');
  } catch (error) {
    console.error('Could not connect to PostgreSQL. Check DATABASE_URL and that the database is running.');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`Z Gym API running at http://localhost:${env.PORT}/api (${env.NODE_ENV})`);
  });

  startRetentionScheduler();

  // Close connections cleanly on Ctrl+C or when the host restarts the process.
  const shutdown = async () => {
    console.log('Shutting down...');
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
