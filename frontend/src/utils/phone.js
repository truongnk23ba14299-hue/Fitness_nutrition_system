// Chuẩn hóa & kiểm tra SĐT di động Việt Nam — khớp với backend service/PhoneNumbers.java

const VN_MOBILE = /^0(3[2-9]|5[25689]|7[06-9]|8[1-9]|9\d)\d{7}$/;

/** +84 912 345 678 / 84912345678 / 0912.345.678 -> 0912345678 */
export const normalizePhone = (raw) => {
  if (!raw) return '';
  let digits = String(raw).replace(/[^\d+]/g, '');
  if (digits.startsWith('+84')) digits = `0${digits.slice(3)}`;
  else if (digits.startsWith('84') && digits.length === 11) digits = `0${digits.slice(2)}`;
  return digits.replace(/\+/g, '');
};

export const isValidVnMobile = (raw) => VN_MOBILE.test(normalizePhone(raw));

/** Chuỗi đăng nhập trông giống SĐT (không có @) */
export const looksLikePhone = (raw) => !!raw && !String(raw).includes('@') && /^\+?[\d\s.()-]{9,16}$/.test(String(raw).trim());

/** 0912345678 -> 0912 345 678 (hiển thị) */
export const formatPhone = (phone) => {
  const p = normalizePhone(phone);
  return p.length === 10 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : phone || '';
};
