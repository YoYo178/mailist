import { ApiError } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';

export const OnlySingleRecipientAllowedError = (message?: string) =>
  new ApiError({
    message: message ?? 'This reply needs a single valid recipient.',
    statusCode: HttpStatus.BAD_REQUEST,
  });

export const ReplyChangedError = (message?: string) =>
  new ApiError({
    message: message ?? 'The reply changed. Review it again before sending.',
    statusCode: HttpStatus.CONFLICT,
  });

export const NoReplyError = (message?: string) =>
  new ApiError({
    message: message ?? 'Save a reply before sending.',
    statusCode: HttpStatus.BAD_REQUEST,
  });

export const ReplyHeadersMissingError = (message?: string) =>
  new ApiError({
    message: message ?? 'The original message is missing valid reply headers.',
    statusCode: HttpStatus.BAD_REQUEST,
  });
