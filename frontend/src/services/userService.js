import api from './api';

export const userService = {
  getMyProfile: async () => {
    const response = await api.get('/api/users/me', { skipCache: true });
    return response.data;
  },

  updateMyProfile: async (data) => {
    const response = await api.put('/api/users/me', data);
    return response.data;
  },

  changePassword: async (passData) => {
    const response = await api.put('/api/users/change-password', passData);
    return response.data;
  },

  setInitialPassword: async (passData) => {
    const response = await api.post('/api/users/set-password', passData);
    return response.data;
  },

  getAllUsersForAdmin: async (role = '', keyword = '') => {
    const response = await api.get('/api/admin/users', {
      params: {
        ...(role ? { role } : {}),
        ...(keyword ? { keyword } : {}),
      },
      skipCache: true,
    });
    return Array.isArray(response.data) ? response.data : [];
  },

  updateUserStatus: async (id, status) => {
    const response = await api.put(`/api/admin/users/${id}/status`, { status });
    return response.data;
  },

  createUserByAdmin: async (data) => {
    const response = await api.post('/api/admin/users', data);
    return response.data;
  },

    updateUserByAdmin: async (id, data) => {
    const response = await api.put(`/api/admin/users/${id}`, data);
    return response.data;
  },
};

export default userService;
