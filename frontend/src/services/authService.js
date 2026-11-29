import api, { getApiErrorMessage } from './api';

export const authService = {
  login: async (identifier, password) => {
    try {
      const response = await api.post('/api/auth/login', {
        identifier,
        email: identifier,
        password,
      });
      return response.data;
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Incorrect phone/email or password.')
      );
    }
  },

  /**
   * POST /api/auth/register-phone — { fullName, phone, password, confirmPassword, email? }
   * Trả LoginResponse (token) để đăng nhập luôn. Lỗi giữ nguyên để trang đăng ký đọc mã 409/429.
   */
  registerPhone: async (data) => {
    const response = await api.post('/api/auth/register-phone', data);
    return response.data;
  },

  loginWithGoogle: async (idToken) => {
    try {
      const response = await api.post('/api/auth/google', { idToken });
      return response.data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Google account verification failed.'));
    }
  },

  getMe: async () => {
    const response = await api.get('/api/auth/me', { skipCache: true });
    return response.data;
  },
};

export default authService;
