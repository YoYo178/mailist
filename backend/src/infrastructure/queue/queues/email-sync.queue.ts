import { Queue } from 'bullmq';

import { DEFAULT_JOB_OPTIONS } from '@/config/queue.config.js';
import { redis } from '@/infrastructure/redis/connection.js';
import type {
  GmailSyncJobData,
  GmailSyncJobResult,
} from '@/modules/integrations/gmail/gmail.types.js';

export const emailSyncQueue = new Queue<GmailSyncJobData, GmailSyncJobResult>('email-sync', {
  connection: redis,
  defaultJobOptions: {
    ...DEFAULT_JOB_OPTIONS,
  },
});
