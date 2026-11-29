import { ApiError } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';

export const EmailNotFoundError = (message?: string) =>
  new ApiError({
    statusCode: HttpStatus.NOT_FOUND,
    message: message ?? 'Email not found',
  });
