import { FollowUpModel } from './follow-up.model.js';
import type { IEvidence, IFollowUp, IFollowUpKey } from './follow-up.types.js';

export class FollowUpRepository {
  async find(key: IFollowUpKey): Promise<IFollowUp | null> {
    return FollowUpModel.findOne(key).lean().exec();
  }

  async create(
    key: IFollowUpKey,
    description: string,
    commitment: IEvidence,
  ): Promise<IFollowUp | null> {
    return FollowUpModel.findOneAndUpdate(
      key,
      { $setOnInsert: { description, commitment } },
      { upsert: true, returnDocument: 'after' },
    )
      .lean()
      .exec();
  }

  async close(key: IFollowUpKey, commitment: IEvidence, completion: IEvidence): Promise<void> {
    await FollowUpModel.updateOne(
      { ...key, 'commitment.emailId': commitment.emailId, completion: null },
      { $set: { completion } },
    ).exec();
  }

  async deleteForAccount(connectedAccountId: string): Promise<void> {
    await FollowUpModel.deleteMany({ connectedAccountId }).exec();
  }

  async addRemarks(
    key: IFollowUpKey,
    completionEmailId: IEvidence['emailId'],
    remarks: IEvidence,
  ): Promise<void> {
    await FollowUpModel.updateOne(
      { ...key, 'completion.emailId': completionEmailId, remarks: null },
      { $set: { remarks } },
    ).exec();
  }
}
