import api from './api';

/** Định dạng yyyy-MM-dd theo giờ máy (không dùng toISOString để tránh lệch ngày do múi giờ) */
export const toIsoDate = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const diaryService = {
  /** GET /api/diary?date=yyyy-MM-dd — nhật ký calo của 1 ngày (mặc định hôm nay) */
  getByDate: async (date) => {
    const response = await api.get('/api/diary', {
      params: date ? { date } : undefined,
      skipCache: true,
    });
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * POST /api/diary
   * entry = { entryDate, entryType: 'MEAL'|'WORKOUT', title, calories (số dương), loggedTime 'HH:mm' }
   */
  create: async (entry) => {
    const response = await api.post('/api/diary', entry);
    return response.data;
  },

  /** DELETE /api/diary/{id} */
  remove: async (id) => {
    const response = await api.delete(`/api/diary/${id}`);
    return response.data;
  },
};

export default diaryService;
