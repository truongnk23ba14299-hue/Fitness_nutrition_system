import api from './api';

export const paymentService = {
  /**
   * GET /api/payments/my
   * Lấy lịch sử hóa đơn thanh toán tập trung (gói tập + shop sản phẩm + POS)
   */
  getMyPayments: async () => {
    const res = await api.get('/api/payments/my', { skipCache: true });
    return Array.isArray(res.data) ? res.data : [];
  },

    getAllAdminPayments: async () => {
    const res = await api.get('/api/payments/admin/all', { skipCache: true });
    return Array.isArray(res.data) ? res.data : [];
  },

  /**
   * GET /api/payments/{paymentCode}/status
   * Polling kiểm tra trạng thái thanh toán VietQR (3 giây/lần)
   */
  getPaymentStatus: async (paymentCode) => {
    const res = await api.get(`/api/payments/${encodeURIComponent(paymentCode)}/status`, {
      skipCache: true,
    });
    return res.data;
  },

  /**
   * POST /api/payments/{paymentCode}/cancel
   * Chủ động hủy giao dịch QR đang PENDING
   */
  cancelPayment: async (paymentCode) => {
    const res = await api.post(`/api/payments/${encodeURIComponent(paymentCode)}/cancel`);
    return res.data;
  },

  /** ADMIN: GET /api/admin/bank-transactions?status=ACTION|ALL|... */
  getBankTransactions: async (status = 'ACTION') => {
    const res = await api.get('/api/admin/bank-transactions', { params: { status }, skipCache: true });
    return Array.isArray(res.data) ? res.data : [];
  },

  /** ADMIN: GET /api/admin/bank-transactions/summary */
  getBankTransactionsSummary: async () => {
    const res = await api.get('/api/admin/bank-transactions/summary', { skipCache: true });
    return res.data || { needsAction: 0 };
  },

  /** ADMIN: PUT /api/admin/bank-transactions/{id}/resolve  { action: REACTIVATED, note } (kích hoạt lại gói tập chuyển trễ) */
  resolveBankTransaction: async (id, action, note) => {
    const res = await api.put(`/api/admin/bank-transactions/${id}/resolve`, { action, note });
    return res.data;
  },

  /**
   * POST /api/payments/dev/simulate-paid/{paymentCode}
   * API dev giả lập đối soát thành công (chỉ ADMIN & dev-simulate-enabled=true)
   */
  simulatePaidForDev: async (paymentCode) => {
    const res = await api.post(`/api/payments/dev/simulate-paid/${encodeURIComponent(paymentCode)}`);
    return res.data;
  },
};

export default paymentService;
