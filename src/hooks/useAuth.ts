import { useState, useEffect } from 'react';
import { authService } from '@/services/auth.service';
import { clearAuthStorage, storeAccessToken } from '@/lib/roles';

export const useAuth = () => {
  const [user, setUser] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const login = async (email: string, password: string) => {
    const response = await authService.login(email, password);
    const data = response.data;
    storeAccessToken(data.token);
    if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);
    if (data.fullName) localStorage.setItem('fullName', data.fullName);
    if (data.role) localStorage.setItem('userRole', data.role);
    setUser(data.user);
    return response;
  };

  const logout = () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      // Best effort: revoke server-side, never block the UI logout.
      void authService.logout(refreshToken).catch(() => undefined);
    }
    clearAuthStorage();
    setUser(null);
  };

  useEffect(() => {
    // Optional: Check for existing token on mount
    setLoading(false);
  }, []);

  return { user, login, logout, loading };
};
