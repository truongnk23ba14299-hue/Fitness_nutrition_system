import api from './api';

export const WEEK_DAYS = [
  { index: 1, short: 'T2', name: 'Monday' },
  { index: 2, short: 'T3', name: 'Tuesday' },
  { index: 3, short: 'T4', name: 'Wednesday' },
  { index: 4, short: 'T5', name: 'Thursday' },
  { index: 5, short: 'T6', name: 'Friday' },
  { index: 6, short: 'T7', name: 'Saturday' },
  { index: 7, short: 'CN', name: 'Sunday' },
];

export const dayName = (index) => WEEK_DAYS.find((d) => d.index === index)?.name || `Date ${index}`;

export const workoutPlanService = {
  /** HỌC VIÊN: GET /api/workout-plans/my — giáo án HLV giao (mới nhất trước) */
  getMyPlans: async () => {
    const response = await api.get('/api/workout-plans/my', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  /** HLV: GET /api/trainer/workout-plans?clientId= — giáo án mình đã soạn cho học viên */
  getPlansForClient: async (clientId) => {
    const response = await api.get('/api/trainer/workout-plans', { params: { clientId }, skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * HLV: POST /api/trainer/workout-plans
   * plan = { clientId, title, goal?, status?, startDate?, endDate?,
   *          days: [{ dayIndex 1-7, title?, focus?, exercises: [{ exerciseName, sets, reps, restSeconds?, note?, equipmentId?, sortOrder? }] }] }
   */
  createPlan: async (plan) => {
    const response = await api.post('/api/trainer/workout-plans', plan);
    return response.data;
  },

  /** HLV: PUT /api/trainer/workout-plans/{id} */
  updatePlan: async (id, plan) => {
    const response = await api.put(`/api/trainer/workout-plans/${id}`, plan);
    return response.data;
  },
};

export default workoutPlanService;
