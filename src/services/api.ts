import axios from 'axios';
import { REST_API_BASE_URL } from '@/app/config/api';
import { toast } from 'sonner';

// 10s was too aggressive for the hosted API (free-tier cold starts + heavy
// list endpoints measured 5-10s+). Override with VITE_API_TIMEOUT_MS if needed.
const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 30000;

const AUTH_STORAGE_KEYS = [
  'token',
  'accessToken',
  'refreshToken',
  'fullName',
  'userRole',
];

function clearAuthStorage() {
  AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
}

function storeAccessToken(token: string) {
  // 'token' is what this client reads; 'accessToken' is kept for the
  // ProtectedRoute/storage helpers that fall back to it.
  localStorage.setItem('token', token);
  localStorage.setItem('accessToken', token);
}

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

// ---- Silent session refresh (FEATURE-01) ----
// One refresh at a time: concurrent 401s all await the same promise.
let refreshPromise: Promise<string | null> | null = null;
let sessionExpiryNotified = false;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return null;

  // Bare axios on purpose: going through `api` would re-enter this
  // interceptor and loop on the refresh call's own 401.
  const res = await axios.post(
    `${REST_API_BASE_URL}/auth/refresh`,
    { refreshToken },
    { headers: { 'Content-Type': 'application/json' }, timeout: API_TIMEOUT_MS },
  );

  const token = res.data?.token as string | undefined;
  if (!token) return null;

  storeAccessToken(token);
  if (res.data?.refreshToken) {
    localStorage.setItem('refreshToken', res.data.refreshToken);
  }
  sessionExpiryNotified = false;
  return token;
}

function handleSessionExpired() {
  clearAuthStorage();
  if (window.location.pathname.startsWith('/login')) return;
  if (!sessionExpiryNotified) {
    sessionExpiryNotified = true;
    toast.error('Session expired. Please login again.');
  }
  window.location.href = '/login';
}

// Response interceptor: refresh-and-retry once on 401, then session/permission
// handling only. Other errors are left to the caller (no duplicate toasts).
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const original = error.config as
      | (typeof error.config & { _retried?: boolean })
      | undefined;
    const url = String(original?.url || '');
    const isAuthRequest =
      url.includes('/auth/login') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');

    if (status === 401 && !isAuthRequest && original && !original._retried) {
      original._retried = true;
      try {
        refreshPromise = refreshPromise ?? refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
        const token = await refreshPromise;
        if (token) {
          original.headers = { ...(original.headers || {}), Authorization: `Bearer ${token}` };
          return api(original);
        }
      } catch {
        // refresh failed - fall through to session expiry
      }
      handleSessionExpired();
      return Promise.reject(error);
    }

    if (status === 403) {
      toast.error('You do not have permission to perform this action.');
    }

    return Promise.reject(error);
  }
);

export default api;
