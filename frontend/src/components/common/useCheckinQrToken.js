import { useCallback, useEffect, useRef, useState } from 'react';
import { checkinService } from '../../services/checkinService';

const RETRY_MS = 10_000;

/**
 * Lấy mã QR check-in động và tự làm mới trước khi hết hạn.
 * Đếm ngược theo đồng hồ máy khách (không so với expiresAt của server) nên không bị lệch giờ.
 */
export const useCheckinQrToken = (enabled = true) => {
  const [token, setToken] = useState(null);
  const [error, setError] = useState(null);
  const [nextRefreshAt, setNextRefreshAt] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const timerRef = useRef(null);
  const activeRef = useRef(false);

  const fetchToken = useCallback(async () => {
    clearTimeout(timerRef.current);
    let delay = RETRY_MS;
    try {
      const data = await checkinService.getMyQrToken();
      if (!activeRef.current) return;
      setToken(data.token);
      setError(null);
      delay = Math.max(5, Number(data.refreshAfterSeconds) || 30) * 1000;
    } catch (e) {
      if (!activeRef.current) return;
      setError(e);
    }
    setNextRefreshAt(Date.now() + delay);
    timerRef.current = setTimeout(fetchToken, delay);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    activeRef.current = true;
    fetchToken();

    // Quay lại tab/app sau khi khóa màn hình -> lấy mã mới ngay
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchToken();
    };
    document.addEventListener('visibilitychange', onVisible);
    const tick = setInterval(() => setNow(Date.now()), 1000);

    return () => {
      activeRef.current = false;
      clearTimeout(timerRef.current);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, fetchToken]);

  const secondsLeft = nextRefreshAt ? Math.max(0, Math.ceil((nextRefreshAt - now) / 1000)) : null;
  return { token, error, secondsLeft, refresh: fetchToken };
};

export default useCheckinQrToken;
