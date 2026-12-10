import api from './api';
import { optimizePayloadImages } from '../utils/imageUtils';

const INACTIVE_EQUIPMENT_KEY = 'fitlife_inactive_equipments';

const readInactiveEquipmentIds = () => {
  try {
    const raw = localStorage.getItem(INACTIVE_EQUIPMENT_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(Number) : []);
  } catch {
    return new Set();
  }
};

const withActiveState = (eq, inactiveIds) => {
  const optimized = optimizePayloadImages(eq);
  if (!optimized || typeof optimized !== 'object') return optimized;
  return {
    ...optimized,
    isActive: !inactiveIds.has(Number(optimized.id)),
  };
};

export const equipmentService = {
  getAllEquipments: async (targetMuscle = '') => {
    const response = await api.get('/api/equipments', {
      params: targetMuscle ? { targetMuscle } : {},
    });
    const list = Array.isArray(response.data) ? response.data : [];
    const inactiveIds = readInactiveEquipmentIds();
    return list.map((eq) => withActiveState(eq, inactiveIds));
  },

  getEquipmentById: async (id) => {
    const inactiveIds = readInactiveEquipmentIds();
    try {
      const response = await api.get(`/api/equipments/${id}`);
      return withActiveState(response.data, inactiveIds);
    } catch (error) {
      const status = error?.response?.status;
      if (status === 401 || status === 403) {
        const list = await equipmentService.getAllEquipments();
        const found = list.find((e) => String(e.id) === String(id));
        if (found) return found;
      }
      throw error;
    }
  },

  addEquipment: async (data) => {
    const response = await api.post('/api/equipments', data);
    return withActiveState(response.data, readInactiveEquipmentIds());
  },

  updateEquipment: async (id, data) => {
    const response = await api.put(`/api/equipments/${id}`, data);
    return withActiveState(response.data, readInactiveEquipmentIds());
  },

  deleteEquipment: async (id) => {
    await api.delete(`/api/equipments/${id}`);
  },
};

export default equipmentService;