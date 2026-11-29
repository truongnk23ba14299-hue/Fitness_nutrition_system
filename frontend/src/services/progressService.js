import api from './api';

export const calcBmi = (weightKg, heightCm) => {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!(w > 0) || !(h > 0)) return null;
  return Math.round((w / (h * h)) * 10) / 10;
};

const normalizeRecord = (rec = {}) => {
  const weight = Number(rec.weightKg ?? rec.weight ?? 0);
  const heightCm = rec.heightCm != null ? Number(rec.heightCm) : null;
  const bodyFat = rec.bodyFatPct != null ? Number(rec.bodyFatPct) : (rec.bodyFat != null ? Number(rec.bodyFat) : null);
  const muscleMass = rec.muscleKg != null ? Number(rec.muscleKg) : (rec.muscleMass != null ? Number(rec.muscleMass) : null);
  const bmi = rec.bmi != null ? Number(rec.bmi) : calcBmi(weight, heightCm);

  return {
    id: rec.id,
    date: String(rec.recordDate || rec.date || '').slice(0, 10),
    weight,
    heightCm,
    bodyFat,
    muscleMass,
    bmi,
    note: rec.note || '',
    createdAt: rec.createdAt || null,
  };
};

const sortByDate = (list) =>
  [...list].sort((a, b) => String(a.date).localeCompare(String(b.date)) || Number(a.id || 0) - Number(b.id || 0));

export const progressService = {
  /** GET /api/progress/my-records */
  getRecords: async () => {
    const response = await api.get('/api/progress/my-records', { skipCache: true });
    const list = Array.isArray(response.data) ? response.data : [];
    return sortByDate(list.map(normalizeRecord));
  },

  /** POST /api/progress/my-records (BodyRecordRequest) */
  addRecord: async (record) => {
    const payload = {
      recordDate: record.date || record.recordDate || new Date().toISOString().slice(0, 10),
      weightKg: Number(record.weight ?? record.weightKg),
      heightCm: record.heightCm !== '' && record.heightCm !== undefined && record.heightCm !== null
        ? Number(record.heightCm)
        : null,
      bodyFatPct: record.bodyFat !== '' && record.bodyFat !== undefined && record.bodyFat !== null
        ? Number(record.bodyFat)
        : null,
      muscleKg: record.muscleMass !== '' && record.muscleMass !== undefined && record.muscleMass !== null
        ? Number(record.muscleMass)
        : null,
      note: record.note && String(record.note).trim() ? String(record.note).trim() : null,
    };
    await api.post('/api/progress/my-records', payload);
    return progressService.getRecords();
  },

  /** DELETE /api/progress/my-records/{id} */
  deleteRecord: async (recordId) => {
    await api.delete(`/api/progress/my-records/${recordId}`);
    return progressService.getRecords();
  },
};

export default progressService;
