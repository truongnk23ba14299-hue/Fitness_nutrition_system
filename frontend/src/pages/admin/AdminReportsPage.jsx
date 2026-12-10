import React, { useEffect, useMemo, useState } from 'react';
import { BarChart2, PieChart, Download, Sparkles, Calendar, Repeat } from 'lucide-react';
import Card from '../../components/common/Card';
import Spinner from '../../components/common/Spinner';
import BarChart from '../../components/charts/BarChart';
import { formatNumberVi, formatCompactVND, formatVND } from '../../components/charts/chartFormat';
import { adminService } from '../../services/adminService';
import { packageService } from '../../services/packageService';
import { orderService } from '../../services/orderService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  extractEnrollments,
  extractOrders,
  buildRevenueEntries,
  groupRevenueByMonth,
  mapBackendRevenueToMonths,
  lastNMonths,
  monthsOfYear,
  sumRevenue,
  percentChange,
} from '../../utils/revenueStats';

const monthIndex = ({ year, month }) => year * 12 + (month - 1);
const fromIndex = (idx) => ({ year: Math.floor(idx / 12), month: (idx % 12) + 1 });
const rangeMonths = (startIdx, endIdx) => {
  const list = [];
  for (let i = startIdx; i <= endIdx; i += 1) list.push(fromIndex(i));
  return list;
};

const toIsoDate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatPercent = (v) => `${formatNumberVi(v, 1)}%`;

export const AdminReportsPage = () => {
  const { showToast } = useToast();
  const now = new Date();
  const currentYear = now.getFullYear();
  const [period, setPeriod] = useState(String(currentYear));
  const [enrollments, setEnrollments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [backendReport, setBackendReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      packageService.getAdminEnrollments(),
      orderService.getAdminOrders(),
    ])
      .then(([enrRes, ordRes]) => {
        if (!active) return;
        if (enrRes.status === 'fulfilled') setEnrollments(extractEnrollments(enrRes.value));
        if (ordRes.status === 'fulfilled') setOrders(extractOrders(ordRes.value));
        if (enrRes.status === 'rejected' && ordRes.status === 'rejected') {
          showToast(getApiErrorMessage(enrRes.reason, 'Couldn’t load the revenue report.'), 'error');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  const entries = useMemo(() => buildRevenueEntries(enrollments, orders), [enrollments, orders]);
  const datedEntries = useMemo(() => entries.filter((e) => e.year && e.month), [entries]);

  const years = useMemo(() => {
    const set = new Set([currentYear, ...datedEntries.map((e) => e.year)]);
    return [...set].sort((a, b) => b - a);
  }, [datedEntries, currentYear]);

  const periodOptions = [
    { value: '6m', label: 'Last 6 months' },
    { value: '12m', label: 'Last 12 months' },
    ...years.map((y) => ({ value: String(y), label: `Year ${y}` })),
    { value: 'all', label: 'All time' },
  ];

  const { months, prevMonths, periodLabel, prevLabel, fromIso, toIso } = useMemo(() => {
    const nowIdx = monthIndex({ year: currentYear, month: now.getMonth() + 1 });
    if (period === '6m' || period === '12m') {
      const n = period === '6m' ? 6 : 12;
      const ms = lastNMonths(n, now);
      return {
        months: ms,
        prevMonths: rangeMonths(nowIdx - 2 * n + 1, nowIdx - n),
        periodLabel: `${n} recent months`,
        prevLabel: `${n} previous months`,
        fromIso: toIsoDate(new Date(ms[0].year, ms[0].month - 1, 1)),
        toIso: toIsoDate(now),
      };
    }
    if (period === 'all') {
      const minIdx = datedEntries.length ? Math.min(...datedEntries.map(monthIndex)) : nowIdx - 5;
      const maxIdx = Math.max(nowIdx, ...datedEntries.map(monthIndex));
      const start = Math.max(minIdx, maxIdx - 35);
      return {
        months: rangeMonths(start, maxIdx),
        prevMonths: null,
        periodLabel: 'all time',
        prevLabel: null,
        fromIso: null,
        toIso: null,
      };
    }
    const y = Number(period);
    return {
      months: monthsOfYear(y),
      prevMonths: monthsOfYear(y - 1),
      periodLabel: `year ${y}`,
      prevLabel: `year ${y - 1}`,
      fromIso: `${y}-01-01`,
      toIso: `${y}-12-31`,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, datedEntries, currentYear]);

  // Fetch filtered backend aggregate when period changes
  useEffect(() => {
    let active = true;
    adminService
      .getRevenueReport({
        ...(fromIso ? { from: fromIso } : {}),
        ...(toIso ? { to: toIso } : {}),
        groupBy: 'MONTH',
      })
      .then((res) => {
        if (active) setBackendReport(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fromIso, toIso]);

  const inMonths = (list, ms) => {
    if (!ms) return list;
    const keys = new Set(ms.map(monthIndex));
    return list.filter((e) => e.year && keys.has(monthIndex(e)));
  };

  const periodEntries = period === 'all' ? entries : inMonths(datedEntries, months);
  const clientTotals = sumRevenue(periodEntries);
  const totals =
    backendReport && backendReport.totalRevenue !== undefined
      ? {
          packages: Number(backendReport.packageRevenue ?? clientTotals.packages),
          products: Number(backendReport.productRevenue ?? clientTotals.products),
          total: Number(backendReport.totalRevenue ?? clientTotals.total),
        }
      : clientTotals;

  const prevTotals = prevMonths ? sumRevenue(inMonths(datedEntries, prevMonths)) : null;
  const change = prevTotals ? percentChange(totals.total, prevTotals.total) : null;

  const packageShare = totals.total ? (totals.packages / totals.total) * 100 : 0;
  const productShare = totals.total ? (totals.products / totals.total) * 100 : 0;
  const packageCount = backendReport?.totalEnrollments ?? periodEntries.filter((e) => e.type === 'package').length;
  const productCount = backendReport?.totalOrders ?? periodEntries.filter((e) => e.type === 'product').length;

  const renewal = useMemo(() => {
    const counts = new Map();
    entries
      .filter((e) => e.type === 'package' && e.userKey)
      .forEach((e) => counts.set(e.userKey, (counts.get(e.userKey) || 0) + 1));
    const members = counts.size;
    const renewed = [...counts.values()].filter((c) => c >= 2).length;
    return { members, renewed, rate: members ? (renewed / members) * 100 : null };
  }, [entries]);

  const monthly = useMemo(() => {
    const useBackend = Array.isArray(backendReport?.dataPoints) && backendReport.dataPoints.length > 0;
    const list = useBackend
      ? mapBackendRevenueToMonths(backendReport.dataPoints, months)
      : groupRevenueByMonth(datedEntries, months);
    const spansYears = new Set(months.map((m) => m.year)).size > 1;
    return list.map((m) => ({
      ...m,
      label: spansYears ? `T${m.month}/${String(m.year).slice(2)}` : `Thg ${m.month}`,
    }));
  }, [backendReport, datedEntries, months]);

  const currentMonthIdx = monthly.findIndex((m) => m.year === currentYear && m.month === now.getMonth() + 1);
  const activeMonths = monthly.filter((m) => m.total > 0);
  const bestMonth = activeMonths.reduce((best, m) => (!best || m.total > best.total ? m : best), null);
  const avgPerMonth = monthly.length ? monthly.reduce((s, m) => s + m.total, 0) / monthly.length : 0;

  const handleExport = () => {
    const rows = [
      ['months', 'Package revenue (VND)', 'Supplement revenue (VND)', 'Total (VND)'],
      ...monthly.map((m) => [m.fullLabel, m.packages, m.products, m.total]),
      [],
      ['Period total', totals.packages, totals.products, totals.total],
      ['Share (%)', packageShare.toFixed(1), productShare.toFixed(1), '100'],
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-doanh-thu-${period}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-3.5">
      {/* Compact Single-Row Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight leading-tight text-zinc-900">
            Analytics <span className="text-brand-700">Revenue &amp; growth</span>
          </h2>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-600 text-[11px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-brand-600" />
            <span>Club performance</span>
          </span>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-900">
            <Calendar className="w-3.5 h-3.5 text-zinc-600" />
            <span className="sr-only">Report period</span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="bg-transparent outline-none cursor-pointer text-zinc-900 font-bold"
            >
              {periodOptions.map((o) => (
                <option key={o.value} value={o.value} className="text-zinc-900">
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 font-bold text-xs border border-zinc-200 transition-colors active:scale-[0.98] cursor-pointer shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-zinc-600 stroke-[2.2]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 border-zinc-200/80 bg-green-50/40">
          <span className="text-[11px] font-bold text-brand-700 uppercase tracking-wider block">Package revenue</span>
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-900 mt-0.5">{totals.total ? formatPercent(packageShare) : '—'}</div>
          <span className="text-[11px] text-brand-700 mt-0.5 block truncate">
            {formatCompactVND(totals.packages)} ₫ • {packageCount} contracts
          </span>
        </Card>

        <Card className="p-3.5 border-zinc-200/80 bg-zinc-50/40">
          <span className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider block">Supplements &amp; whey</span>
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-800 mt-0.5">{totals.total ? formatPercent(productShare) : '—'}</div>
          <span className="text-[11px] text-zinc-700 mt-0.5 block truncate">
            {formatCompactVND(totals.products)} ₫ • {productCount} orders
          </span>
        </Card>

        <Card className="p-3.5 border-zinc-200/80 bg-blue-50/40">
          <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">Period revenue</span>
          <div className="text-xl sm:text-2xl font-extrabold text-blue-800 mt-0.5 truncate" title={formatVND(totals.total)}>
            {formatVND(totals.total)}
          </div>
          <span className={`text-[11px] mt-0.5 block truncate ${change !== null && change < 0 ? 'text-rose-700' : 'text-blue-700'}`}>
            {prevLabel
              ? change === null
                ? `No ${prevLabel} baseline`
                : `${change >= 0 ? '+' : ''}${formatNumberVi(change, 1)}% vs ${prevLabel}`
              : `${periodEntries.length} transactions`}
          </span>
        </Card>

        <Card className="p-3.5 border-zinc-200/80 bg-amber-50/40">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1">
            <Repeat className="w-3 h-3" /> Renewal rate
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-amber-800 mt-0.5">
            {renewal.rate === null ? '—' : formatPercent(renewal.rate)}
          </div>
          <span className="text-[11px] text-amber-700 mt-0.5 block truncate">
            {renewal.renewed}/{renewal.members} members renewed
          </span>
        </Card>
      </div>

      {/* Side-by-Side Analytics: Revenue Mix (4/12) & Monthly Chart (8/12) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <Card className="lg:col-span-4 p-4 border-zinc-200/80 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2 border-b border-zinc-100 pb-2">
              <PieChart className="w-4 h-4 text-zinc-600" /> Revenue mix ({periodLabel})
            </h3>
            {totals.total > 0 ? (
              <>
                <div
                  className="h-3.5 w-full rounded-full overflow-hidden bg-zinc-100 flex"
                  role="img"
                  aria-label={`Packages ${formatPercent(packageShare)}, supplements ${formatPercent(productShare)}`}
                >
                  <div className="h-full bg-brand-500 transition-all" style={{ width: `${packageShare}%` }} />
                  <div className="h-full bg-ink transition-all" style={{ width: `${productShare}%` }} />
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                    <span className="inline-flex items-center gap-2 font-semibold text-zinc-700 shrink-0">
                      <span className="w-2.5 h-2.5 rounded bg-brand-500" /> Gym packages
                    </span>
                    <span className="font-extrabold text-zinc-900 text-right truncate">
                      {formatVND(totals.packages)}{' '}
                      <span className="text-zinc-500 font-semibold">({formatPercent(packageShare)})</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                    <span className="inline-flex items-center gap-2 font-semibold text-zinc-700 shrink-0">
                      <span className="w-2.5 h-2.5 rounded bg-ink" /> Supplements
                    </span>
                    <span className="font-extrabold text-zinc-900 text-right truncate">
                      {formatVND(totals.products)}{' '}
                      <span className="text-zinc-500 font-semibold">({formatPercent(productShare)})</span>
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-zinc-500 text-center py-6">No revenue in {periodLabel}.</p>
            )}
          </div>

          <div className="pt-2.5 border-t border-zinc-100 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-zinc-50 px-2.5 py-2 border border-zinc-100">
              <span className="text-zinc-500 block">Transactions</span>
              <span className="font-bold text-zinc-900">{packageCount + productCount}</span>
            </div>
            <div className="rounded-lg bg-zinc-50 px-2.5 py-2 border border-zinc-100">
              <span className="text-zinc-500 block">Months tracked</span>
              <span className="font-bold text-zinc-900">{monthly.length}</span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-8 p-4 border-zinc-200/80 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-2">
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-brand-600" /> Monthly revenue –{' '}
              {periodLabel.charAt(0).toUpperCase() + periodLabel.slice(1)}
            </h3>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 rounded-md bg-zinc-50 border border-zinc-200 text-zinc-600">
                Avg/mo: {formatCompactVND(avgPerMonth)} ₫
              </span>
              {bestMonth && (
                <span className="px-2 py-0.5 rounded-md bg-green-50 border border-green-200 text-green-700">
                  Peak: {bestMonth.fullLabel} ({formatCompactVND(bestMonth.total)} ₫)
                </span>
              )}
            </div>
          </div>

          <BarChart
            data={monthly}
            xKey="label"
            stacked
            height={235}
            highlightIndex={currentMonthIdx >= 0 ? currentMonthIdx : null}
            tooltipLabel={(item) => item.fullLabel}
            showValues={monthly.length <= 12}
            emptyText={`No revenue in ${periodLabel}.`}
            series={[
              { key: 'packages', label: 'Packages', color: '#F97316' },
              { key: 'products', label: 'Supplements', color: '#111418' },
            ]}
          />
        </Card>
      </div>
    </div>
  );
};

export default AdminReportsPage;
