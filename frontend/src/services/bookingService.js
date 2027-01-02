import api from './api';

export const bookingService = {
  bookPt: async (data) => {
    const response = await api.post('/api/bookings/pt', data);
    return response.data;
  },

  getMyBookings: async () => {
    const response = await api.get('/api/bookings/my', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  cancelBooking: async (id) => {
    const response = await api.put(`/api/bookings/${id}/cancel`);
    return response.data;
  },

  // Mặc định backend chỉ trả tháng hiện tại; truyền { year, month } hoặc { allMonths: true } để đổi
  getAdminBookings: async (params = {}) => {
    const response = await api.get('/api/admin/bookings', { params, skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  // Lễ tân/admin đặt lịch cho học viên (CONFIRMED ngay)
  createStaffBooking: async (data) => {
    const response = await api.post('/api/admin/bookings', data);
    return response.data;
  },

  updateBookingStatus: async (id, status, rejectReason = null) => {
    const payload = { status };
    if (rejectReason && String(rejectReason).trim()) {
      payload.rejectReason = String(rejectReason).trim();
    }
    const response = await api.put(`/api/admin/bookings/${id}/status`, payload);
    return response.data;
  },

  trainerUpdateBookingStatus: async (id, status, rejectReason = null) => {
    const payload = { status };
    if (rejectReason && String(rejectReason).trim()) {
      payload.rejectReason = String(rejectReason).trim();
    }
    const response = await api.put(`/api/trainer/bookings/${id}/status`, payload);
    return response.data;
  },

  rescheduleBooking: async (id, payloadOrDateTime) => {
    const payload =
      typeof payloadOrDateTime === 'string'
        ? { bookingDateTime: payloadOrDateTime }
        : payloadOrDateTime;
    const response = await api.put(`/api/admin/bookings/${id}/reschedule`, payload);
    return response.data;
  },

  getMyTrainerBookings: async () => {
    const response = await api.get('/api/trainer/bookings', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  completeTrainerBooking: async (id, trainerNote = '') => {
    const response = await api.put(`/api/trainer/bookings/${id}/complete`, {
      trainerNote: trainerNote ? String(trainerNote).trim() : null,
    });
    return response.data;
  },
};

export default bookingService;
