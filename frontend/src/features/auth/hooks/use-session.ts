import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/shared/api/errors';

import { authApi } from '../api/auth.api';
import { authKeys } from '../api/auth.keys';

export function useSession() {
  return useQuery({
    queryKey: authKeys.session(),
    queryFn: async () => {
      try {
        return await authApi.getMe();
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 401) return null;

        throw error;
      }
    },
    staleTime: 5 * 60_000,
  });
}
