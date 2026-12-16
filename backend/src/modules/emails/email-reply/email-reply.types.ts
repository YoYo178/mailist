export interface IReplyReceipt {
  _id: string;
  messageId?: string;
}

export interface IReplyMailbox {
  getAccount(userId: string, accountId: string): Promise<TReplyAccount | null>;
}

export type TReplyAccount =
  | { address: string; canSend: false }
  | {
      address: string;
      canSend: true;
      prepareReply(message: IReplyMessage): Promise<IPreparedReply>;
    };

export interface IReplyMessage {
  messageId: string;
  threadId: string;
  body: string;
}

export interface IPreparedReply {
  from: string;
  to: string;
  subject: string;
  // Bind approval to the exact delivery without exposing credentials or transport data.
  contentHash: string;
  send(): Promise<string | null>;
}
