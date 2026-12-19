import axios from 'axios';

import type { IApiErrorResponse } from './types';

interface IApiErrorParams {
  message: string;
  statusCode?: number;
  errors?: Record<string, unknown>;
}

export class ApiError extends Error {
  readonly statusCode?: number;
  readonly errors?: Record<string, unknown>;

  constructor({ message, errors, statusCode }: IApiErrorParams) {
    super(message);

    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (!axios.isAxiosError<IApiErrorResponse>(error))
    return new ApiError({
      message: 'Something went wrong.',
    });

  if (error.response) {
    const { data, status } = error.response;

    return new ApiError({
      message: data?.message || 'Request failed.',
      statusCode: status,
      errors: data?.errors,
    });
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new ApiError({
      message: 'Request timed out.',
    });
  }

  return new ApiError({
    message: 'Unable to connect to server.',
  });
}
