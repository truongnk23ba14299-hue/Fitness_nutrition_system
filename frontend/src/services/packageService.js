import api from './api';
import { optimizePayloadImages } from '../utils/imageUtils';

export const normalizePackageRecord = (raw = {}, sourceList = []) => {
  const targetId = raw?.id ?? raw?.packageId;
  const fromList = Array.isArray(sourceList)
    ? sourceList.find((p) => String(p?.id) === String(targetId))
    : null;

  const scheduleDetails =
    raw?.scheduleDetails ||
    raw?.schedule_details ||
    raw?.schedule ||
    fromList?.scheduleDetails ||
    fromList?.schedule ||
    '';

  const isActive =
    raw?.isActive !== undefined
      ? Boolean(raw.isActive)
      : raw?.active !== undefined
      ? Boolean(raw.active)
      : fromList?.isActive !== undefined
      ? Boolean(fromList.isActive)
      : true;

  return optimizePayloadImages({
    ...(fromList || {}),
    ...(raw || {}),
    id: targetId ?? fromList?.id,
    title: raw?.title || fromList?.title || '',
    price: Number(raw?.price ?? fromList?.price ?? 0),
    durationMonths: Number(raw?.durationMonths ?? raw?.duration_months ?? fromList?.durationMonths ?? 1),
    description: raw?.description ?? fromList?.description ?? '',
    imageUrl: raw?.imageUrl ?? raw?.image_url ?? fromList?.imageUrl ?? '',
    benefits: raw?.benefits ?? fromList?.benefits ?? '',
    scheduleDetails,
    schedule: scheduleDetails,
    trainerInfo: raw?.trainerInfo ?? raw?.trainer_info ?? fromList?.trainerInfo ?? '',
    isActive,
  });
};

export const packageService = {
  getAllPackages: async () => {
    const response = await api.get('/api/packages');
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map((p) => normalizePackageRecord(p));
  },

  getPackageById: async (id) => {
    const allPackages = await packageService.getAllPackages();
    const fromList = allPackages.find((p) => String(p.id) === String(id));

    try {
      const response = await api.get(`/api/packages/${id}`, { skipCache: true });
      const detail = response.data || {};
      return normalizePackageRecord(detail, allPackages);
    } catch (error) {
      const status = error?.response?.status;
      if ((status === 401 || status === 403) && fromList) {
        return fromList;
      }
      if (fromList && status !== 404) {
        return fromList;
      }
      throw error;
    }
  },

  getPackageStatistics: async (id) => {
    try {
      const response = await api.get(`/api/packages/${id}/statistics`, { skipCache: true });
      const data = response.data || {};
      return {
        packageId: data.packageId ?? id,
        packageTitle: data.packageTitle ?? '',
        isActive: data.isActive ?? true,
        activeStudents: data.activeStudents ?? 0,
        totalEnrollments: data.totalEnrollments ?? 0,
      };
    } catch (error) {
      // SecurityConfig có thể trả 401/403 cho khách chưa đăng nhập -> không tự bịa số liệu
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        return null;
      }
      return null;
    }
  },

  // idempotencyKey giữ nguyên khi bấm lại để server không tạo trùng đăng ký
  enrollPackage: async (enrollData, idempotencyKey) => {
    const response = await api.post('/api/package-enrollments', enrollData, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    });
    return response.data;
  },

  getMyEnrollments: async () => {
    const response = await api.get('/api/package-enrollments/my-enrollments', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  getAdminEnrollments: async (keyword = '') => {
    const response = await api.get('/api/admin/package-enrollments', {
      params: keyword ? { keyword } : {},
      skipCache: true,
    });
    return response.data || {
      totalRevenue: 0,
      totalEnrollments: 0,
      activeCount: 0,
      expiredCount: 0,
      cancelledCount: 0,
      enrollments: [],
    };
  },

  updateEnrollmentStatus: async (id, status) => {
    const response = await api.put(`/api/admin/package-enrollments/${id}/status`, { status });
    return response.data;
  },

  adminGetAllPackages: async () => {
    const response = await api.get('/api/admin/packages', { skipCache: true });
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map((p) => normalizePackageRecord(p));
  },

  adminCreatePackage: async (pkgData) => {
    const response = await api.post('/api/admin/packages', pkgData);
    return normalizePackageRecord(response.data || pkgData);
  },

  adminUpdatePackage: async (id, pkgData) => {
    const response = await api.put(`/api/admin/packages/${id}`, pkgData);
    return normalizePackageRecord(response.data || pkgData);
  },

  adminDeletePackage: async (id) => {
    const response = await api.delete(`/api/admin/packages/${id}`);
    return response.data;
  },
};

export default packageService;
