/**
 * Tối ưu URL ảnh (đặc biệt là ảnh Unsplash gốc từ database không có tham số kích thước,
 * vốn nặng 4–8 MB / tấm 5K gây nghẽn mạng và đơ luồng giải mã ảnh khi cuộn / chuyển tab).
 */
export const API_ORIGIN = import.meta.env.VITE_API_BASE_URL;

export const optimizeImageUrl = (url, width = 640, quality = 75) => {
  if (!url || typeof url !== 'string') return url;
  if (url.startsWith('/uploads/')) {
    return `${API_ORIGIN}${url}`;
  }
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }

  if (url.includes('images.unsplash.com/')) {
    try {
      const parsed = new URL(url);
      const existingW = Number(parsed.searchParams.get('w'));
      if (!existingW || existingW > width) {
        parsed.searchParams.set('w', String(width));
      }
      if (!parsed.searchParams.has('auto')) {
        parsed.searchParams.set('auto', 'format');
      }
      if (!parsed.searchParams.has('fit')) {
        parsed.searchParams.set('fit', 'crop');
      }
      parsed.searchParams.set('q', String(quality));
      return parsed.toString();
    } catch {
      return url;
    }
  }

  return url;
};

/**
 * Đệ quy tối ưu các trường imageUrl / avatarUrl trong dữ liệu trả về từ API.
 */
export const optimizePayloadImages = (input) => {
  if (!input || typeof input !== 'object') return input;

  if (Array.isArray(input)) {
    for (let i = 0; i < input.length; i += 1) {
      input[i] = optimizePayloadImages(input[i]);
    }
    return input;
  }

  const out = { ...input };
  for (const key of Object.keys(out)) {
    const val = out[key];
    if (typeof val === 'string') {
      if (key === 'avatarUrl' || key === 'reviewerAvatar') {
        out[key] = optimizeImageUrl(val, 200, 75);
      } else if (key === 'imageUrl') {
        out[key] = optimizeImageUrl(val, 640, 75);
      }
    } else if (val && typeof val === 'object') {
      out[key] = optimizePayloadImages(val);
    }
  }
  return out;
};
