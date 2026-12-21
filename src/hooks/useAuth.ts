import { useState, useEffect } from 'react';
import { authService } from '@/services/auth.service';

const AUTH_STORAGE_KEYS = [
  'token',
  'accessToken',
  'refreshToken',
  'fullName',
  'userRole',
];

function storeSession(data: {
  token?: string;
  refreshToken?: string;
  fullName?: string;
  role?: string;
}) {
  // 'token' is what the api client reads; 'accessToken' keeps
  // ProtectedRoute/roles helpers working (they fall back to it).
  if (data.token) {
    localStorage.setItem('token', data.token);
    localStorage.setItem('accessToken', data.token);
  }
  if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);
  if (data.fullName) localStorage.setItem('fullName', data.fullName);
  if (data.role) localStorage.setItem('userRole', data.role);
}

export const useAuth = () => {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const login = async (email: string, password: string) => {
    const response = await authService.login(email, password);
    storeSession(response.data);
    setUser(response.data.user);
    return response;
  };

  const refreshToken = async () => {
    const refreshTokenStr = localStorage.getItem('refreshToken');
    if (!refreshTokenStr) return null;

    try {
      const res = await authService.refreshToken(refreshTokenStr);
      storeSession(res.data);
      return res.data.token as string;
    } catch (error) {
      logout();
      return null;
    }
  };

  const logout = () => {
    const refreshTokenStr = localStorage.getItem('refreshToken');
    if (refreshTokenStr) {
      // Best effort: revoke server-side, never block the UI logout.
      void authService.logout(refreshTokenStr).catch(() => undefined);
    }
    AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    setUser(null);
  };

  useEffect(() => {
    // Optional: Check for existing token on mount
    setLoading(false);
  }, []);

  return { user, login, logout, refreshToken, loading };
};
