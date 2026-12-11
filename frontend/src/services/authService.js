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
        getApiErrorMessage(error, 'Incorrect email, phone number, or password.')
      );
    }
  },

  /**
   * Step 1 registration: POST /api/auth/register/request-otp
   * { fullName, email, password, confirmPassword }
   */
  requestRegisterOtp: async (data) => {
    const response = await api.post('/api/auth/register/request-otp', data);
    return response.data;
  },

  /**
   * Step 2 registration: POST /api/auth/register/verify-otp
   * { email, otp } -> returns LoginResponse (JWT + user)
   */
  verifyRegisterOtp: async (data) => {
    const response = await api.post('/api/auth/register/verify-otp', data);
    return response.data;
  },

  /**
   * Step 1 forgot password: POST /api/auth/forgot-password/request-otp
   */
  requestPasswordResetOtp: async (email) => {
    const response = await api.post('/api/auth/forgot-password/request-otp', { email });
    return response.data;
  },

  /**
   * Step 2 forgot password: POST /api/auth/forgot-password/reset
   */
  resetPasswordWithOtp: async (data) => {
    const response = await api.post('/api/auth/forgot-password/reset', data);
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
