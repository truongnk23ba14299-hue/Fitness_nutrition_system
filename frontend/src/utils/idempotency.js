import { useCallback, useRef } from 'react';

/** Sinh UUID v4; fallback khi trình duyệt không có crypto.randomUUID (VD: truy cập qua http IP LAN) */
export const generateIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

/**
 * Giữ 1 Idempotency-Key cho mỗi lượt thanh toán.
 * - Bấm lại (do mạng lag / timeout) với CÙNG nội dung -> dùng lại key cũ -> server trả lại đúng đơn & mã QR cũ.
 * - Khách đổi nội dung (giỏ hàng, gói, voucher...) -> sinh key mới để không nhận nhầm đơn cũ.
 * - Gọi reset() sau khi tạo đơn thành công để lần mua sau là một lượt mới.
 */
export const useIdempotencyKey = () => {
  const ref = useRef({ signature: null, key: null });

  const keyFor = useCallback((payload) => {
    const signature = JSON.stringify(payload);
    if (ref.current.signature !== signature || !ref.current.key) {
      ref.current = { signature, key: generateIdempotencyKey() };
    }
    return ref.current.key;
  }, []);

  const reset = useCallback(() => {
    ref.current = { signature: null, key: null };
  }, []);

  return { keyFor, reset };
};
