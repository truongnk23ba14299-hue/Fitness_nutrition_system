import api from './api';

// Backend provides PUT /api/users/{id}/nutrition-target
export const NUTRITION_SAVE_SUPPORTED = true;

const normalizeTarget = (d) => {
  if (!d || typeof d !== 'object' || Number(d.targetCalories) <= 0) return null;
  return {
    ...d,
    proteinG: d.proteinG ?? d.protein ?? 0,
    carbsG: d.carbsG ?? d.carbs ?? 0,
    fatG: d.fatG ?? d.fat ?? 0,
    // Keep backward-compatible aliases for the UI
    protein: d.proteinG ?? d.protein ?? 0,
    carbs: d.carbsG ?? d.carbs ?? 0,
    fat: d.fatG ?? d.fat ?? 0,
  };
};

const toNumberOrNull = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const toIntOrNull = (v) => {
  const n = toNumberOrNull(v);
  return n === null ? null : Math.round(n);
};

export const nutritionService = {
  /**
   * GET /api/users/{id}/nutrition-target
   * Returns null if the user has no target set yet (404).
   */
  getTarget: async (userId) => {
    if (!userId) return null;
    try {
      const response = await api.get(`/api/users/${userId}/nutrition-target`, { skipCache: true });
      return normalizeTarget(response.data);
    } catch (error) {
      const status = error?.response?.status;
      if (status === 404 || status === 500) {
        return null;
      }
      throw error;
    }
  },

  /**
   * PUT /api/users/{id}/nutrition-target — account owner or assigned trainer.
   * Accepts both protein/carbs/fat and proteinG/carbsG/fatG.
   */
  saveTarget: async (userId, target) => {
    const payload = {
      gender: target.gender || null,
      age: toIntOrNull(target.age),
      heightCm: toNumberOrNull(target.heightCm),
      weightKg: toNumberOrNull(target.weightKg),
      activityLevel: target.activityLevel || null,
      goal: target.goal || null,
      bmr: toIntOrNull(target.bmr),
      tdee: toIntOrNull(target.tdee),
      targetCalories: toIntOrNull(target.targetCalories),
      proteinG: toIntOrNull(target.proteinG ?? target.protein),
      carbsG: toIntOrNull(target.carbsG ?? target.carbs),
      fatG: toIntOrNull(target.fatG ?? target.fat),
      waterMl: toIntOrNull(target.waterMl),
      recommendation: target.recommendation ?? null,
    };
    const response = await api.put(`/api/users/${userId}/nutrition-target`, payload);
    return normalizeTarget(response.data);
  },

  /** GET /api/nutrition-plans/my — meal plans assigned by trainers to the logged-in client */
  getMyPlans: async () => {
    const response = await api.get('/api/nutrition-plans/my', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * POST /api/trainer/nutrition-plans
   * plan = { clientId, title, goal?, status?, items: [{ mealSlot, mealId? | customName?, calories?, sortOrder? }] }
   */
  createPlan: async (plan) => {
    const response = await api.post('/api/trainer/nutrition-plans', plan);
    return response.data;
  },

  /** GET /api/meals?category= — Eat Clean meal library */
  getMeals: async (category) => {
    const response = await api.get('/api/meals', { params: category ? { category } : undefined });
    return Array.isArray(response.data) ? response.data : [];
  },

  /** GET /api/consultations/my-trainers — trainers currently assigned to the client */
  getMyConsultationTrainers: async () => {
    const response = await api.get('/api/consultations/my-trainers', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  /** GET /api/consultations/unread-summary — unread counts & last message per conversation */
  getUnreadSummary: async () => {
    const response = await api.get('/api/consultations/unread-summary', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  /** GET /api/consultations/{clientId}/messages?trainerId= */
  getMessages: async (clientId, trainerId) => {
    const response = await api.get(`/api/consultations/${clientId}/messages`, {
      params: trainerId ? { trainerId } : undefined,
      skipCache: true,
    });
    return Array.isArray(response.data) ? response.data : [];
  },

  /** POST /api/consultations/{clientId}/messages — body { content, trainerId? } */
  sendMessage: async (clientId, content, trainerId) => {
    const response = await api.post(`/api/consultations/${clientId}/messages`, {
      content,
      ...(trainerId ? { trainerId } : {}),
    });
    return response.data;
  },
};

export default nutritionService;
