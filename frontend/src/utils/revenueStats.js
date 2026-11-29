// Tổng hợp doanh thu chuẩn đối soát SePay từ dữ liệu thật:
// - Hợp đồng gói tập: CHỈ tính ACTIVE & EXPIRED (loại PENDING_PAYMENT và CANCELLED)
// - Đơn thực phẩm: loại CANCELLED; nếu paymentMethod = VIETQR thì CHỈ tính khi paymentStatus = PAID

export const getYearMonth = (input) => {
  if (!input) return null;
  if (typeof input === 'string') {
    const m = input.trim().match(/^(\d{4})-(\d{2})/);
    if (m) return { year: Number(m[1]), month: Number(m[2]) };
    const my = input.trim().match(/^(\d{2})\/(\d{4})$/); // MM/yyyy từ Backend AdminReportService
    if (my) return { year: Number(my[2]), month: Number(my[1]) };
    const vn = input.trim().match(/^(\d{2})-(\d{2})-(\d{4})/); // DD-MM-YYYY
    if (vn) return { year: Number(vn[3]), month: Number(vn[2]) };
  }
  if (Array.isArray(input) && input.length >= 2) {
    return { year: Number(input[0]), month: Number(input[1]) };
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
};

export const extractEnrollments = (enrData) => {
  if (Array.isArray(enrData)) return enrData;
  if (enrData && Array.isArray(enrData.enrollments)) return enrData.enrollments;
  if (enrData && Array.isArray(enrData.content)) return enrData.content;
  return [];
};

export const extractOrders = (ordData) => {
  if (Array.isArray(ordData)) return ordData;
  if (ordData && Array.isArray(ordData.content)) return ordData.content;
  if (ordData && Array.isArray(ordData.orders)) return ordData.orders;
  return [];
};

export const buildRevenueEntries = (enrollments = [], orders = []) => {
  const entries = [];
  enrollments.forEach((e) => {
    const st = String(e?.status || '').toUpperCase();
    if (!['ACTIVE', 'EXPIRED'].includes(st)) return;
    const ym = getYearMonth(e.createdAt || e.startDate || e.enrolledAt);
    const amount = Number(e.totalPrice ?? e.price ?? e.amount ?? 0) || 0;
    entries.push({
      type: 'package',
      amount,
      year: ym?.year ?? null,
      month: ym?.month ?? null,
      userKey: e.userId ?? e.userEmail ?? e.userFullName ?? null,
    });
  });

  orders.forEach((o) => {
    if (!o || String(o.status).toUpperCase() === 'CANCELLED') return;
    const method = String(o.paymentMethod || '').toUpperCase();
    const payStatus = String(o.paymentStatus || '').toUpperCase();
    if (method === 'VIETQR' && payStatus !== 'PAID') return;

    const ym = getYearMonth(o.createdAt || o.orderDate || o.updatedAt);
    const amount = Number(o.totalAmount ?? o.totalPrice ?? o.total ?? 0) || 0;
    entries.push({
      type: 'product',
      amount,
      year: ym?.year ?? null,
      month: ym?.month ?? null,
      userKey: o.userId ?? o.customerName ?? null,
    });
  });

  return entries;
};

export const lastNMonths = (n = 6, refDate = new Date()) => {
  const list = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
    list.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
  }
  return list;
};

export const monthsOfYear = (year) =>
  Array.from({ length: 12 }, (_, i) => ({ year: Number(year), month: i + 1 }));

export const groupRevenueByMonth = (entries, months) =>
  months.map(({ year, month }) => {
    const inMonth = entries.filter((e) => e.year === year && e.month === month);
    const packages = inMonth.filter((e) => e.type === 'package').reduce((s, e) => s + e.amount, 0);
    const products = inMonth.filter((e) => e.type === 'product').reduce((s, e) => s + e.amount, 0);
    return {
      key: `${year}-${String(month).padStart(2, '0')}`,
      year,
      month,
      label: `T${month}`,
      fullLabel: `months ${month}/${year}`,
      packages,
      products,
      total: packages + products,
      count: inMonth.length,
    };
  });

/** Map Backend RevenueReportResponse.dataPoints (period = "MM/yyyy") lên lưới months chuẩn */
export const mapBackendRevenueToMonths = (dataPoints = [], months = []) => {
  const mapByKey = new Map();
  (Array.isArray(dataPoints) ? dataPoints : []).forEach((pt) => {
    const ym = getYearMonth(pt.period);
    if (!ym) return;
    const key = `${ym.year}-${String(ym.month).padStart(2, '0')}`;
    const prev = mapByKey.get(key) || { packages: 0, products: 0, total: 0 };
    const packages = prev.packages + (Number(pt.packageAmount) || 0);
    const products = prev.products + (Number(pt.productAmount) || 0);
    mapByKey.set(key, {
      packages,
      products,
      total: Number(pt.totalAmount ?? packages + products),
    });
  });

  return months.map(({ year, month }) => {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const found = mapByKey.get(key) || { packages: 0, products: 0, total: 0 };
    return {
      key,
      year,
      month,
      label: `T${month}`,
      fullLabel: `months ${month}/${year}`,
      ...found,
    };
  });
};

export const sumRevenue = (entries) => {
  const packages = entries.filter((e) => e.type === 'package').reduce((s, e) => s + e.amount, 0);
  const products = entries.filter((e) => e.type === 'product').reduce((s, e) => s + e.amount, 0);
  return { packages, products, total: packages + products };
};

export const percentChange = (current, previous) => {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
};
