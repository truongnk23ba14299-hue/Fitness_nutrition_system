// Định dạng số liệu biểu đồ theo chuẩn tiếng Việt (dấu phẩy thập phân, dấu chấm hàng nghìn)

export const formatNumberVi = (value, maxFractionDigits = 1) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-GB', { maximumFractionDigits: maxFractionDigits }).format(n);
};

/** VNĐ rút gọn: 4700000 → "4,7 tr", 1250000000 → "1,25 tỷ", 150000 → "150 N" */
export const formatCompactVND = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${formatNumberVi(n / 1e9, 2)}B`;
  if (abs >= 1e6) return `${formatNumberVi(n / 1e6, 1)}M`;
  if (abs >= 1e3) return `${formatNumberVi(n / 1e3, 0)}K`;
  return formatNumberVi(n, 0);
};

/** VNĐ đầy đủ: 4700000 → "4.700.000 ₫" */
export const formatVND = (value) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(Number(value) || 0);

/** Tính thang trục "đẹp" (bước 1/2/2,5/5 × 10^n) */
export const niceScale = (min, max, tickCount = 5) => {
  let lo = Number(min);
  let hi = Number(max);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: 0, max: 1, ticks: [0, 1] };
  if (lo === hi) {
    const pad = Math.abs(lo) * 0.1 || 1;
    lo -= pad;
    hi += pad;
  }
  const rawStep = (hi - lo) / Math.max(1, tickCount - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = niceMin; v <= niceMax + step / 2; v += step) {
    ticks.push(Number(v.toFixed(10)));
  }
  return { min: niceMin, max: niceMax, ticks };
};
