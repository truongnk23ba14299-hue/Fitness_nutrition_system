import api from './api';

export const orderService = {
  /**
   * POST /api/orders — idempotencyKey giữ nguyên khi bấm lại để server không tạo trùng đơn.
   */
  createOrder: async (orderData, idempotencyKey) => {
    const response = await api.post('/api/orders', orderData, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    });
    return response.data;
  },

  /**
   * GET /api/orders/my-orders — backend trả sẵn đầy đủ OrderResponse
   * (items, paymentStatus, thông tin QR) trong 1 lần gọi.
   */
  getMyOrders: async () => {
    const response = await api.get('/api/orders/my-orders', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  getMyOrderById: async (id) => {
    const response = await api.get(`/api/orders/my-orders/${id}`, { skipCache: true });
    return response.data;
  },

  getAdminOrders: async (status = '') => {
    const response = await api.get('/api/admin/orders', {
      params: status ? { status } : {},
      skipCache: true,
    });
    return Array.isArray(response.data) ? response.data : [];
  },

  getAdminOrderById: async (id) => {
    const response = await api.get(`/api/admin/orders/${id}`, { skipCache: true });
    return response.data;
  },

  updateOrderStatus: async (id, status) => {
    const response = await api.put(`/api/admin/orders/${id}/status`, { status });
    return response.data;
  },
};

export default orderService;
