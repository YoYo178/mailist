import type { TProposedEvidence } from './follow-up.schema.js';
import type { IEvidence, IFollowUpMessage, TRecentMessage } from './follow-up.types.js';

const QUOTED_CONTENT_PATTERN = /^\s*(?:On .+wrote:|From: .+|[- ]*Forwarded message[- ]*)\s*$/im;

const MAX_MESSAGE_BODY_LENGTH = 3000;

export function extractMessageBody(message: IFollowUpMessage) {
  const text = message.textBody || message.snippet || '';

  const [body = ''] = text.split(QUOTED_CONTENT_PATTERN);

  return body
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith('>'))
    .join('\n')
    .slice(0, MAX_MESSAGE_BODY_LENGTH);
}

export function findQuotedMessage(recent: TRecentMessage[], evidence: TProposedEvidence) {
  return recent.find(
    ({ email, body }) => email._id.toString() === evidence.emailId && body.includes(evidence.quote),
  )?.email;
}

export function findLaterEvidence(
  evidence: TProposedEvidence | null,
  after: IEvidence,
  recent: TRecentMessage[],
  thread: IFollowUpMessage[],
): IEvidence | null {
  if (!evidence) return null;

  const earlier = thread.find((message) => message._id.toString() === after.emailId.toString());
  const later = findQuotedMessage(recent, evidence);
  if (!earlier?.date || !later?.date || later.date <= earlier.date) return null;

  return { emailId: later._id, quote: evidence.quote };
}
