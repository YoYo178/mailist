// src/modules/triage/triage.errors.ts
import { ApiError } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';

export const TriageNotFoundError = (message?: string) =>
  new ApiError({
    statusCode: HttpStatus.NOT_FOUND,
    message: message ?? 'Triage record not found',
  });

export const ActionItemNotFoundError = (message?: string) =>
  new ApiError({
    statusCode: HttpStatus.NOT_FOUND,
    message: message ?? 'Action item not found',
  });
