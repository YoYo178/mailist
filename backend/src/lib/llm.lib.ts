import type { TLLMFailureIncident } from '@/modules/llm/llm.types.js';
import { HttpStatus } from './http.lib.js';

export class LLMTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LLMTimeoutError';
  }
}

export function getStatusCode(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;

  const status =
    'status' in error ? error.status : 'statusCode' in error ? error.statusCode : undefined;

  return typeof status === 'number' ? status : null;
}

export function isRetryableError(error: unknown): boolean {
  const status = getStatusCode(error);

  return (
    error instanceof LLMTimeoutError ||
    (status !== null && [408, 429, 500, 502, 503, 504].includes(status))
  );
}

export function getIncidentType(error: unknown): TLLMFailureIncident {
  const status = getStatusCode(error);

  if (error instanceof LLMTimeoutError) {
    return { incidentType: 'timeout' };
  }

  if (status === HttpStatus.TOO_MANY_REQUESTS) {
    return {
      incidentType: 'rate-limit',
      rateLimitedAt: new Date(),
    };
  }

  if (status === HttpStatus.REQUEST_TIMEOUT || status === HttpStatus.GATEWAY_TIMEOUT) {
    return { incidentType: 'timeout' };
  }

  return { incidentType: 'generic' };
}
