import type { FollowUpRepository } from './follow-up.repository.js';
import type { IEvidence, IFollowUp, IFollowUpKey } from './follow-up.types.js';

export class FollowUpService {
  constructor(private followUpRepository: FollowUpRepository) {}

  async getByThread(key: IFollowUpKey): Promise<IFollowUp | null> {
    return this.followUpRepository.find(key);
  }

  async create(
    key: IFollowUpKey,
    description: string,
    commitment: IEvidence,
  ): Promise<IFollowUp | null> {
    const followUp = await this.followUpRepository.create(key, description, commitment);

    // A concurrent worker may have saved a different commitment for this thread.
    if (
      followUp?.commitment.emailId.toString() !== commitment.emailId.toString() ||
      followUp.commitment.quote !== commitment.quote
    ) {
      return null;
    }

    return followUp;
  }

  async close(key: IFollowUpKey, commitment: IEvidence, completion: IEvidence): Promise<void> {
    await this.followUpRepository.close(key, commitment, completion);
  }

  async addRemarks(
    key: IFollowUpKey,
    completionEmailId: IEvidence['emailId'],
    remarks: IEvidence,
  ): Promise<void> {
    await this.followUpRepository.addRemarks(key, completionEmailId, remarks);
  }

  async deleteForAccount(connectedAccountId: string): Promise<void> {
    await this.followUpRepository.deleteForAccount(connectedAccountId);
  }
}
