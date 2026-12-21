import axios from 'axios';
import { REST_API_BASE_URL } from '@/app/config/api';
import {
  clearAuthStorage,
  getAuthGeneration,
  storeAccessToken,
} from '@/lib/roles';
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

// ---- Silent session refresh (FEATURE-01) ----
// One refresh at a time: concurrent 401s all await the same promise.
let refreshPromise: Promise<string | null> | null = null;
let sessionExpiryNotified = false;
let connectionIssueNotified = false;

type RefreshResponse = { token?: string; refreshToken?: string };

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return null;

  const generation = getAuthGeneration();

  // Bare axios on purpose: going through `api` would re-enter this
  // interceptor and loop on the refresh call's own 401.
  const res = await axios.post<RefreshResponse>(
    `${REST_API_BASE_URL}/auth/refresh`,
    { refreshToken },
    { headers: { 'Content-Type': 'application/json' }, timeout: API_TIMEOUT_MS },
  );

  // The session was torn down (logout / expiry) while this was in flight:
  // never resurrect it by writing tokens back.
  if (generation !== getAuthGeneration()) return null;

  const token = res.data?.token;
  if (!token) return null;

  storeAccessToken(token);
  if (res.data?.refreshToken) {
    localStorage.setItem('refreshToken', res.data.refreshToken);
  }
  sessionExpiryNotified = false;
  connectionIssueNotified = false;
  return token;
}

let redirecting = false;

function handleSessionExpired() {
  clearAuthStorage();
  if (redirecting || window.location.pathname.startsWith('/login')) return;
  // Concurrent 401s all reach this - redirect/notify exactly once.
  redirecting = true;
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

    if (status === 401 && !isAuthRequest && original && original._retried) {
      // The retried request was rejected too: the session is really gone.
      handleSessionExpired();
      return Promise.reject(error);
    }

    if (status === 401 && !isAuthRequest && original && !original._retried) {
      original._retried = true;
      try {
        refreshPromise = refreshPromise ?? refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
        const token = await refreshPromise;
        if (token) {
          // No manual header juggling: the request interceptor reads the
          // freshly stored token on the retried request.
          return api(original);
        }
        // No refresh token at all - nothing to attempt.
        handleSessionExpired();
      } catch (refreshErr) {
        const refreshStatus = (refreshErr as { response?: { status?: number } })
          ?.response?.status;
        if (refreshStatus === 400 || refreshStatus === 401 || refreshStatus === 403) {
          // Server rejected the refresh token: session is over.
          handleSessionExpired();
        } else {
          // Transient failure (offline, timeout, 5xx): keep the session -
          // the refresh token is still valid, so don't force a re-login.
          // Deduped: concurrent 401s share this one rejected promise.
          if (!connectionIssueNotified) {
            connectionIssueNotified = true;
            toast.error('Connection problem while renewing your session. Please retry.');
          }
        }
      }
      return Promise.reject(error);
    }

    if (status === 403) {
      toast.error('You do not have permission to perform this action.');
    }

    return Promise.reject(error);
  }
);

export default api;
