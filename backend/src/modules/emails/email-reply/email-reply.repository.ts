import { Receipt } from './email-reply.model.js';
import type { IReplyReceipt } from './email-reply.types.js';

export class EmailReplyRepository {
  async find(id: string): Promise<IReplyReceipt | null> {
    return Receipt.findById(id).lean().exec();
  }

  async claim(id: string): Promise<boolean> {
    try {
      await Receipt.create({ _id: id });
      return true;
    } catch (error) {
      // Another send claimed this message between the receipt check and the insert.
      if (error instanceof Error && 'code' in error && error.code === 11000) return false;
      throw error;
    }
  }

  async markSent(id: string, messageId: string): Promise<void> {
    await Receipt.updateOne({ _id: id }, { $set: { messageId } }).exec();
  }
}
