import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api/v1',
  timeout: 15_000,
});
