import api from './api';

export const posService = {
  /**
   * POST /api/staff/pos/sales
   * Lễ tân bán vé ngày / gói tập tại quầy (CASH hoặc VIETQR)
   */
  createSale: async (payload) => {
    const res = await api.post('/api/staff/pos/sales', payload);
    return res.data;
  },

  /**
   * GET /api/staff/pos/sales/summary
   * Thống kê nhanh lượt bán POS trong ngày cho Dashboard Lễ tân
   */
  getTodaySummary: async () => {
    const res = await api.get('/api/staff/pos/sales/summary', { skipCache: true });
    return res.data;
  },
};

export default posService;
