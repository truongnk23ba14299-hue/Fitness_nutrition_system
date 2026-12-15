import api from './api';

export const WEEK_DAYS = [
  { index: 1, short: 'Mon', name: 'Monday' },
  { index: 2, short: 'Tue', name: 'Tuesday' },
  { index: 3, short: 'Wed', name: 'Wednesday' },
  { index: 4, short: 'Thu', name: 'Thursday' },
  { index: 5, short: 'Fri', name: 'Friday' },
  { index: 6, short: 'Sat', name: 'Saturday' },
  { index: 7, short: 'Sun', name: 'Sunday' },
];

export const dayName = (index) => WEEK_DAYS.find((d) => d.index === index)?.name || `Day ${index}`;

export const workoutPlanService = {
  /** CLIENT: GET /api/workout-plans/my — workout plans assigned by trainers (newest first) */
  getMyPlans: async () => {
    const response = await api.get('/api/workout-plans/my', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  /** TRAINER: GET /api/trainer/workout-plans?clientId= — plans this trainer created for the client */
  getPlansForClient: async (clientId) => {
    const response = await api.get('/api/trainer/workout-plans', { params: { clientId }, skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * TRAINER: POST /api/trainer/workout-plans
   * plan = { clientId, title, goal?, status?, startDate?, endDate?,
   *          days: [{ dayIndex 1-7, title?, focus?, exercises: [{ exerciseName, sets, reps, restSeconds?, note?, equipmentId?, sortOrder? }] }] }
   */
  createPlan: async (plan) => {
    const response = await api.post('/api/trainer/workout-plans', plan);
    return response.data;
  },

  /** TRAINER: PUT /api/trainer/workout-plans/{id} */
  updatePlan: async (id, plan) => {
    const response = await api.put(`/api/trainer/workout-plans/${id}`, plan);
    return response.data;
  },
};

export default workoutPlanService;
