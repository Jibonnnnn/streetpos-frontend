import axios from 'axios';
import { REST_API_BASE_URL } from '@/app/config/api';
import { toast } from 'sonner';

// 10s was too aggressive for the hosted API (free-tier cold starts + heavy
// list endpoints measured 5-10s+). Override with VITE_API_TIMEOUT_MS if needed.
const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 30000;

const api = axios.create({
  baseURL: REST_API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: API_TIMEOUT_MS,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response Interceptor - session/permission handling only.
// Other errors are left to the caller: toasting here as well duplicates every
// message (the caller shows its own context toast) - e.g. one timeout produced
// two "timeout of 10000ms exceeded" toasts plus the caller's message.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isLoginRequest = String(error.config?.url || '').includes('/auth/login');

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem('token');
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('fullName');
      localStorage.removeItem('userRole');
      window.location.href = '/login';
      toast.error('Session expired. Please login again.');
    } else if (status === 403) {
      toast.error('You do not have permission to perform this action.');
    }

    return Promise.reject(error);
  }
);

export default api;