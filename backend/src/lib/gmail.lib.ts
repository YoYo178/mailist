import {
  INITIAL_BACKOFF_MS,
  MAX_BACKOFF_MS,
  RETRYABLE_GOOGLE_REASONS,
  RETRYABLE_NETWORK_ERRORS,
} from '@/config/gmail.config.js';
import type { IGmailApiError } from '@/modules/integrations/gmail/gmail.types.js';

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
