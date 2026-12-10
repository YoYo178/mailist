import type { FollowUpService } from './follow-ups/follow-up.service.js';

/*
 * The purpose of this class is to orchestrate and expose all autonomous
 * functions of the application to be called across the applcation.
 */
export class AgentOrchestrator {
  constructor(private followUps: FollowUpService) {}

  async processEmail(emailId: string, userId: string): Promise<void> {
    await this.followUps.processEmail(emailId, userId);
  }
}
