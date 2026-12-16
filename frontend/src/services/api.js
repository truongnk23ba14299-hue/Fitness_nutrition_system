import axios from 'axios';
import { optimizePayloadImages } from '../utils/imageUtils';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const AUTH_EXPIRED_EVENT = 'fitlife:auth-expired';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Bộ nhớ đệm ngắn hạn cho GET + gộp các request trùng nhau đang bay
const GET_CACHE_TTL_MS = 10000;
const responseCache = new Map();
const inflightGets = new Map();

export const clearApiCache = () => {
  responseCache.clear();
  inflightGets.clear();
};

export const getApiErrorMessage = (error, fallback = 'Something went wrong. Try again.') => {
  const data = error?.response?.data;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (data?.message) return data.message;
  if (data?.error && typeof data.error === 'string' && data.error !== 'Bad Request') return data.error;
  if (data?.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors)[0];
    if (first) return String(first);
  }
  if (!error?.response && (error?.code === 'ERR_NETWORK' || error?.code === 'ECONNABORTED')) {
    return 'Can’t reach the backend server (port 8080). Check that the Spring Boot server is running.';
  }
  return error?.message || fallback;
};

/**
 * Lỗi mạng thật sự: không nhận được response (mất mạng, server không chạy, timeout).
 * Lỗi 4xx/5xx có response nên KHÔNG tính là lỗi mạng.
 */
export const isNetworkError = (error) => Boolean(error) && !error.response && !axios.isCancel(error);

const buildCacheKey = (config) => {
  const token = sessionStorage.getItem('token') || localStorage.getItem('token') || 'anon';
  const params = config.params ? JSON.stringify(config.params) : '';
  return `${token}::${config.url}::${params}`;
};

// Request Interceptor: Đính kèm Token JWT
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const method = (config.method || 'get').toLowerCase();
    if (method !== 'get') {
      responseCache.clear();
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Tối ưu URL ảnh & bắt lỗi 401
api.interceptors.response.use(
  (response) => {
    if (response && response.data) {
      response.data = optimizePayloadImages(response.data);
    }
    return response;
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      const requestUrl = error.config?.url || '';
      const isPublicOrSilentCheck =
        window.location.pathname.startsWith('/login') ||
        window.location.pathname.startsWith('/register') ||
        requestUrl.includes('/api/packages/') ||
        requestUrl.includes('/api/equipments/');

      if (!isPublicOrSilentCheck && sessionStorage.getItem('token')) {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
      }
    }
    return Promise.reject(error);
  }
);

// Bọc api.get với bộ đệm RAM ngắn hạn + gộp request đồng thời
const rawGet = api.get.bind(api);
api.get = (url, config = {}) => {
  if (config.skipCache) {
    return rawGet(url, config);
  }

  const key = buildCacheKey({ ...config, url });
  const now = Date.now();
  const cached = responseCache.get(key);
  if (cached && now - cached.timestamp < GET_CACHE_TTL_MS) {
    return Promise.resolve(cached.response);
  }

  if (inflightGets.has(key)) {
    return inflightGets.get(key);
  }

  const reqPromise = rawGet(url, config)
    .then((res) => {
      responseCache.set(key, { response: res, timestamp: Date.now() });
      inflightGets.delete(key);
      return res;
    })
    .catch((err) => {
      inflightGets.delete(key);
      throw err;
    });

  inflightGets.set(key, reqPromise);
  return reqPromise;
};

export default api;
