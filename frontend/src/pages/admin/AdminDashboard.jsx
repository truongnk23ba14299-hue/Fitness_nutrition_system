import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
import { formatNumberVi } from '../../components/charts/chartFormat';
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
  const todayCheckIns = summary?.todayCheckIns ?? 0;
  const totalUsersCount = users.length || summary?.totalMembers || 0;
  const totalOrdersCount = summary?.totalOrders ?? orderList.length;

  const latestEnrollments = enrollments
    .filter((e) => String(e.status || '').toUpperCase() !== 'CANCELLED')
    .slice(0, 5);
  const nothingToDo = pendingOrders.length === 0 && reconciliationCount === 0;

  const stats = [
    { to: '/admin/package-enrollments', value: activeCount, label: 'active memberships' },
    { to: '/admin/orders', value: totalOrdersCount, label: 'supplement orders' },
    { to: '/staff/check-in', value: todayCheckIns, label: 'check-ins today' },
    { to: '/admin/users', value: totalUsersCount, label: 'accounts' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-10">
      {/* Con số chính: doanh thu tháng này */}
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-ink p-6 sm:p-8">
        <div>
          <h2 className="text-sm text-zinc-400">Revenue this month</h2>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="heading-display text-6xl sm:text-7xl text-brand-500 tabular-nums">
              {formatPrice(thisMonth.total)}
            </span>
            <span
              className={`text-sm font-semibold ${growth !== null && growth < 0 ? 'text-rose-300' : 'text-green-300'}`}
            >
              {growthText}
            </span>
          </p>
          <p className="mt-2 text-sm text-zinc-400">
            {formatPrice(todayRevenue)} today · {formatPrice(totalRevenue)} all time
          </p>
        </div>
        <Link to="/admin/reports">
          <Button variant="secondary" size="sm">Detailed reports</Button>
        </Link>
      </section>

      <section className="!mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <Link
            key={stat.label}
            to={stat.to}
            className={`rounded-2xl p-5 border-2 transition-transform hover:-translate-y-0.5 ${
              index === 0 ? 'bg-brand-500 border-brand-500 text-ink' : 'bg-brand-50 border-brand-200 text-zinc-900'
            }`}
          >
            <span className="block heading-display text-5xl tabular-nums">{stat.value}</span>
            <span className={`text-sm font-medium ${index === 0 ? 'text-ink' : 'text-zinc-600'}`}>{stat.label}</span>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <section className="lg:col-span-8 space-y-4">
          <h3 className="text-base font-semibold text-zinc-900">Last 6 months</h3>
          <div className="bg-white rounded-2xl border border-zinc-200/80 p-5">
            <BarChart
              data={monthly}
              xKey="label"
              stacked
              height={260}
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
        </section>

        <section className="lg:col-span-4 space-y-4 self-start rounded-2xl border-2 border-brand-200 bg-brand-50 p-5">
          <h3 className="text-base font-semibold text-zinc-900">To do</h3>
          {nothingToDo ? (
            <p className="text-sm text-zinc-500">Nothing waiting for you.</p>
          ) : (
            <ul className="divide-y divide-brand-200">
              {reconciliationCount > 0 && (
                <li>
                  <Link to="/admin/reconciliation" className="flex justify-between gap-3 py-3 text-sm font-semibold text-rose-700 hover:underline">
                    <span>{reconciliationCount} irregular transfers</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </li>
              )}
              {pendingOrders.slice(0, 5).map((o) => (
                <li key={o.orderId}>
                  <Link to="/admin/orders" className="group flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-zinc-900 truncate">
                        Order #{o.orderId} · {o.customerName || o.receiverName}
                      </span>
                      <span className="text-xs text-zinc-500">
                        {formatDate(o.createdAt)} · {formatPrice(o.totalAmount)}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-brand-700 group-hover:underline">Review</span>
                  </Link>
                </li>
              ))}
              {pendingOrders.length > 5 && (
                <li>
                  <Link to="/admin/orders" className="block py-3 text-sm text-brand-700 hover:underline">
                    +{pendingOrders.length - 5} more orders
                  </Link>
                </li>
              )}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-2xl overflow-hidden border border-zinc-200 bg-white">
        <div className="flex items-center justify-between gap-3 bg-ink px-5 py-3">
          <h3 className="text-base font-semibold text-white">Latest memberships</h3>
          <Link to="/admin/package-enrollments" className="text-sm font-semibold text-brand-500 hover:underline">
            View all
          </Link>
        </div>
        {latestEnrollments.length === 0 ? (
          <p className="px-5 py-4 text-sm text-zinc-500">No memberships yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 px-5">
            {latestEnrollments.map((enr) => (
              <li key={enr.enrollmentId} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3 text-sm">
                <span className="w-40 truncate font-semibold text-zinc-900">{enr.userFullName}</span>
                <span className="flex-1 min-w-0 truncate text-zinc-500">{enr.packageTitle}</span>
                <span className="tabular-nums text-zinc-900">{formatPrice(enr.totalPrice)}</span>
                <Badge size="sm" status={enr.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default AdminDashboard;