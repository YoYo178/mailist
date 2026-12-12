import { FollowUpModel } from './follow-up.model.js';
import type { Evidence, FollowUpKey } from './follow-up.types.js';

export class FollowUpRepository {
  find(key: FollowUpKey) {
    return FollowUpModel.findOne(key).lean().exec();
  }

  createIfMissing(key: FollowUpKey, description: string, commitment: Evidence) {
    return FollowUpModel.findOneAndUpdate(
      key,
      { $setOnInsert: { description, commitment } },
      { upsert: true, returnDocument: 'after' },
    )
      .lean()
      .exec();
  }

  async close(key: FollowUpKey, commitment: Evidence, completion: Evidence) {
    await FollowUpModel.updateOne(
      { ...key, 'commitment.emailId': commitment.emailId, completion: null },
      { $set: { completion } },
    ).exec();
  }

  async deleteForAccount(connectedAccountId: string) {
    await FollowUpModel.deleteMany({ connectedAccountId }).exec();
  }

  async addRemarks(key: FollowUpKey, completionEmailId: Evidence['emailId'], remarks: Evidence) {
    await FollowUpModel.updateOne(
      { ...key, 'completion.emailId': completionEmailId, remarks: null },
      { $set: { remarks } },
    ).exec();
  }
}
