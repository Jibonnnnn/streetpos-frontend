import api from './api';

export const authService = {
  login: async (email: string, password: string) => {
    return api.post('/auth/login', { email, password });
  },
  refreshToken: async (refreshToken: string) => {
    return api.post('/auth/refresh', { refreshToken });
  },
  logout: async (refreshToken: string) => {
    return api.post('/auth/logout', { refreshToken });
  },
  changePassword: async (currentPassword: string, newPassword: string) => {
    return api.post('/auth/change-password', { currentPassword, newPassword });
  },
  forgotPassword: async (email: string) => {
    return api.post('/auth/forgot-password', { email });
  },
  resetPassword: async (email: string, token: string, newPassword: string) => {
    return api.post('/auth/reset-password', { email, token, newPassword });
  },
  createResetLink: async (userId: number) => {
    return api.post<{ email: string; resetUrl: string }>(
      `/auth/reset-link/${userId}`,
    );
  },
};
