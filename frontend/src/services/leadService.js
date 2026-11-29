import api from './api';

export const leadService = {
  /** POST /api/leads (public) */
  createLead: async (payload) => {
    const res = await api.post('/api/leads', payload);
    return res.data;
  },

  /** GET /api/leads (STAFF / ADMIN) */
  getAllLeads: async () => {
    const res = await api.get('/api/leads', { skipCache: true });
    return Array.isArray(res.data) ? res.data : [];
  },

  /** PUT /api/leads/{id}/status (STAFF / ADMIN) */
  updateLeadStatus: async (id, status) => {
    const res = await api.put(`/api/leads/${id}/status`, { status });
    return res.data;
  },
};

export default leadService;
