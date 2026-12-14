import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Sparkles,
  ArrowRight,
  Printer,
  QrCode,
  Search,
  Eye,
  ChevronLeft,
  ChevronRight,
  XCircle,
} from 'lucide-react';
import { orderService } from '../../services/orderService';
import { productService } from '../../services/productService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import VietQrModal from '../../components/common/VietQrModal';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { formatDateTime } from '../../utils/dateUtils';

const PAGE_SIZE = 8;

const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'CONFIRMED', label: 'Confirmed' },
  { id: 'SHIPPING', label: 'Shipping' },
  { id: 'COMPLETED', label: 'Done' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

const STEPS = [
  { label: 'Pending review', icon: Clock },
  { label: 'Confirmed', icon: CheckCircle2 },
  { label: 'Shipping', icon: Truck },
  { label: 'Done', icon: Package },
];

const ProductThumb = ({ src, alt, className = 'w-10 h-10' }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`${className} rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center`}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Package className="w-4 h-4 text-zinc-400" />
      )}
    </div>
  );
};

export const MyOrdersPage = () => {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [productImages, setProductImages] = useState({});
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [detailOrder, setDetailOrder] = useState(null);
  const [invoiceDoc, setInvoiceDoc] = useState(null);
  const [qrPayment, setQrPayment] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const [orderData, products] = await Promise.all([
        orderService.getMyOrders(),
        productService.getAllProducts().catch(() => []),
      ]);
      setOrders(Array.isArray(orderData) ? orderData : []);
      const imgMap = {};
      (Array.isArray(products) ? products : []).forEach((p) => {
        if (p.id && p.imageUrl) imgMap[String(p.id)] = p.imageUrl;
      });
      setProductImages(imgMap);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load orders.'), 'error');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const getStepIndex = (status) => {
    switch (status) {
      case 'PENDING': return 0;
      case 'CONFIRMED': return 1;
      case 'SHIPPING': return 2;
      case 'COMPLETED': return 3;
      default: return 0;
    }
  };

  const statusCounts = useMemo(() => {
    const counts = { ALL: orders.length };
    orders.forEach((o) => {
      const st = String(o.status || '').toUpperCase();
      counts[st] = (counts[st] || 0) + 1;
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && String(o.status || '').toUpperCase() !== statusFilter) {
        return false;
      }
      if (!kw) return true;
      const itemText = (o.items || []).map((i) => i.productName || '').join(' ').toLowerCase();
      return (
        String(o.orderId || '').includes(kw) ||
        `#${o.orderId}`.includes(kw) ||
        (o.receiverName || '').toLowerCase().includes(kw) ||
        (o.phone || '').toLowerCase().includes(kw) ||
        (o.payment?.paymentCode || '').toLowerCase().includes(kw) ||
        itemText.includes(kw)
      );
    });
  }, [orders, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  const openInvoice = (order) => {
    const payStatus = String(order.paymentStatus || 'UNPAID').toUpperCase();
    setInvoiceDoc({
      type: 'ORDER',
      code: order.payment?.invoiceNo || `INV-ORD-${order.orderId}`,
      paymentCode: order.payment?.paymentCode,
      paidAt: order.payment?.paidAt,
      date: order.createdAt,
      customerName: order.receiverName,
      customerPhone: order.phone,
      customerAddress: order.shippingAddress,
      paymentMethod: order.paymentMethod,
      paymentStatus: payStatus,
      isPaid: payStatus === 'PAID',
      statusLabel: payStatus === 'PAID' ? 'PAID' : order.status,
      note: order.note,
      items: (order.items || []).map((it) => ({
        name: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        total: it.subTotal || it.unitPrice * it.quantity,
      })),
      subtotal: Number(order.subtotal ?? order.totalAmount) || 0,
      discountAmount: Number(order.discountAmount) || 0,
      voucherCode: order.voucherCode,
      totalAmount: Number(order.totalAmount) || 0,
    });
  };

  const canOrderPayQr = (order) =>
    Boolean(
      order?.payment &&
        String(order.payment.status).toUpperCase() === 'PENDING' &&
        order.status === 'PENDING'
    );

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Compact Header Strip */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 px-5 py-3.5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900">
              My <span className="text-brand-700">supplement orders</span>
            </h2>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-brand-600" /> {orders.length} orders
            </span>
          </div>
          <p className="text-zinc-500 text-xs">
            Track delivery status, pay pending VietQR orders, and print e-invoices.
          </p>
        </div>

        <Link
          to="/products"
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-ink hover:bg-ink/90 text-white font-semibold text-xs transition-colors"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Browse the shop</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="You have no orders yet"
          description="Order whey protein, BCAA or accessories to fuel your training."
          actionLabel="Shop products"
          onAction={() => navigate('/products')}
        />
      ) : (
        <>
          {/* Filter Tabs + Search Bar */}
          <Card className="p-3.5 border-zinc-200/80 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                {STATUS_TABS.map((tab) => {
                  const active = statusFilter === tab.id;
                  const count = statusCounts[tab.id] || 0;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 border ${
                        active
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                          active ? 'bg-white/20 text-white' : 'bg-white text-zinc-700 border border-zinc-200'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-80">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search #order ID, product, recipient..."
                  className="w-full bg-zinc-50 focus:bg-white text-xs sm:text-sm rounded-xl border border-zinc-200 pl-9 pr-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>
          </Card>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching orders"
              description="Try clearing your search keyword or switching the status filter."
              actionLabel="Reset filters"
              onAction={() => {
                setStatusFilter('ALL');
                setSearch('');
              }}
            />
          ) : (
            <>
              {/* Mobile Compact Cards */}
              <div className="grid grid-cols-1 gap-2.5 md:hidden">
                {pagedOrders.map((order) => {
                  const payStatus = String(order.paymentStatus || 'UNPAID').toUpperCase();
                  const firstItem = order.items?.[0];
                  const extraCount = Math.max(0, (order.items?.length || 0) - 1);
                  const thumbUrl = firstItem?.productId ? productImages[String(firstItem.productId)] : null;

                  return (
                    <Card key={order.orderId} className="p-3.5 border-zinc-200/80 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-extrabold text-zinc-900">Order #{order.orderId}</span>
                          <span className="text-[11px] text-zinc-500 block">{formatDateTime(order.createdAt)}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge size="sm" status={order.status}>{order.status}</Badge>
                          <Badge size="sm" status={payStatus}>{payStatus}</Badge>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2.5 pt-1 border-t border-zinc-100">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProductThumb src={thumbUrl} alt={firstItem?.productName || 'Order'} />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-800 truncate">
                              {firstItem ? `${firstItem.quantity}x ${firstItem.productName}` : 'Supplement order'}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {extraCount > 0 ? `+${extraCount} more item${extraCount > 1 ? 's' : ''} · ` : ''}
                              {formatPaymentMethodLabel(order.paymentMethod)}
                            </p>
                          </div>
                        </div>
                        <span className="text-sm font-extrabold text-zinc-900 whitespace-nowrap">
                          {formatPrice(order.totalAmount)}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-zinc-100">
                        {canOrderPayQr(order) && (
                          <button
                            type="button"
                            onClick={() => setQrPayment(order.payment)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-ink text-xs font-bold cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" /> Pay QR
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openInvoice(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-50 text-green-700 border border-green-200 text-xs font-bold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailOrder(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Details
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Desktop Compact Table */}
              <Card className="hidden md:block border-zinc-200/80 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-zinc-50/80 border-b border-zinc-200 text-zinc-500 uppercase font-semibold">
                        <th className="py-3 px-4">Order</th>
                        <th className="py-3 px-4">Items</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4">Total</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-zinc-700">
                      {pagedOrders.map((order) => {
                        const payStatus = String(order.paymentStatus || 'UNPAID').toUpperCase();
                        const firstItem = order.items?.[0];
                        const extraCount = Math.max(0, (order.items?.length || 0) - 1);
                        const totalQty = (order.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
                        const thumbUrl = firstItem?.productId ? productImages[String(firstItem.productId)] : null;

                        return (
                          <tr
                            key={order.orderId}
                            onClick={() => setDetailOrder(order)}
                            className="hover:bg-zinc-50/70 transition-colors cursor-pointer"
                          >
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="font-extrabold text-zinc-900 block">#{order.orderId}</span>
                              <span className="text-[11px] text-zinc-500">{formatDateTime(order.createdAt)}</span>
                            </td>

                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5 max-w-xs">
                                <ProductThumb src={thumbUrl} alt={firstItem?.productName || 'Order'} className="w-9 h-9" />
                                <div className="min-w-0">
                                  <p className="font-semibold text-zinc-900 truncate">
                                    {firstItem ? `${firstItem.quantity}x ${firstItem.productName}` : 'Supplement order'}
                                  </p>
                                  <p className="text-[11px] text-zinc-500">
                                    {extraCount > 0 ? `+${extraCount} other item${extraCount > 1 ? 's' : ''} · ` : ''}
                                    {totalQty} pcs total
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-zinc-700">
                                  {formatPaymentMethodLabel(order.paymentMethod)}
                                </span>
                                <Badge size="sm" status={payStatus}>{payStatus}</Badge>
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="font-extrabold text-zinc-900 text-sm">
                                {formatPrice(order.totalAmount)}
                              </span>
                              {Number(order.discountAmount) > 0 && (
                                <span className="block text-[11px] text-green-700 font-semibold">
                                  Voucher {order.voucherCode}
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <Badge size="sm" status={order.status}>{order.status}</Badge>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {canOrderPayQr(order) && (
                                  <button
                                    type="button"
                                    onClick={() => setQrPayment(order.payment)}
                                    title="Pay by QR"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-ink font-bold transition-colors cursor-pointer"
                                  >
                                    <QrCode className="w-3.5 h-3.5" /> Pay QR
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openInvoice(order)}
                                  title="Print invoice"
                                  className="w-8 h-8 rounded-lg border border-green-200 bg-green-50 hover:bg-green-100 text-green-700 inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDetailOrder(order)}
                                  title="View details"
                                  className="w-8 h-8 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Pagination Bar */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-1 text-xs text-zinc-600">
                  <span>
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredOrders.length)} of{' '}
                    <strong>{filteredOrders.length}</strong> orders
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      icon={ChevronLeft}
                    >
                      Prev
                    </Button>
                    <span className="px-2.5 font-bold text-zinc-800">
                      {safePage} / {totalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Order Details Modal */}
      <Modal
        isOpen={!!detailOrder}
        onClose={() => setDetailOrder(null)}
        title={detailOrder ? `Order #${detailOrder.orderId} details` : 'Order details'}
        maxWidth="max-w-2xl"
        footer={
          detailOrder && (
            <>
              {canOrderPayQr(detailOrder) && (
                <Button
                  size="sm"
                  variant="primary"
                  icon={QrCode}
                  onClick={() => {
                    const p = detailOrder.payment;
                    setDetailOrder(null);
                    setQrPayment(p);
                  }}
                >
                  Pay by QR
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                icon={Printer}
                onClick={() => openInvoice(detailOrder)}
              >
                Print invoice
              </Button>
              <Button size="sm" variant="dark" onClick={() => setDetailOrder(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {detailOrder && (() => {
          const isCancelled = detailOrder.status === 'CANCELLED';
          const currentStep = getStepIndex(detailOrder.status);
          const payStatus = String(detailOrder.paymentStatus || 'UNPAID').toUpperCase();

          return (
            <div className="space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                <div>
                  <span className="text-zinc-500">
                    Ordered: <strong className="text-zinc-800">{formatDateTime(detailOrder.createdAt)}</strong>
                  </span>
                  <span className="text-zinc-400 mx-2">·</span>
                  <span className="font-semibold text-zinc-700">
                    {formatPaymentMethodLabel(detailOrder.paymentMethod)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge status={detailOrder.status}>{detailOrder.status}</Badge>
                  <Badge status={payStatus}>{payStatus}</Badge>
                </div>
              </div>

              {isCancelled ? (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2 font-semibold">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>This order has been cancelled.</span>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 py-1">
                  {STEPS.map((st, sIdx) => {
                    const Icon = st.icon;
                    const isDone = sIdx <= currentStep;
                    return (
                      <div key={sIdx} className="text-center">
                        <div
                          className={`w-9 h-9 mx-auto rounded-xl flex items-center justify-center mb-1.5 ${
                            isDone ? 'bg-brand-500 text-ink shadow-xs' : 'bg-zinc-100 text-zinc-500'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className={`font-bold block ${isDone ? 'text-zinc-900' : 'text-zinc-500'}`}>
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-bold text-zinc-700 uppercase tracking-wider">Items in this order</h4>
                <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 px-3">
                  {detailOrder.items?.map((item, idx) => {
                    const thumbUrl = item.productId ? productImages[String(item.productId)] : null;
                    return (
                      <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <ProductThumb src={thumbUrl} alt={item.productName} className="w-11 h-11" />
                          <div className="min-w-0">
                            <p className="font-bold text-zinc-900 truncate">
                              {item.quantity}x {item.productName}
                            </p>
                            <p className="text-zinc-500">Unit price: {formatPrice(item.unitPrice)}</p>
                          </div>
                        </div>
                        <span className="font-bold text-brand-700 whitespace-nowrap">
                          {formatPrice(item.subTotal || item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200/70 space-y-1.5">
                {Number(detailOrder.discountAmount) > 0 && (
                  <div className="flex justify-between text-brand-700 font-semibold">
                    <span>
                      Subtotal ({formatPrice(detailOrder.subtotal)}) − Discount ({detailOrder.voucherCode})
                    </span>
                    <span>-{formatPrice(detailOrder.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-zinc-900">
                  <span>Total amount</span>
                  <span>{formatPrice(detailOrder.totalAmount)}</span>
                </div>
              </div>

              <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200/70 space-y-1.5 text-zinc-600">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>
                    Recipient: <strong className="text-zinc-900">{detailOrder.receiverName}</strong> ({detailOrder.phone})
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <span>Address: {detailOrder.shippingAddress}</span>
                </div>
                {detailOrder.note && (
                  <p className="text-zinc-500 pl-6">Note: {detailOrder.note}</p>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <PrintableInvoiceModal
        isOpen={!!invoiceDoc}
        onClose={() => setInvoiceDoc(null)}
        doc={invoiceDoc}
      />

      <VietQrModal
        isOpen={!!qrPayment}
        onClose={() => setQrPayment(null)}
        payment={qrPayment}
        isAdmin={hasRole('ROLE_ADMIN')}
        title="Pay pending order"
        onPaid={() => {
          setQrPayment(null);
          loadOrders();
        }}
        onCancelled={() => {
          setQrPayment(null);
          loadOrders();
        }}
        onExpired={() => {
          setQrPayment(null);
          loadOrders();
        }}
      />
    </div>
  );
};

export default MyOrdersPage;