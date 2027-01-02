import api from './api';

const asList = (data) => (Array.isArray(data) ? data : []);

/** Admin: meal library and sample menus */
export const adminMealService = {
  /** GET /api/admin/meals?keyword=&category=&isActive=&sortBy=&sortDir= */
  getMeals: async (params = {}) => {
    const res = await api.get('/api/admin/meals', { params, skipCache: true });
    return asList(res.data);
  },

  createMeal: async (data) => (await api.post('/api/admin/meals', data)).data,

  updateMeal: async (id, data) => (await api.put(`/api/admin/meals/${id}`, data)).data,

  updateMealStatus: async (id, isActive) =>
    (await api.put(`/api/admin/meals/${id}/status`, { isActive })).data,

  getMenus: async () => {
    const res = await api.get('/api/admin/sample-menus', { skipCache: true });
    return asList(res.data);
  },

  createMenu: async (data) => (await api.post('/api/admin/sample-menus', data)).data,

  updateMenu: async (id, data) => (await api.put(`/api/admin/sample-menus/${id}`, data)).data,

  /** status: 'DRAFT' | 'PUBLISHED' */
  updateMenuStatus: async (id, status) =>
    (await api.put(`/api/admin/sample-menus/${id}/status`, { status })).data,

  deleteMenu: async (id) => {
    await api.delete(`/api/admin/sample-menus/${id}`);
  },
};

export default adminMealService;
