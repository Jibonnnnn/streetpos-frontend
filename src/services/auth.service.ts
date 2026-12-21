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
};
