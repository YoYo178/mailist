import {
  INITIAL_BACKOFF_MS,
  MAX_BACKOFF_MS,
  RETRYABLE_GOOGLE_REASONS,
  RETRYABLE_NETWORK_ERRORS,
} from '@/config/gmail.config.js';
import type { IFollowUpMessage } from '@/modules/agents/follow-ups/follow-up.types.js';
import {
  OnlySingleRecipientAllowedError,
  ReplyHeadersMissingError,
} from '@/modules/emails/email-reply/email-reply.errors.js';
import type { IEmail } from '@/modules/emails/email.types.js';
import type { IGmailApiError } from '@/modules/integrations/gmail/gmail.types.js';
import type { gmail_v1 } from 'googleapis';
import z from 'zod';

export function isRetryableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const apiError = error as IGmailApiError;

  if (apiError.code && RETRYABLE_NETWORK_ERRORS.has(apiError.code)) {
    return true;
  }

  const status = apiError.response?.status;

  if (!status) return false;

  if ([408, 429].includes(status) || status >= 500) {
    return true;
  }

  if (status === 403) {
    const reasons = apiError.response?.data?.error?.errors ?? [];

    return reasons.some((item) =>
      item.reason ? RETRYABLE_GOOGLE_REASONS.has(item.reason) : false,
    );
  }

  return false;
}

export function getRetryAfterMs(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;

  const headers = (error as IGmailApiError).response?.headers;

  if (!headers) return null;

  const header = headers.get?.('retry-after') ?? headers['retry-after'];

  if (typeof header !== 'string' && typeof header !== 'number') {
    return null;
  }

  const value = String(header).trim();

  if (!value) return null;

  // Retry-After can contain seconds or an HTTP date.
  const seconds = Number(value);

  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }

  const timestamp = Date.parse(value);

  if (Number.isNaN(timestamp)) return null;

  return Math.max(0, timestamp - Date.now());
}

export function getBackoffDelay(attempt: number): number {
  const ceiling = Math.min(INITIAL_BACKOFF_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS);

  // Equal jitter: between 50% and 100% of the calculated delay.
  return Math.floor(ceiling / 2 + Math.random() * (ceiling / 2));
}

const emailAddress = z.email();
const messageIdPattern = /^(?=[!-~]+$)<[^<>\s@]+@[^<>\s@]+>$/;

function singleAddress(header: string) {
  const address = /^(?:"(?:[^"\\]|\\.)*"|[^,<>"\r\n]*)\s*<([^<>]+)>$/.exec(header)?.[1] ?? header;
  const result = emailAddress.safeParse(address.trim());
  if (!result.success) throw OnlySingleRecipientAllowedError();
  return result.data;
}

function encodeSubject(subject: string) {
  // Leave existing ASCII (including MIME encoded words) intact.
  if (/^[\x20-\x7e]*$/.test(subject)) return subject;

  const lines: string[] = [];
  let chunk = '';
  for (const character of subject) {
    if (Buffer.byteLength(chunk + character) > 42) {
      lines.push(`=?UTF-8?B?${Buffer.from(chunk).toString('base64')}?=`);
      chunk = '';
    }
    chunk += character;
  }
  lines.push(`=?UTF-8?B?${Buffer.from(chunk).toString('base64')}?=`);
  return lines.join('\r\n ');
}

export function buildGmailReply(
  address: string,
  headers: gmail_v1.Schema$MessagePartHeader[],
  body: string,
) {
  const header = (name: string) =>
    headers.find((item) => item.name?.toLowerCase() === name)?.value ?? '';
  const from = singleAddress(address);
  const to = singleAddress(header('reply-to') || header('from'));
  const subject = header('subject');
  const parentId = header('message-id').trim();
  const hasControlCharacter = Array.from(subject).some(
    (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
  );
  if (
    !messageIdPattern.test(parentId) ||
    parentId.length > 200 ||
    hasControlCharacter ||
    Buffer.byteLength(subject) > 900
  ) {
    throw ReplyHeadersMissingError();
  }

  const references = header('references')
    .split(/\s+/)
    .filter((id) => id !== parentId && id.length <= 200 && messageIdPattern.test(id))
    .slice(-15);
  const encodedBody = Buffer.from(body.replace(/\r\n|\r|\n/g, '\r\n')).toString('base64');
  const raw = Buffer.from(
    [
      `From: ${from}`,
      `To: ${to}`,
      `Subject: ${encodeSubject(subject)}`,
      `In-Reply-To: ${parentId}`,
      `References: ${[...references, parentId].join('\r\n ')}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      encodedBody.match(/.{1,76}/g)?.join('\r\n') ?? '',
    ].join('\r\n'),
  ).toString('base64url');

  return { from, to, subject, raw };
}

export function toFollowUpMessage(email: IEmail): IFollowUpMessage {
  return {
    _id: email._id,
    userId: email.userId,
    connectedAccountId: email.connectedAccountId,
    threadId: email.threadId,
    date: email.date,
    textBody: email.textBody,
    snippet: email.snippet,
    sentByOwner: email.labelIds.includes('SENT'),
  };
}

export function isInvalidGrantError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const response = 'response' in error ? error.response : undefined;

  if (!response || typeof response !== 'object') return false;

  const data = 'data' in response ? response.data : undefined;

  if (!data || typeof data !== 'object') return false;

  return 'error' in data && data.error === 'invalid_grant';
}

export function cleanText(text: string | null | undefined): string | null {
  if (!text) return null;

  const cleaned = text
    // 1. Remove invisible format & joiner characters used in email preview hacks
    // - \u034F: Combining Grapheme Joiner (CGJ)
    // - \u200B-\u200F: Zero-width space, non-joiner, joiner, LTR/RTL marks
    // - \u202A-\u202E, \u2060-\u2069: Directional formatting, Word Joiner, invisible operators
    // - \uFEFF: Zero-width no-break space (BOM)
    // - \u00AD: Soft hyphen
    // - \u180E: Mongolian vowel separator
    // - \u2800: Braille Pattern Blank (commonly used as a visual spacer)
    .replace(/[\u034F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD\u180E\u2800]/g, '')
    // 2. Collapse consecutive whitespace (including &nbsp; \u00A0 and en/em spaces) into a single space
    .replace(/[\s\u00A0\u2000-\u200A\u202F\u205F\u3000]+/g, ' ')
    // 3. Trim leading and trailing spaces LAST
    .trim();

  return cleaned || null;
}
