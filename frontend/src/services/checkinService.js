import api, { getApiErrorMessage } from './api';

/**
 * Check-in service (QR membership card)
 * - QR payload format: `FL2.<userId>.<exp>.<sig>` (signed by the backend, refreshed every ~30s)
 * - API: GET /api/users/me/checkin-token, GET /api/staff/members, GET /api/staff/members/{id}/membership,
 *        POST /api/checkins, GET /api/checkins?date=YYYY-MM-DD, GET /api/checkins?limit=N
 */

export const QR_PREFIX = 'FITLIFE';
export const CHECKIN_UPDATED_EVENT = 'fitlife:checkins-updated';
export const DUPLICATE_WINDOW_MS = 2 * 60 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Mã QR động có chữ ký do backend cấp: FL2.<userId>.<exp>.<sig> */
const SIGNED_QR_RE = /^FL2\.(\d+)\.(\d+)\.([A-Za-z0-9_-]+)$/;
export const isSignedQr = (code) => SIGNED_QR_RE.test(String(code ?? '').trim());

export const formatMemberCode = (userId) =>
  userId === undefined || userId === null || userId === ''
    ? '—'
    : `FL-${String(userId).padStart(5, '0')}`;

export const normalizeText = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const normalizePhone = (str = '') => {
  let p = String(str).replace(/[\s.\-()]/g, '');
  if (p.startsWith('+84')) p = '0' + p.slice(3);
  else if (/^84\d{9}$/.test(p)) p = '0' + p.slice(2);
  return p;
};

export const parseCheckinCode = (input) => {
  const raw = String(input ?? '').trim();
  if (!raw) return null;

  // Mã động: lấy userId để tra cứu hiển thị, giữ nguyên token để backend xác thực chữ ký
  const signed = raw.match(SIGNED_QR_RE);
  if (signed) return { type: 'id', value: Number(signed[1]), token: raw, raw };

  const qrMatch = raw.match(/^FITLIFE\s*[:\-_/]?\s*(\d+)$/i);
  if (qrMatch) return { type: 'id', value: Number(qrMatch[1]), raw };

  const codeMatch = raw.match(/^FL\s*[-_]?\s*(\d+)$/i);
  if (codeMatch) return { type: 'id', value: Number(codeMatch[1]), raw };

  if (/^[^\s@]+@[^\s@]+$/.test(raw)) return { type: 'email', value: raw.toLowerCase(), raw };

  const phone = normalizePhone(raw);
  if (/^\+?\d+$/.test(phone) && (phone.startsWith('0') || raw.startsWith('+')) && phone.length >= 9) {
    return { type: 'phone', value: phone, raw };
  }

  if (/^[1-9]\d{0,7}$/.test(raw)) return { type: 'id', value: Number(raw), raw };

  return { type: 'keyword', value: normalizeText(raw), raw };
};

const toLocalDateKey = (date = new Date()) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseDateOnly = (value) => {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [y, m, d] = value.trim().split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

export const getRemainingDays = (endDate) => {
  const end = parseDateOnly(endDate);
  if (!end) return null;
  const today = parseDateOnly(new Date());
  return Math.round((end.getTime() - today.getTime()) / DAY_MS);
};

export const isEnrollmentValid = (enrollment) => {
  if (!enrollment) return false;
  if (String(enrollment.status || '').toUpperCase() !== 'ACTIVE') return false;
  const remaining = getRemainingDays(enrollment.endDate);
  return remaining === null || remaining >= 0;
};

export const pickCurrentEnrollment = (enrollments = []) => {
  const list = Array.isArray(enrollments) ? enrollments.filter(Boolean) : [];
  if (list.length === 0) return null;
  const validList = list.filter(isEnrollmentValid).sort(
    (a, b) => (parseDateOnly(b.endDate)?.getTime() || 0) - (parseDateOnly(a.endDate)?.getTime() || 0)
  );
  if (validList.length > 0) return validList[0];
  return [...list].sort(
    (a, b) =>
      (parseDateOnly(b.endDate)?.getTime() || 0) - (parseDateOnly(a.endDate)?.getTime() || 0)
  )[0];
};

const mapMemberLookupToResolve = (res, parsed) => {
  if (!res) return { status: 'NOT_FOUND', parsed };
  const rawStatus = String(res.status || 'NO_PACKAGE').toUpperCase();
  const resolvedStatus = res.canCheckIn && rawStatus === 'ACTIVE' ? 'VALID' : rawStatus;

  return {
    status: resolvedStatus,
    member: {
      id: res.id,
      memberCode: res.memberCode || formatMemberCode(res.id),
      fullName: res.fullName,
      email: res.email,
      phone: res.phone,
      phoneVerified: Boolean(res.phoneVerified),
      address: res.address,
      avatarUrl: res.avatarUrl,
      gender: res.gender,
      dateOfBirth: res.dateOfBirth,
      userStatus: res.userStatus,
      lastCheckInAt: res.lastCheckInAt,
      lastCheckInMethod: res.lastCheckInMethod,
    },
    enrollment: res.enrollmentId
      ? {
          enrollmentId: res.enrollmentId,
          packageId: res.packageId,
          packageTitle: res.packageTitle,
          startDate: res.startDate,
          endDate: res.endDate,
          durationMonths: res.durationMonths,
          trainerId: res.trainerId,
          trainerName: res.trainerName,
          benefits: res.benefits,
          scheduleDetails: res.scheduleDetails,
        }
      : null,
    remainingDays: res.remainingDays,
    parsed,
    raw: res,
  };
};

const notifyUpdated = () => {
  try {
    window.dispatchEvent(new CustomEvent(CHECKIN_UPDATED_EVENT));
  } catch (e) {}
};

const byTimeDesc = (a, b) => new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime();

const normalizeCheckinRecord = (r = {}) => ({
  id: r.id,
  userId: r.userId ?? null,
  fullName: r.fullName || 'Member',
  email: r.email || '',
  phone: r.phone || '',
  avatarUrl: r.avatarUrl || null,
  packageTitle: r.packageTitle || '',
  enrollmentId: r.enrollmentId ?? null,
  endDate: r.endDate ?? null,
  method: r.method || 'QR',
  status: r.status || 'VALID',
  staffName: r.staffName || '',
  checkedInAt: r.checkedInAt || null,
});

export const checkinService = {
  parseCheckinCode,
  formatMemberCode,

  /** GET /api/users/me/checkin-token — mã QR động của hội viên đang đăng nhập */
  getMyQrToken: async () => {
    const res = await api.get('/api/users/me/checkin-token', { skipCache: true });
    return res.data;
  },

  /** GET /api/staff/members?keyword=... */
  searchMembers: async (keyword = '') => {
    const res = await api.get('/api/staff/members', {
      params: keyword && String(keyword).trim() ? { keyword: String(keyword).trim() } : {},
      skipCache: true,
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  /** PUT /api/staff/members/{id}/verify-phone — lễ tân xác thực SĐT tại quầy */
  verifyPhone: async (id) => {
    const res = await api.put(`/api/staff/members/${id}/verify-phone`);
    return res.data;
  },

  /** POST /api/staff/members/{id}/reclaim-phone — gắn / thu hồi SĐT về tài khoản chủ thật (đã xác thực) */
  reclaimPhone: async (id, phone) => {
    const res = await api.post(`/api/staff/members/${id}/reclaim-phone`, { phone });
    return res.data;
  },

  /** POST /api/staff/members/{id}/reset-password — cấp lại mật khẩu tạm tại quầy */
  resetMemberPassword: async (id) => {
    const res = await api.post(`/api/staff/members/${id}/reset-password`);
    return res.data;
  },

  /** GET /api/staff/members/{id}/membership */
  getMemberMembership: async (id) => {
    const res = await api.get(`/api/staff/members/${id}/membership`, { skipCache: true });
    return res.data;
  },

  /** Resolve a scanned/typed code against /api/staff/members */
  resolveMember: async (code) => {
    const parsed = parseCheckinCode(code);
    if (!parsed) return { status: 'INVALID', parsed: null };

    if (parsed.type === 'id') {
      try {
        const res = await checkinService.getMemberMembership(parsed.value);
        return mapMemberLookupToResolve(res, parsed);
      } catch (err) {
        if (err?.response?.status === 404) {
          return { status: 'NOT_FOUND', parsed };
        }
        throw err;
      }
    }

    const keyword = parsed.type === 'phone' ? parsed.value : parsed.raw;
    const matches = await checkinService.searchMembers(keyword);
    if (!Array.isArray(matches) || matches.length === 0) {
      return { status: 'NOT_FOUND', parsed };
    }

    let picked = matches[0];
    if (parsed.type === 'email') {
      picked =
        matches.find((m) => String(m.email || '').toLowerCase() === parsed.value) || matches[0];
    } else if (parsed.type === 'phone') {
      picked =
        matches.find((m) => m.phone && normalizePhone(m.phone) === parsed.value) || matches[0];
    }

    return mapMemberLookupToResolve(picked, parsed);
  },

  /** GET /api/checkins?date=YYYY-MM-DD */
  getTodayCheckIns: async () => {
    const date = toLocalDateKey();
    const response = await api.get('/api/checkins', { params: { date }, skipCache: true });
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map(normalizeCheckinRecord).sort(byTimeDesc);
  },

  /** GET /api/checkins?limit=N */
  getRecentCheckIns: async (limit = 10) => {
    const response = await api.get('/api/checkins', { params: { limit }, skipCache: true });
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map(normalizeCheckinRecord).sort(byTimeDesc).slice(0, limit);
  },

  /** POST /api/checkins */
  recordCheckIn: async (resolved, options = {}) => {
    const member = resolved?.member || {};
    const enrollment = resolved?.enrollment || null;
    // Chỉ gửi token khi lễ tân không chọn nhập tay; không có token => backend coi là MANUAL
    const qrToken = options.method !== 'MANUAL' ? resolved?.parsed?.token || null : null;
    const method = qrToken ? options.method || 'QR' : 'MANUAL';
    try {
      const response = await api.post('/api/checkins', {
        userId: member.id,
        enrollmentId: enrollment?.enrollmentId ?? null,
        method,
        qrToken,
      });
      notifyUpdated();
      return {
        duplicate: false,
        record: normalizeCheckinRecord(response.data),
      };
    } catch (error) {
      // SĐT chưa được lễ tân xác thực -> trả về để trang hiện nút "Xác thực & check-in"
      if (error?.response?.status === 409 && error?.response?.data?.code === 'PHONE_NOT_VERIFIED') {
        return {
          phoneNotVerified: true,
          message: getApiErrorMessage(error, 'This member’s phone number isn’t verified.'),
        };
      }
      if (error?.response?.status === 409) {
        return {
          duplicate: true,
          message: getApiErrorMessage(
            error,
            `Clients ${member.fullName || ''} scanned their card within the last 2 hours.`
          ),
          record: {
            fullName: member.fullName,
            checkedInAt: member.lastCheckInAt || null,
          },
        };
      }
      throw error;
    }
  },
};

export const resolveMember = (code) => checkinService.resolveMember(code);

export default checkinService;
