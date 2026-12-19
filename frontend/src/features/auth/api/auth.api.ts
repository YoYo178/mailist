import type { AxiosInstance } from 'axios';

import apiClient from '@/shared/api/client';
import type { ApiSuccessResponse } from '@/shared/api/types';

import type { ILoginPayload, IRegisterPayload, IUser } from '../types/auth.types';

export function createAuthApi(client: AxiosInstance) {
  return {
    async register(payload: IRegisterPayload): Promise<IUser> {
      const { data } = await client.post<ApiSuccessResponse<IUser>>('/auth/register', payload);

      return data.data;
    },

    async login(payload: ILoginPayload): Promise<IUser> {
      const { data } = await client.post<ApiSuccessResponse<IUser>>('/auth/login', payload);

      return data.data;
    },

    async logout(): Promise<void> {
      await client.post('/auth/logout');
    },

    async getMe(): Promise<IUser> {
      const { data } = await client.get<ApiSuccessResponse<IUser>>('/auth/me');

      return data.data;
    },
  };
}

export const authApi = createAuthApi(apiClient);
