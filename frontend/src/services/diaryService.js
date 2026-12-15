import api from './api';

/** Format as yyyy-MM-dd in local time (avoids toISOString to prevent timezone date shifts) */
export const toIsoDate = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const diaryService = {
  /** GET /api/diary?date=yyyy-MM-dd — calorie diary for one day (default: today) */
  getByDate: async (date) => {
    const response = await api.get('/api/diary', {
      params: date ? { date } : undefined,
      skipCache: true,
    });
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * POST /api/diary
   * entry = { entryDate, entryType: 'MEAL'|'WORKOUT', title, calories (positive number), loggedTime 'HH:mm' }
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
