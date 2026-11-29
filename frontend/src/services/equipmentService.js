import api from './api';
import { optimizePayloadImages } from '../utils/imageUtils';

export const equipmentService = {
  getAllEquipments: async (targetMuscle = '') => {
    const response = await api.get('/api/equipments', {
      params: targetMuscle ? { targetMuscle } : {},
    });
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map((eq) => optimizePayloadImages(eq));
  },

  getEquipmentById: async (id) => {
    try {
      const response = await api.get(`/api/equipments/${id}`);
      return optimizePayloadImages(response.data);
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
    return optimizePayloadImages(response.data);
  },

  updateEquipment: async (id, data) => {
    const response = await api.put(`/api/equipments/${id}`, data);
    return optimizePayloadImages(response.data);
  },

  deleteEquipment: async (id) => {
    await api.delete(`/api/equipments/${id}`);
  },
};

export default equipmentService;
