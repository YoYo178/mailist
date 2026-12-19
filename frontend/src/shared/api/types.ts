export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface IApiErrorResponse {
  success: false;
  message: string;
  data: unknown;
  errors: Record<string, unknown>;
}
