import api from './api';

export const adminService = {
  /** GET /api/admin/dashboard/summary */
  getDashboardSummary: async () => {
    const res = await api.get('/api/admin/dashboard/summary', { skipCache: true });
    return res.data;
  },

  /** GET /api/admin/reports/revenue?from=&to=&groupBy= */
  getRevenueReport: async ({ from, to, groupBy } = {}) => {
    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;
    if (groupBy) params.groupBy = groupBy;
    const res = await api.get('/api/admin/reports/revenue', { params, skipCache: true });
    return res.data;
  },

  /** GET /api/admin/settings */
  getSettings: async () => {
    const res = await api.get('/api/admin/settings', { skipCache: true });
    return res.data || {};
  },

  /** PUT /api/admin/settings */
  updateSettings: async (settingsMap) => {
    const res = await api.put('/api/admin/settings', settingsMap);
    return res.data || {};
  },
};

export default adminService;
