import { connectDB } from '@/infrastructure/database/mongodb.js';

async function bootstrap() {
  // Connect to MongoDB before starting workers
  await connectDB();

  // Initialize workers only after MongoDB is connected
  const { emailTriageWorker } = await import('./email-triage.worker.js');
  const { emailSyncWorker } = await import('./email-sync.worker.js');
  const { gmailRepository } = await import('@/dependencies/repositories.js');
  const { gmailService } = await import('@/dependencies/services.js');

  console.log('Mailist workers started!');

  let shuttingDown = false;
  let nextPoll: ReturnType<typeof setTimeout> | undefined;
  let polling: Promise<void>;

  async function queueMailboxSyncs() {
    try {
      const userIds = await gmailRepository.listConnectedUsers();
      for (const userId of userIds) {
        if (shuttingDown) break;
        await gmailService.enqueueSync(userId.toString()).catch((error: unknown) => {
          console.error('Could not queue Gmail sync:', error);
        });
      }
    } catch (error) {
      console.error('Could not list connected Gmail accounts:', error);
    } finally {
      if (!shuttingDown) {
        nextPoll = setTimeout(() => {
          polling = queueMailboxSyncs();
        }, 60_000);
      }
    }
  }

  polling = queueMailboxSyncs();

  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    clearTimeout(nextPoll);
    await polling;

    console.log('Shutting down workers...');

    await Promise.all([emailTriageWorker.close(), emailSyncWorker.close()]);

    console.log('Workers stopped');
    process.exit(0);
  }

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

try {
  await bootstrap();
} catch (error) {
  console.error('An error occurred while starting workers:', error);
  process.exit(1);
}
