import api from './api';
import { optimizePayloadImages } from '../utils/imageUtils';

export const trainerService = {
  getAllTrainers: async (specialty = '') => {
    const response = await api.get('/api/trainers', {
      params: specialty ? { specialty } : {},
    });
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map((t) => optimizePayloadImages(t));
  },

  getTrainerById: async (id) => {
    const response = await api.get(`/api/trainers/${id}`);
    return optimizePayloadImages(response.data);
  },

  getTrainerSchedule: async (id, date = '') => {
    const response = await api.get(`/api/trainers/${id}/schedule`, {
      params: date ? { date } : {},
      skipCache: true,
    });
    return response.data;
  },

  getTrainerReviews: async (id) => {
    const response = await api.get(`/api/trainers/${id}/reviews`, { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  // ===== TRAINER SELF-SERVICE (/api/trainer/**) =====

  getMyTrainerProfile: async () => {
    const response = await api.get('/api/trainer/profile', { skipCache: true });
    return optimizePayloadImages(response.data);
  },

  getMyTrainerSchedule: async (date = '') => {
    const response = await api.get('/api/trainer/schedule', {
      params: date ? { date } : {},
      skipCache: true,
    });
    return response.data;
  },

  updateMyTrainerProfile: async ({ bio, experienceYears }) => {
    const response = await api.put('/api/trainer/profile', {
      bio: bio !== undefined && bio !== null ? String(bio).trim() : '',
      experienceYears: experienceYears !== '' && experienceYears !== null && experienceYears !== undefined
        ? Number(experienceYears)
        : null,
    });
    return optimizePayloadImages(response.data);
  },

  getMyClients: async () => {
    const response = await api.get('/api/trainer/clients', { skipCache: true });
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map((c) => optimizePayloadImages(c));
  },

  getClientDetail: async (userId) => {
    const response = await api.get(`/api/trainer/clients/${userId}`, { skipCache: true });
    return optimizePayloadImages(response.data);
  },

  updateBlockedSlot: async ({ slotStart, reason = 'Trainer busy', blocked }) => {
    const response = await api.put('/api/trainer/schedule/blocked-slots', {
      slotStart,
      reason,
      blocked: Boolean(blocked),
    });
    return response.data;
  },

  // ===== ADMIN (/api/admin/trainers/**) =====

  adminGetAllTrainers: async ({ keyword = '', isActive } = {}) => {
    const params = {};
    if (keyword) params.keyword = keyword;
    if (typeof isActive === 'boolean') params.isActive = isActive;
    const response = await api.get('/api/admin/trainers', { params, skipCache: true });
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map((t) => optimizePayloadImages(t));
  },

  adminCreateTrainer: async (data) => {
    const response = await api.post('/api/admin/trainers', data);
    return optimizePayloadImages(response.data);
  },

  adminUpdateTrainer: async (id, data) => {
    const response = await api.put(`/api/admin/trainers/${id}`, data);
    return optimizePayloadImages(response.data);
  },

  adminUpdateTrainerStatus: async (id, isActive) => {
    const response = await api.put(`/api/admin/trainers/${id}/status`, {
      isActive: Boolean(isActive),
    });
    return optimizePayloadImages(response.data);
  },
};

export default trainerService;
