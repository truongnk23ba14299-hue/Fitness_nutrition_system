import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  Users,
  Package,
  ShoppingBag,
  TrendingUp,
  ArrowUpRight,
  Clock,
  Layers,
  ChevronRight,
  Settings,
  Sparkles,
  Scale,
  AlertCircle,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { packageService } from '../../services/packageService';
import { orderService } from '../../services/orderService';
import { userService } from '../../services/userService';
import { paymentService } from '../../services/paymentService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import { formatDate } from '../../utils/dateUtils';
import BarChart from '../../components/charts/BarChart';
import { formatNumberVi, formatCompactVND } from '../../components/charts/chartFormat';
import {
  extractEnrollments,
  extractOrders,
  buildRevenueEntries,
  groupRevenueByMonth,
  mapBackendRevenueToMonths,
  lastNMonths,
  sumRevenue,
  percentChange,
} from '../../utils/revenueStats';

const toIsoDate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const AdminDashboard = () => {
  const { showToast } = useToast();
  const [summary, setSummary] = useState(null);
  const [revenueReport, setRevenueReport] = useState(null);
  const [report, setReport] = useState(null);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [reconciliationCount, setReconciliationCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const now = new Date();
    const sixMonthsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    Promise.allSettled([
      adminService.getDashboardSummary(),
      adminService.getRevenueReport({
        from: toIsoDate(sixMonthsStart),
        to: toIsoDate(now),
        groupBy: 'MONTH',
      }),
      packageService.getAdminEnrollments(),
      orderService.getAdminOrders(),
      userService.getAllUsersForAdmin(),
      paymentService.getBankTransactionsSummary(),
    ])
      .then(([sumRes, revRes, enrRes, ordRes, usrRes, bankRes]) => {
        if (!active) return;
        if (sumRes.status === 'fulfilled') setSummary(sumRes.value);
        if (revRes.status === 'fulfilled') setRevenueReport(revRes.value);
        if (enrRes.status === 'fulfilled') setReport(enrRes.value);
        if (ordRes.status === 'fulfilled') setOrders(ordRes.value);
        if (usrRes.status === 'fulfilled') setUsers(usrRes.value);
        if (bankRes.status === 'fulfilled') {
          setReconciliationCount(Number(bankRes.value?.needsAction) || 0);
        }

        const criticalErr = [sumRes, enrRes, ordRes].find((r) => r.status === 'rejected');
        if (criticalErr) {
          showToast(getApiErrorMessage(criticalErr.reason, 'Some dashboard data couldn’t be loaded.'), 'error');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading) return <Spinner size="lg" className="my-12" />;

  const enrollments = extractEnrollments(report);
  const orderList = extractOrders(orders);
  const pendingOrders = orderList.filter(
    (o) => String(o?.status || '').toUpperCase() === 'PENDING'
  );

  const revenueEntries = buildRevenueEntries(enrollments, orderList);
  const computedTotalRevenue = sumRevenue(revenueEntries).total;
  const totalRevenue =
    summary?.totalRevenue !== undefined && summary?.totalRevenue !== null
      ? Number(summary.totalRevenue)
      : computedTotalRevenue;
  const todayRevenue = Number(summary?.todayRevenue ?? 0);

  const last6 = lastNMonths(6);
  const hasBackendSeries = Array.isArray(revenueReport?.dataPoints) && revenueReport.dataPoints.length > 0;
  const monthly = hasBackendSeries
    ? mapBackendRevenueToMonths(revenueReport.dataPoints, last6)
    : groupRevenueByMonth(revenueEntries, last6);

  const thisMonth = monthly[monthly.length - 1];
  const prevMonth = monthly[monthly.length - 2];
  const growth = percentChange(thisMonth.total, prevMonth.total);
  const growthText =
    growth === null
      ? thisMonth.total > 0
        ? 'No revenue last month'
        : 'No revenue yet'
      : `${growth >= 0 ? '+' : ''}${formatNumberVi(growth, 1)}% vs last month`;
  const sixMonthTotal = monthly.reduce((s, m) => s + m.total, 0);

  const activeCount =
    summary?.activeMembers ??
    report?.activeCount ??
    enrollments.filter((e) => e.status === 'ACTIVE').length;
  const totalEnrollments = report?.totalEnrollments ?? enrollments.length;
  const todayCheckIns = summary?.todayCheckIns ?? 0;

  const clientCount = users.length
    ? users.filter((u) => u.role === 'ROLE_CLIENT').length
    : summary?.totalMembers ?? 0;
  const trainerCount = summary?.totalTrainers ?? users.filter((u) => u.role === 'ROLE_TRAINER').length;
  const totalUsersCount = users.length || summary?.totalMembers || 0;
  const totalOrdersCount = summary?.totalOrders ?? orderList.length;

  const hasAlerts = reconciliationCount > 0 || pendingOrders.length > 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Executive Admin Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200 text-xs font-bold uppercase tracking-wider">
              Admin control center
            </span>
            <span className="text-brand-700 text-xs font-semibold flex items-center gap-1.5 bg-brand-50 px-2.5 py-1 rounded-full border border-brand-200">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              {todayCheckIns} check-ins today
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-zinc-900 tracking-tight leading-tight">
            Overview <span className="text-brand-700">Revenue &amp; operations</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
            Live club summary across memberships, supplement orders, daily check-ins and SePay bank reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
          <Link to="/admin/reports" className="flex-1 sm:flex-none">
            <Button variant="secondary" size="md" className="w-full sm:w-auto">
              <TrendingUp className="w-4 h-4 text-brand-600" />
              <span>Detailed reports</span>
            </Button>
          </Link>
          <Link to="/admin/users" className="flex-1 sm:flex-none">
            <Button variant="primary" size="md" className="w-full sm:w-auto">
              <Users className="w-4 h-4" />
              <span>Manage accounts</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* 2. Action Queue Banner (chỉ hiện khi có việc cần xử lý) */}
      {hasAlerts && (
        <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Needs attention today:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {reconciliationCount > 0 && (
              <Link
                to="/admin/reconciliation"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition-colors"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>{reconciliationCount} irregular transfers</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
            {pendingOrders.length > 0 && (
              <Link
                to="/admin/orders"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-bold transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{pendingOrders.length} pending orders</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 3. Top 4 Clickable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenue */}
        <Link
          to="/admin/reports"
          className="group p-4 sm:p-5 rounded-2xl bg-white border border-brand-200/90 shadow-2xs hover:shadow-card hover:border-brand-400 transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">
                Total revenue
              </span>
              <div className="w-7 h-7 rounded-lg bg-brand-500 text-ink flex items-center justify-center shadow-xs shrink-0">
                <DollarSign className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight truncate">
              {formatPrice(totalRevenue)}
            </div>
          </div>
          <div className="text-xs text-brand-700 font-semibold mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 truncate" title={growthText}>
              <ArrowUpRight
                className={`w-3.5 h-3.5 shrink-0 ${growth !== null && growth < 0 ? 'rotate-90 text-rose-600' : ''}`}
              />
              <span className={`truncate ${growth !== null && growth < 0 ? 'text-rose-700' : ''}`}>
                {growthText}
              </span>
            </span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-brand-50 text-brand-800 font-bold shrink-0">
              Today: {formatCompactVND(todayRevenue)} ₫
            </span>
          </div>
        </Link>

        {/* Memberships & Check-ins */}
        <Link
          to="/admin/package-enrollments"
          className="group p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200/90 shadow-2xs hover:shadow-card hover:border-sky-300 transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-sky-800 uppercase tracking-wider">
                Memberships
              </span>
              <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Package className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {activeCount} <span className="text-xs font-normal text-zinc-500">active</span>
            </div>
          </div>
          <div className="text-xs text-sky-700 font-semibold mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2 truncate">
            <span>{totalEnrollments} total contracts</span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 font-bold shrink-0">
              {todayCheckIns} check-ins
            </span>
          </div>
        </Link>

        {/* Supplement Orders */}
        <Link
          to="/admin/orders"
          className="group p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200/90 shadow-2xs hover:shadow-card hover:border-amber-300 transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                Supplement orders
              </span>
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                <ShoppingBag className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {totalOrdersCount} <span className="text-xs font-normal text-zinc-500">orders</span>
            </div>
          </div>
          <div className="text-xs text-amber-700 font-semibold mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2 truncate">
            <span>{pendingOrders.length} awaiting review</span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold shrink-0">
              Orders
            </span>
          </div>
        </Link>

        {/* Accounts */}
        <Link
          to="/admin/users"
          className="group p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200/90 shadow-2xs hover:shadow-card hover:border-zinc-400 transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider">
                Accounts
              </span>
              <div className="w-7 h-7 rounded-lg bg-ink text-white flex items-center justify-center shadow-xs shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-zinc-900 tracking-tight">
              {totalUsersCount} <span className="text-xs font-normal text-zinc-500">users</span>
            </div>
          </div>
          <div className="text-xs text-zinc-700 font-semibold mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2 truncate">
            <span>
              {clientCount} members • {trainerCount} trainers
            </span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-bold shrink-0">
              Users
            </span>
          </div>
        </Link>
      </div>

      {/* 4. Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7/12): Revenue Chart & Latest Memberships */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-3.5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center font-bold shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-zinc-900 truncate">
                    Revenue trend, last 6 months
                  </h3>
                  <p className="text-xs text-zinc-500 truncate">
                    Activated packages + paid orders • 6-month total: {formatCompactVND(sixMonthTotal)} ₫
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg border shadow-2xs whitespace-nowrap shrink-0 ${
                  growth !== null && growth < 0
                    ? 'text-rose-700 bg-rose-50 border-rose-200'
                    : 'text-green-700 bg-green-50 border-green-200'
                }`}
              >
                {growth === null
                  ? `${thisMonth.label}: ${formatCompactVND(thisMonth.total)}`
                  : `${growth >= 0 ? '+' : ''}${formatNumberVi(growth, 1)}% MoM`}
              </span>
            </div>

            <BarChart
              data={monthly}
              xKey="label"
              stacked
              height={240}
              highlightIndex={monthly.length - 1}
              xFormat={(v, item) => (item === monthly[monthly.length - 1] ? `${v} (now)` : v)}
              tooltipLabel={(item) => item.fullLabel}
              emptyText="No revenue in the last 6 months."
              series={[
                { key: 'packages', label: 'Packages', color: '#F97316' },
                { key: 'products', label: 'Supplements', color: '#111418' },
              ]}
            />
          </div>

          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center font-bold">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">Latest memberships</h3>
                  <p className="text-xs text-zinc-500">Members who signed up recently</p>
                </div>
              </div>
              <Link
                to="/admin/package-enrollments"
                className="text-xs font-semibold text-brand-700 hover:underline flex items-center gap-1"
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {enrollments.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">No memberships yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-100 text-zinc-500 font-semibold">
                      <th className="pb-2">Member</th>
                      <th className="pb-2">Package</th>
                      <th className="pb-2">Amount</th>
                      <th className="pb-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-zinc-700">
                    {enrollments.slice(0, 5).map((enr) => (
                      <tr key={enr.enrollmentId} className="hover:bg-zinc-50/70 transition-colors">
                        <td className="py-2.5 font-bold text-zinc-900 whitespace-nowrap">
                          {enr.userFullName}
                        </td>
                        <td className="py-2.5 text-zinc-500 max-w-[180px] truncate">
                          {enr.packageTitle}
                        </td>
                        <td className="py-2.5 font-bold text-brand-700 whitespace-nowrap">
                          {formatPrice(enr.totalPrice)}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <Badge size="sm" status={enr.status}>{enr.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5/12): Pending Orders & Operational Shortcuts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    Orders to process{' '}
                    {pendingOrders.length > 0 && (
                      <span className="text-amber-700">({pendingOrders.length} pending)</span>
                    )}
                  </h3>
                  <p className="text-xs text-zinc-500">Top 5 orders awaiting confirmation</p>
                </div>
              </div>
              <Link
                to="/admin/orders"
                className="text-xs font-semibold text-brand-700 hover:underline flex items-center gap-1"
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {pendingOrders.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No orders awaiting confirmation.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {pendingOrders.slice(0, 5).map((o) => (
                  <div
                    key={o.orderId}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-zinc-50/60 rounded-xl px-2 -mx-2 transition-colors"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-zinc-900">#{o.orderId}</span>
                        <span className="text-xs text-zinc-700 font-medium truncate">
                          {o.customerName || o.receiverName}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">
                        {formatDate(o.createdAt)} •{' '}
                        <span className="font-bold text-brand-700">{formatPrice(o.totalAmount)}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge size="sm" status={o.status}>{o.status}</Badge>
                      <Link to="/admin/orders">
                        <Button variant="secondary" size="sm">
                          Review
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-2xs hover:shadow-card transition-all space-y-3">
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider border-b border-zinc-100 pb-2.5 flex items-center justify-between">
              <span>Admin shortcuts</span>
              <Sparkles className="w-3.5 h-3.5 text-zinc-500" />
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <Link to="/admin/reconciliation" className="group">
                <div className="relative p-3.5 rounded-xl bg-zinc-50 hover:bg-rose-50/80 border border-zinc-100 hover:border-rose-200 transition-all text-center">
                  {reconciliationCount > 0 && (
                    <span className="absolute top-2 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-[18px]">
                      {reconciliationCount > 99 ? '99+' : reconciliationCount}
                    </span>
                  )}
                  <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center mx-auto mb-1.5 group-hover:scale-105 transition-transform">
                    <Scale className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-zinc-800 block">Reconciliation</span>
                </div>
              </Link>

              <Link to="/admin/packages" className="group">
                <div className="p-3.5 rounded-xl bg-zinc-50 hover:bg-brand-50/80 border border-zinc-100 hover:border-brand-200 transition-all text-center">
                  <div className="w-8 h-8 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center mx-auto mb-1.5 group-hover:scale-105 transition-transform">
                    <Package className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-zinc-800 block">Gym packages</span>
                </div>
              </Link>

              <Link to="/admin/products" className="group">
                <div className="p-3.5 rounded-xl bg-zinc-50 hover:bg-sky-50/80 border border-zinc-100 hover:border-sky-200 transition-all text-center">
                  <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center mx-auto mb-1.5 group-hover:scale-105 transition-transform">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-zinc-800 block">Products &amp; stock</span>
                </div>
              </Link>

              <Link to="/admin/settings" className="group">
                <div className="p-3.5 rounded-xl bg-zinc-50 hover:bg-amber-50/80 border border-zinc-100 hover:border-amber-200 transition-all text-center">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-1.5 group-hover:scale-105 transition-transform">
                    <Settings className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-zinc-800 block">Settings &amp; vouchers</span>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;