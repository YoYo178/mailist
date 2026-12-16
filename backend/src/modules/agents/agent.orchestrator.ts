import type { FollowUpAgent } from './follow-ups/follow-up.agent.js';

/*
 * The purpose of this class is to orchestrate and expose all autonomous
 * functions of the application to be called across the applcation.
 */
export class AgentOrchestrator {
  constructor(private followUpAgent: FollowUpAgent) {}

  async processEmail(emailId: string, userId: string): Promise<void> {
    await this.followUpAgent.processEmail(emailId, userId);
  }
}
