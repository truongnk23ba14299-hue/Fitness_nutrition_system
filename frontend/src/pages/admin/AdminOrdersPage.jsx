import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Eye,
  Package,
  Sparkles,
  Printer,
  RotateCcw,
  CheckCircle2,
  Search,
  Trash2,
} from 'lucide-react';
import { orderService } from '../../services/orderService';
import { productService } from '../../services/productService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';
import { formatDateTime } from '../../utils/dateUtils';

const ORDER_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'SHIPPING', label: 'Shipping' },
  { value: 'COMPLETED', label: 'Done' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const STATUS_LABELS = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  SHIPPING: 'Shipping',
  COMPLETED: 'Done',
  CANCELLED: 'Cancelled',
};

const NEXT_STATUS_MAP = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'SHIPPING',
  SHIPPING: 'COMPLETED',
};

const PREV_STATUS_MAP = {
  CONFIRMED: 'PENDING',
  SHIPPING: 'CONFIRMED',
  DELIVERED: 'SHIPPING',
  COMPLETED: 'SHIPPING',
};

const ALLOWED_NEXT_MAP = {
  PENDING: ['PENDING', 'CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CONFIRMED', 'PENDING', 'SHIPPING', 'CANCELLED'],
  SHIPPING: ['SHIPPING', 'CONFIRMED', 'COMPLETED'],
  DELIVERED: ['DELIVERED', 'SHIPPING', 'COMPLETED'],
  COMPLETED: ['COMPLETED', 'SHIPPING'],
  CANCELLED: ['CANCELLED'],
};

const STATUS_SELECT_STYLES = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70',
  CONFIRMED: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100/70',
  SHIPPING: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100/70',
  COMPLETED: 'bg-green-50 text-green-800 border-green-200 hover:bg-green-100/70',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100/70',
};

const IconActionButton = ({
  icon: Icon,
  label,
  variant = 'neutral',
  disabled = false,
  tooltipBottom = false,
  onClick,
}) => {
  const styles = {
    neutral: 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900',
    primary: 'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100',
    amber: 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100',
    danger: 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700',
  };

  return (
    <div className="relative inline-flex group">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center transition-colors ${
          disabled ? 'opacity-50 cursor-not-allowed ' : 'cursor-pointer '
        }${styles[variant] || styles.neutral}`}
      >
        <Icon className="w-4 h-4" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute right-0 z-30 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md opacity-0 transition-opacity duration-150 group-hover:opacity-100 ${
          tooltipBottom ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
        }`}
      >
        {label}
      </span>
    </div>
  );
};

export const AdminOrdersPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [orders, setOrders] = useState([]);
  const [productImages, setProductImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [printDoc, setPrintDoc] = useState(null);

  const loadOrders = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [data, prods] = await Promise.all([
        orderService.getAdminOrders(statusFilter),
        productService.getAdminProducts().catch(() => []),
      ]);
      setOrders(Array.isArray(data) ? data : []);
      const imgMap = {};
      (Array.isArray(prods) ? prods : []).forEach((p) => {
        if (p.id && p.imageUrl) imgMap[String(p.id)] = p.imageUrl;
      });
      setProductImages(imgMap);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load orders.'), 'error');
      setOrders([]);
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadOrders(true);
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase().replace(/^#/, '');
    if (!kw) return orders;
    return orders.filter((o) => {
      const fields = [
        o.orderId != null ? String(o.orderId) : '',
        o.receiverName,
        o.phone,
        o.customerEmail,
        o.shippingAddress,
        o.paymentMethod,
        ...(Array.isArray(o.items) ? o.items.map((it) => it.productName) : []),
      ];
      return fields.some((v) => v && String(v).toLowerCase().includes(kw));
    });
  }, [orders, searchQuery]);

  const handleUpdateStatus = async (order, newStatus) => {
    if (!order || order.status === newStatus) return;

    const currentLabel = STATUS_LABELS[order.status] || order.status;
    const nextLabel = STATUS_LABELS[newStatus] || newStatus;
    const isCancel = newStatus === 'CANCELLED';

    const ok = await confirm({
      title: isCancel ? `Cancel order #${order.orderId}` : 'Confirm status change',
      message: `Are you sure you want to change order #${order.orderId} from "${currentLabel}" to "${nextLabel}"?`,
      confirmLabel: isCancel ? 'Cancel order' : 'Confirm',
      danger: isCancel,
    });
    if (!ok) return;

    setBusyId(order.orderId);
    try {
      const updated = await orderService.updateOrderStatus(order.orderId, newStatus);
      setOrders((prev) => {
        const nextList = prev.map((o) =>
          o.orderId === order.orderId ? updated || { ...o, status: newStatus } : o
        );
        return statusFilter ? nextList.filter((o) => o.status === statusFilter) : nextList;
      });
      if (selectedOrder && selectedOrder.orderId === order.orderId) {
        setSelectedOrder(updated || { ...selectedOrder, status: newStatus });
      }
      showToast(`Moved order #${order.orderId} to ${nextLabel}.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Status update failed.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const buildOrderDoc = (o) => {
    const payStatus = String(o.paymentStatus || 'UNPAID').toUpperCase();
    return {
      type: 'ORDER',
      code: `INV-ORD-${o.orderId}`,
      date: o.createdAt,
      customerName: o.receiverName,
      customerEmail: o.customerEmail,
      customerPhone: o.phone,
      customerAddress: o.shippingAddress,
      paymentMethod: o.paymentMethod,
      paymentStatus: payStatus,
      isPaid: payStatus === 'PAID',
      statusLabel: payStatus === 'PAID' ? 'PAID' : o.status,
      note: o.note,
      items: (o.items || []).map((it) => ({
        name: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        total: it.subTotal || it.unitPrice * it.quantity,
      })),
      subtotal: Number(o.subtotal ?? o.totalAmount) || 0,
      discountAmount: Number(o.discountAmount) || 0,
      voucherCode: o.voucherCode,
      totalAmount: Number(o.totalAmount) || 0,
    };
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner */}
      <div className="mb-1">
        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-amber-700" />
            <span>Order review & nationwide delivery</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage <span className="text-brand-700">& nutrition order fulfillment</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Workflow: PENDING ⇄ CONFIRMED ⇄ SHIPPING ⇄ COMPLETED (admin can advance or revert status with confirmation).
          </p>
        </div>
      </div>

      {/* Auto Search + Filter Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by order ID, name, phone, product..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-50 text-xs text-zinc-800 pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {[
            { id: '', label: 'All orders' },
            { id: 'PENDING', label: 'Pending review' },
            { id: 'CONFIRMED', label: 'Confirmed' },
            { id: 'SHIPPING', label: 'Shipping' },
            { id: 'COMPLETED', label: 'Done' },
            { id: 'CANCELLED', label: 'Cancelled' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === st.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Package}
            title="No orders"
            description="No orders match the current search or status filter."
          />
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {filteredOrders.map((o) => {
              const payStatus = String(o.paymentStatus || 'UNPAID').toUpperCase();
              const nextStatus = NEXT_STATUS_MAP[o.status];
              const prevStatus = PREV_STATUS_MAP[o.status];
              return (
                <Card key={o.orderId} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-zinc-500">Order #{o.orderId}</span>
                      <h4 className="font-bold text-zinc-900 text-sm">{o.receiverName}</h4>
                      <span className="text-xs text-zinc-500">{o.phone}</span>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <select
                        aria-label={`Status of order ${o.orderId}`}
                        value={o.status}
                        disabled={busyId === o.orderId}
                        onChange={(e) => handleUpdateStatus(o, e.target.value)}
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold outline-none cursor-pointer ${
                          STATUS_SELECT_STYLES[o.status] || 'bg-zinc-100 text-zinc-700 border-zinc-200'
                        }`}
                      >
                        {ORDER_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <Badge size="sm" status={payStatus}>{payStatus}</Badge>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-zinc-50 text-xs space-y-1 text-zinc-600">
                    <div className="flex justify-between">
                      <span>Time:</span>
                      <span className="font-semibold text-zinc-800">{formatDateTime(o.createdAt)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payment:</span>
                      <span className="font-semibold text-zinc-800">{formatPaymentMethodLabel(o.paymentMethod)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total:</span>
                      <span className="font-extrabold text-zinc-900">{formatPrice(o.totalAmount)}</span>
                    </div>
                    <p className="line-clamp-1 pt-0.5 text-xs text-zinc-500">{o.shippingAddress}</p>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-zinc-100">
                    <IconActionButton
                      icon={Eye}
                      label="View details"
                      onClick={() => setSelectedOrder(o)}
                    />
                    <IconActionButton
                      icon={Printer}
                      label="Print delivery note"
                      onClick={() => setPrintDoc(buildOrderDoc(o))}
                    />
                    {prevStatus && (
                      <IconActionButton
                        icon={RotateCcw}
                        label={`Revert to ${STATUS_LABELS[prevStatus]}`}
                        variant="amber"
                        disabled={busyId === o.orderId}
                        onClick={() => handleUpdateStatus(o, prevStatus)}
                      />
                    )}
                    {nextStatus && (
                      <IconActionButton
                        icon={CheckCircle2}
                        label={`Move to ${STATUS_LABELS[nextStatus]}`}
                        variant="primary"
                        disabled={busyId === o.orderId}
                        onClick={() => handleUpdateStatus(o, nextStatus)}
                      />
                    )}
                    {o.status !== 'CANCELLED' && (
                      <IconActionButton
                        icon={Trash2}
                        label="Cancel order"
                        variant="danger"
                        disabled={busyId === o.orderId}
                        onClick={() => handleUpdateStatus(o, 'CANCELLED')}
                      />
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3 whitespace-nowrap">Order ID</th>
                    <th className="pb-3 whitespace-nowrap">Customer</th>
                    <th className="pb-3 whitespace-nowrap">Ordered at</th>
                    <th className="pb-3 whitespace-nowrap">Amount</th>
                    <th className="pb-3 whitespace-nowrap">Payment</th>
                    <th className="pb-3 whitespace-nowrap">Order status</th>
                    <th className="pb-3 whitespace-nowrap text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {filteredOrders.map((o, idx) => {
                    const payStatus = String(o.paymentStatus || 'UNPAID').toUpperCase();
                    const nextStatus = NEXT_STATUS_MAP[o.status];
                    const prevStatus = PREV_STATUS_MAP[o.status];
                    return (
                      <tr key={o.orderId} className="hover:bg-zinc-50/50">
                        <td className="py-3.5 font-bold text-zinc-900 whitespace-nowrap">#{o.orderId}</td>
                        <td className="py-3.5 whitespace-nowrap">
                          <span className="font-bold text-zinc-900 block">{o.receiverName}</span>
                          <span className="text-xs text-zinc-500">{o.phone}</span>
                        </td>
                        <td className="py-3.5 whitespace-nowrap text-zinc-600 font-medium">{formatDateTime(o.createdAt)}</td>
                        <td className="py-3.5 font-extrabold text-zinc-900 whitespace-nowrap">{formatPrice(o.totalAmount)}</td>
                        <td className="py-3.5 whitespace-nowrap">
                          <div className="space-y-1">
                            <span className="text-xs font-semibold text-zinc-700 block">
                              {o.paymentMethod || 'COD'}
                            </span>
                            <Badge size="sm" status={payStatus}>{payStatus}</Badge>
                          </div>
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <select
                            aria-label={`Status of order ${o.orderId}`}
                            value={o.status}
                            disabled={busyId === o.orderId}
                            onChange={(e) => handleUpdateStatus(o, e.target.value)}
                            className={`rounded-full border px-2.5 py-1 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                              STATUS_SELECT_STYLES[o.status] || 'bg-zinc-100 text-zinc-700 border-zinc-200'
                            }`}
                          >
                            {ORDER_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <IconActionButton
                              icon={Eye}
                              label="View details"
                              tooltipBottom={idx === 0}
                              onClick={() => setSelectedOrder(o)}
                            />
                            <IconActionButton
                              icon={Printer}
                              label="Print delivery note"
                              tooltipBottom={idx === 0}
                              onClick={() => setPrintDoc(buildOrderDoc(o))}
                            />
                            {prevStatus && (
                              <IconActionButton
                                icon={RotateCcw}
                                label={`Revert to ${STATUS_LABELS[prevStatus]}`}
                                variant="amber"
                                disabled={busyId === o.orderId}
                                tooltipBottom={idx === 0}
                                onClick={() => handleUpdateStatus(o, prevStatus)}
                              />
                            )}
                            {nextStatus && (
                              <IconActionButton
                                icon={CheckCircle2}
                                label={`Move to ${STATUS_LABELS[nextStatus]}`}
                                variant="primary"
                                disabled={busyId === o.orderId}
                                tooltipBottom={idx === 0}
                                onClick={() => handleUpdateStatus(o, nextStatus)}
                              />
                            )}
                            {o.status !== 'CANCELLED' && (
                              <IconActionButton
                                icon={Trash2}
                                label="Cancel order"
                                variant="danger"
                                disabled={busyId === o.orderId}
                                tooltipBottom={idx === 0}
                                onClick={() => handleUpdateStatus(o, 'CANCELLED')}
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Detail Order Modal */}
      {selectedOrder && (
        <Modal
          isOpen={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          title={`Order details #${selectedOrder.orderId}`}
          maxWidth="max-w-lg"
          footer={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="emerald"
                size="sm"
                onClick={() => {
                  const o = selectedOrder;
                  setSelectedOrder(null);
                  setPrintDoc(buildOrderDoc(o));
                }}
              >
                <Printer className="w-3.5 h-3.5" /> Print delivery note
              </Button>
              {PREV_STATUS_MAP[selectedOrder.status] && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busyId === selectedOrder.orderId}
                  onClick={() =>
                    handleUpdateStatus(selectedOrder, PREV_STATUS_MAP[selectedOrder.status])
                  }
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Revert to{' '}
                  {STATUS_LABELS[PREV_STATUS_MAP[selectedOrder.status]]}
                </Button>
              )}
              {NEXT_STATUS_MAP[selectedOrder.status] && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busyId === selectedOrder.orderId}
                  onClick={() =>
                    handleUpdateStatus(selectedOrder, NEXT_STATUS_MAP[selectedOrder.status])
                  }
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Move to{' '}
                  {STATUS_LABELS[NEXT_STATUS_MAP[selectedOrder.status]]}
                </Button>
              )}
              {selectedOrder.status !== 'CANCELLED' && (
                <Button
                  variant="danger"
                  size="sm"
                  disabled={busyId === selectedOrder.orderId}
                  onClick={() => handleUpdateStatus(selectedOrder, 'CANCELLED')}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Cancel order
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 space-y-1.5">
              <div className="flex justify-between items-center">
                <span>Order status:</span>
                <select
                  aria-label={`Modal status of order ${selectedOrder.orderId}`}
                  value={selectedOrder.status}
                  disabled={busyId === selectedOrder.orderId}
                  onChange={(e) => handleUpdateStatus(selectedOrder, e.target.value)}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold outline-none cursor-pointer ${
                    STATUS_SELECT_STYLES[selectedOrder.status] || 'bg-zinc-100 text-zinc-700 border-zinc-200'
                  }`}
                >
                  {ORDER_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-between"><span>Recipient:</span><strong>{selectedOrder.receiverName}</strong></div>
              <div className="flex justify-between"><span>Phone:</span><span>{selectedOrder.phone}</span></div>
              <div className="flex justify-between"><span>Address:</span><span>{selectedOrder.shippingAddress}</span></div>
              <div className="flex justify-between">
                <span>Payment method:</span>
                <strong>{formatPaymentMethodLabel(selectedOrder.paymentMethod)}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span>Payment status:</span>
                <Badge size="sm" status={selectedOrder.paymentStatus || 'UNPAID'}>
                  {selectedOrder.paymentStatus || 'UNPAID'}
                </Badge>
              </div>
              {selectedOrder.note && <div className="flex justify-between"><span>Note:</span><span>{selectedOrder.note}</span></div>}
            </div>

            <div>
              <h4 className="font-bold text-zinc-800 uppercase tracking-wider mb-2">Items in this order:</h4>
              <div className="divide-y divide-zinc-100">
                {selectedOrder.items?.map((item, idx) => {
                  const thumbUrl = item.productId ? productImages[String(item.productId)] : null;
                  return (
                    <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-zinc-50 border border-zinc-100 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                          {thumbUrl ? (
                            <img src={thumbUrl} alt={item.productName} className="max-h-full object-contain" />
                          ) : (
                            <Package className="w-4 h-4 text-zinc-400" />
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-zinc-800 mr-1">{item.quantity}x</span>
                          <span className="text-zinc-800 font-semibold">{item.productName}</span>
                        </div>
                      </div>
                      <strong className="text-zinc-900 whitespace-nowrap">
                        {formatPrice(item.subTotal || item.unitPrice * item.quantity)}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>

            {Number(selectedOrder.discountAmount) > 0 && (
              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 space-y-1">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal:</span>
                  <span>{formatPrice(selectedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-brand-700 font-semibold">
                  <span>Discount ({selectedOrder.voucherCode}):</span>
                  <span>-{formatPrice(selectedOrder.discountAmount)}</span>
                </div>
              </div>
            )}

            <div className="p-3.5 bg-green-50 rounded-xl border border-green-100 flex justify-between items-baseline font-bold text-sm">
              <span className="text-brand-700">Total:</span>
              <span className="text-zinc-900 text-lg font-extrabold">{formatPrice(selectedOrder.totalAmount)}</span>
            </div>
          </div>
        </Modal>
      )}

      <PrintableInvoiceModal
        isOpen={!!printDoc}
        onClose={() => setPrintDoc(null)}
        doc={printDoc}
      />
    </div>
  );
};

export default AdminOrdersPage;