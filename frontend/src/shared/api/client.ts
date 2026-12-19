import axios from 'axios';

import { normalizeApiError } from './errors';

const apiClient = axios.create({
  baseURL: '/api/v1',
  timeout: 15_000,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) {
      throw error;
    }

    throw normalizeApiError(error);
  },
);

export default apiClient;
