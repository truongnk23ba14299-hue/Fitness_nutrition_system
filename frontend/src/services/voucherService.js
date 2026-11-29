import api, { getApiErrorMessage } from './api';

const normalizeVoucher = (v) => {
  if (!v || typeof v !== 'object') return v;
  const activeFlag = v.active ?? v.isActive ?? false;
  return {
    ...v,
    active: activeFlag,
    isActive: activeFlag,
  };
};

const toLocalDateTime = (val, endOfDay = false) => {
  if (!val) {
    const d = new Date();
    const datePart = d.toISOString().slice(0, 10);
    return `${datePart}T${endOfDay ? '23:59:59' : '00:00:00'}`;
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return `${str}T${endOfDay ? '23:59:59' : '00:00:00'}`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str)) {
    return `${str}:00`;
  }
  return str.replace(/\.\d+Z?$/, '').replace(/Z$/, '').slice(0, 19);
};

export const voucherService = {
  /** GET /api/vouchers?scope=PACKAGE|PRODUCT|ALL */
  getAvailableVouchers: async (scope = 'ALL') => {
    const res = await api.get('/api/vouchers', {
      params: scope ? { scope } : {},
      skipCache: true,
    });
    const list = Array.isArray(res.data) ? res.data : [];
    return list.map(normalizeVoucher);
  },

  /** POST /api/vouchers/validate */
  validateVoucher: async (code, subtotal, scope = 'ALL') => {
    const normalizedCode = String(code || '').trim().toUpperCase();
    const numericSubtotal = Number(subtotal) || 0;
    if (!normalizedCode) {
      return {
        valid: false,
        message: 'Enter a discount code.',
        discountAmount: 0,
        finalAmount: numericSubtotal,
        voucher: null,
      };
    }

    try {
      const res = await api.post('/api/vouchers/validate', {
        code: normalizedCode,
        subtotal: numericSubtotal,
        scope,
      });
      const data = res.data || {};
      return {
        ...data,
        voucher: data.voucher ? normalizeVoucher(data.voucher) : null,
      };
    } catch (err) {
      return {
        valid: false,
        message: getApiErrorMessage(err, 'Invalid discount code or it can’t be applied.'),
        discountAmount: 0,
        finalAmount: numericSubtotal,
        voucher: null,
      };
    }
  },

  /** GET /api/admin/vouchers */
  getAllAdminVouchers: async () => {
    const res = await api.get('/api/admin/vouchers', { skipCache: true });
    const list = Array.isArray(res.data) ? res.data : [];
    return list.map(normalizeVoucher);
  },

  /** POST /api/admin/vouchers (khớp CreateVoucherRequest) */
  createVoucher: async (payload) => {
    const discountType = String(payload.discountType || 'PERCENT').toUpperCase();
    const rawMax = Number(payload.maxDiscount);
    const body = {
      code: String(payload.code || '').trim().toUpperCase(),
      title: String(payload.title || '').trim(),
      discountType,
      discountValue: Number(payload.discountValue),
      maxDiscount: discountType === 'PERCENT' && rawMax > 0 ? rawMax : null,
      minOrderValue: Number(payload.minOrderValue) || 0,
      quantity: Math.max(1, parseInt(payload.quantity, 10) || 100),
      scope: payload.scope || 'ALL',
      isActive: payload.isActive !== false,
      startedDate: toLocalDateTime(
        payload.startedDate || payload.startDate || new Date().toISOString().slice(0, 10),
        false
      ),
      expiryDate: toLocalDateTime(payload.expiryDate || '2027-12-31', true),
    };
    const res = await api.post('/api/admin/vouchers', body);
    return normalizeVoucher(res.data);
  },

  /** PUT /api/admin/vouchers/{id} (khớp UpdateVoucherRequest) */
  updateVoucher: async (id, payload) => {
    const discountType = String(payload.discountType || 'PERCENT').toUpperCase();
    const rawMax = Number(payload.maxDiscount);
    const body = {
      title: String(payload.title || '').trim(),
      discountType,
      discountValue: Number(payload.discountValue),
      maxDiscount: discountType === 'PERCENT' && rawMax > 0 ? rawMax : null,
      minOrderValue: Number(payload.minOrderValue) || 0,
      quantity: Math.max(1, parseInt(payload.quantity, 10) || 1),
      scope: payload.scope || 'ALL',
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      startedDate: toLocalDateTime(
        payload.startedDate || payload.startDate || new Date().toISOString().slice(0, 10),
        false
      ),
      expiryDate: toLocalDateTime(payload.expiryDate || '2027-12-31', true),
    };
    const res = await api.put(`/api/admin/vouchers/${id}`, body);
    return normalizeVoucher(res.data);
  },

  toggleVoucherActive: async (voucher) => {
    const nextActive = !(voucher.active ?? voucher.isActive);
    return voucherService.updateVoucher(voucher.id, {
      title: voucher.title,
      discountType: voucher.discountType,
      discountValue: voucher.discountValue,
      maxDiscount: voucher.maxDiscount,
      minOrderValue: voucher.minOrderValue,
      quantity: Math.max(1, Number(voucher.quantity) || Number(voucher.usedCount) || 1),
      scope: voucher.scope || 'ALL',
      isActive: nextActive,
      startedDate: voucher.startDate || voucher.startedDate,
      expiryDate: voucher.expiryDate,
    });
  },

  /** DELETE /api/admin/vouchers/{id} */
  deleteVoucher: async (id) => {
    await api.delete(`/api/admin/vouchers/${id}`);
  },
};

export default voucherService;
