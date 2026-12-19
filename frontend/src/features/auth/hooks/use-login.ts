import { useMutation, useQueryClient } from '@tanstack/react-query';

import { authApi } from '../api/auth.api';
import { authKeys } from '../api/auth.keys';

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.session(), user);
    },
  });
}
