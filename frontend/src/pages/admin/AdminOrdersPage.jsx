import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Eye,
  Package,
  Printer,
  RotateCcw,
  Search,
  MoreHorizontal,
  CheckCircle2,
  Trash2,
  Ban,
} from 'lucide-react';
import { orderService } from '../../services/orderService';
import { productService } from '../../services/productService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import PrintableInvoiceModal from '../../components/common/PrintableInvoiceModal';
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

const STATUS_SELECT_STYLES = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70',
  CONFIRMED: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100/70',
  SHIPPING: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100/70',
  COMPLETED: 'bg-green-50 text-green-800 border-green-200 hover:bg-green-100/70',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100/70',
};

// Nút chính của mỗi dòng: chữ là hành động kế tiếp, không phải tên trạng thái
const NEXT_ACTION_LABELS = {
  PENDING: 'Confirm',
  CONFIRMED: 'Ship',
  SHIPPING: 'Mark done',
};

const formatOrderPaymentType = (method) => {
  const m = String(method || 'COD').toUpperCase();
  if (m === 'VIETQR' || m === 'TRANSFER') return 'VietQR';
  if (m === 'COD') return 'COD';
  return method || 'COD';
};

const RowMenu = ({ orderId, items }) => {
  const [position, setPosition] = useState(null);
  const open = position !== null;
  const close = () => setPosition(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const toggle = (e) => {
    if (open) return close();
    const rect = e.currentTarget.getBoundingClientRect();
    const right = window.innerWidth - rect.right;
    // Sát đáy màn hình thì mở lên trên
    return setPosition(
      window.innerHeight - rect.bottom < items.length * 40 + 24
        ? { right, bottom: window.innerHeight - rect.top + 4 }
        : { right, top: rect.bottom + 4 }
    );
  };

  return (
    <div>
      <button
        type="button"
        aria-label={`More actions for order ${orderId}`}
        aria-expanded={open}
        onClick={toggle}
        className="w-8 h-8 rounded-lg border border-zinc-200 bg-white inline-flex items-center justify-center text-zinc-700 hover:bg-zinc-100 cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={close} aria-hidden="true" />
          <ul style={position} className="fixed z-30 text-left w-52 py-1 rounded-xl bg-white border border-zinc-200 shadow-elevated">
            {items.map(({ label, icon: Icon, onClick, danger }) => (
              <li key={label} className={danger ? 'mt-1 pt-1 border-t border-zinc-100' : ''}>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onClick();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-left cursor-pointer ${
                    danger ? 'text-rose-700 hover:bg-rose-50' : 'text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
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
        orderService.getAdminOrders(''),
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
  }, [showToast]);

  useEffect(() => {
    loadOrders(true);
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase().replace(/^#/, '');
    const matched = orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (!kw) return true;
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
    // Đơn chờ duyệt lên đầu, còn lại giữ nguyên thứ tự server trả về
    return [...matched].sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING'));
  }, [orders, searchQuery, statusFilter]);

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
      setOrders((prev) =>
        prev.map((o) => (o.orderId === order.orderId ? updated || { ...o, status: newStatus } : o))
      );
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
    <div className="max-w-6xl mx-auto space-y-3">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-zinc-200/80">
        <div className="relative w-full xl:w-64">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search orders"
            placeholder="Search by ID, name, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-50 text-xs text-zinc-800 pl-9 pr-3 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {[{ value: '', label: 'All orders' }, ...ORDER_STATUS_OPTIONS].map((tab) => {
            const count = tab.value ? orders.filter((o) => o.status === tab.value).length : orders.length;
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-2 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer ${
                  active ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                {tab.label} <span className="tabular-nums opacity-60">{count}</span>
              </button>
            );
          })}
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
        <Card className="px-4 py-2 border-zinc-200/80">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                  {['Order ID', 'Customer', 'Ordered at', 'Amount', 'Payment', 'Order status'].map((column) => (
                    <th key={column} className="py-2.5 pr-3 whitespace-nowrap">{column}</th>
                  ))}
                  <th className="py-2.5 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
          {filteredOrders.map((o) => {
            const nextStatus = NEXT_STATUS_MAP[o.status];
            const prevStatus = PREV_STATUS_MAP[o.status];
            const busy = busyId === o.orderId;
            const menuItems = [
              { label: 'View details', icon: Eye, onClick: () => setSelectedOrder(o) },
              { label: 'Print delivery note', icon: Printer, onClick: () => setPrintDoc(buildOrderDoc(o)) },
              prevStatus && {
                label: `Back to ${STATUS_LABELS[prevStatus]}`,
                icon: RotateCcw,
                onClick: () => handleUpdateStatus(o, prevStatus),
              },
              o.status === 'CANCELLED' && {
                label: 'Reopen as Pending',
                icon: RotateCcw,
                onClick: () => handleUpdateStatus(o, 'PENDING'),
              },
              o.status !== 'CANCELLED' && {
                label: 'Cancel order',
                icon: Ban,
                danger: true,
                onClick: () => handleUpdateStatus(o, 'CANCELLED'),
              },
            ].filter(Boolean);

            return (
              <tr key={o.orderId} className={o.status === 'PENDING' ? 'bg-brand-50/60' : 'hover:bg-zinc-50/50'}>
                <td
                  className={`py-2.5 pr-3 pl-2 font-bold text-zinc-900 whitespace-nowrap border-l-2 ${
                    o.status === 'PENDING' ? 'border-l-brand-500' : 'border-l-transparent'
                  }`}
                >
                  #{o.orderId}
                </td>
                <td className="py-2.5 pr-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(o)}
                    className="block font-bold text-zinc-900 hover:text-brand-700 cursor-pointer"
                  >
                    {o.receiverName}
                  </button>
                  <span className="text-zinc-500">{o.phone}</span>
                </td>
                <td className="py-2.5 pr-3 whitespace-nowrap text-zinc-600">{formatDateTime(o.createdAt)}</td>
                <td className="py-2.5 pr-3 whitespace-nowrap font-extrabold text-zinc-900 tabular-nums">
                  {formatPrice(o.totalAmount)}
                </td>
                <td className="py-2.5 pr-3 whitespace-nowrap">{formatOrderPaymentType(o.paymentMethod)}</td>
                <td className="py-2.5 pr-3 whitespace-nowrap">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full border font-semibold ${
                      STATUS_SELECT_STYLES[o.status] || 'bg-zinc-100 text-zinc-700 border-zinc-200'
                    }`}
                  >
                    {STATUS_LABELS[o.status] || o.status}
                  </span>
                </td>
                <td className="py-2.5 whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1.5">
                    {nextStatus && (
                      <Button
                        variant={o.status === 'PENDING' ? 'primary' : 'secondary'}
                        size="sm"
                        className="!h-8 !text-xs"
                        disabled={busy}
                        onClick={() => handleUpdateStatus(o, nextStatus)}
                      >
                        {NEXT_ACTION_LABELS[o.status]}
                      </Button>
                    )}
                    <RowMenu orderId={o.orderId} items={menuItems} />
                  </div>
                </td>
              </tr>
            );
          })}
              </tbody>
            </table>
          </div>
        </Card>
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
                <span>Payment:</span>
                <strong>{formatOrderPaymentType(selectedOrder.paymentMethod)}</strong>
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