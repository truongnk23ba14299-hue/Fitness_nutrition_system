import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles, Receipt, RefreshCw, Search, Eye, Printer, Inbox } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { paymentService } from '../../services/paymentService';
import { getApiErrorMessage } from '../../services/api';
import { formatDateTime } from '../../utils/dateUtils';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import PrintableInvoiceModal, { formatPaymentMethodLabel } from '../../components/common/PrintableInvoiceModal';

const formatVnd = (val) =>
  `${new Intl.NumberFormat('vi-VN').format(Number(val) || 0)} ₫`;

const REF_LABELS = { ENROLLMENT: 'Package', ORDER: 'Order', POS: 'Counter POS' };

export const AdminReconciliationPage = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [selectedTx, setSelectedTx] = useState(null);
  const [printDoc, setPrintDoc] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await paymentService.getAllAdminPayments();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load customer transactions.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const normalizedStatus = (tx) => String(tx.paymentStatus || tx.status || '').toUpperCase();

  const stats = useMemo(() => {
    let paidTotal = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let cancelledCount = 0;

    rows.forEach((tx) => {
      const st = normalizedStatus(tx);
      if (st === 'PAID') {
        paidTotal += Number(tx.amount) || 0;
        paidCount += 1;
      } else if (st === 'PENDING' || st === 'PENDING_PAYMENT' || st === 'UNPAID') {
        pendingCount += 1;
      } else {
        cancelledCount += 1;
      }
    });

    return { paidTotal, paidCount, pendingCount, cancelledCount };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return rows.filter((tx) => {
      const st = normalizedStatus(tx);
      if (statusFilter === 'PAID' && st !== 'PAID') return false;
      if (statusFilter === 'PENDING' && !['PENDING', 'PENDING_PAYMENT', 'UNPAID'].includes(st)) return false;
      if (statusFilter === 'CLOSED' && !['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(st)) return false;

      if (methodFilter !== 'ALL' && String(tx.paymentMethod || '').toUpperCase() !== methodFilter) {
        return false;
      }
      if (!kw) return true;
      return [
        tx.invoiceNo,
        tx.paymentCode,
        tx.description,
        tx.customerName,
        tx.customerEmail,
        tx.customerPhone,
      ].some((v) => v && String(v).toLowerCase().includes(kw));
    });
  }, [rows, keyword, statusFilter, methodFilter]);

  const buildInvoiceDoc = (tx) => {
    const st = normalizedStatus(tx);
    return {
      type: tx.refType === 'ORDER' ? 'ORDER' : 'CONTRACT',
      code: tx.invoiceNo || tx.id,
      paymentCode: tx.paymentCode,
      paidAt: tx.paidAt,
      date: tx.date,
      customerName: tx.customerName || 'Customer',
      customerEmail: tx.customerEmail,
      customerPhone: tx.customerPhone,
      paymentMethod: tx.paymentMethod,
      paymentStatus: st,
      isPaid: st === 'PAID',
      statusLabel: st,
      items: (tx.items && tx.items.length > 0)
        ? tx.items
        : [{ name: tx.description, quantity: 1, unitPrice: tx.amount, total: tx.amount }],
      subtotal: Number(tx.subtotal ?? tx.amount) || 0,
      discountAmount: Number(tx.discountAmount) || 0,
      voucherCode: tx.voucherCode,
      totalAmount: Number(tx.amount) || 0,
    };
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Customer payment ledger</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5 text-zinc-900">
            <Receipt className="w-6 h-6 text-brand-700" /> All customer transactions
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm">
            Unified transaction history across memberships, counter POS and supplement orders (VietQR, Cash, COD).
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={load}>
          <RefreshCw className="w-3.5 h-3.5" /> Reload
        </Button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 border-zinc-200/80">
          <span className="text-[11px] font-bold text-zinc-500 uppercase block">Total records</span>
          <div className="text-2xl font-extrabold text-zinc-900 mt-0.5">{rows.length}</div>
        </Card>
        <Card className="p-4 border-zinc-200/80 bg-green-50/40">
          <span className="text-[11px] font-bold text-brand-700 uppercase block">Collected (Paid)</span>
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-900 mt-0.5">{formatVnd(stats.paidTotal)}</div>
        </Card>
        <Card className="p-4 border-zinc-200/80 bg-amber-50/40">
          <span className="text-[11px] font-bold text-amber-700 uppercase block">Pending / Unpaid</span>
          <div className="text-2xl font-extrabold text-amber-800 mt-0.5">{stats.pendingCount}</div>
        </Card>
        <Card className="p-4 border-zinc-200/80 bg-zinc-50/70">
          <span className="text-[11px] font-bold text-zinc-600 uppercase block">Cancelled / Expired</span>
          <div className="text-2xl font-extrabold text-zinc-800 mt-0.5">{stats.cancelledCount}</div>
        </Card>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search customer, phone, invoice or payment code..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'PAID', label: `Paid (${stats.paidCount})` },
            { id: 'PENDING', label: `Pending (${stats.pendingCount})` },
            { id: 'CLOSED', label: `Cancelled/Expired (${stats.cancelledCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
                statusFilter === f.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {f.label}
            </button>
          ))}

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="bg-zinc-50 text-xs font-semibold text-zinc-800 rounded-xl border border-zinc-200 px-3 py-1.5 outline-none"
          >
            <option value="ALL">All methods</option>
            <option value="VIETQR">VietQR</option>
            <option value="CASH">Cash</option>
            <option value="COD">COD</option>
          </select>
        </div>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : filteredRows.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Inbox}
            title="No matching transactions"
            description="Try a different search keyword or filter."
          />
        </Card>
      ) : (
        <Card className="p-4 sm:p-6 border-zinc-200/80">
          <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                  <th className="pb-3 pr-4 whitespace-nowrap">Time</th>
                  <th className="pb-3 px-3 whitespace-nowrap">Invoice / Code</th>
                  <th className="pb-3 px-3 whitespace-nowrap">Customer</th>
                  <th className="pb-3 px-3 whitespace-nowrap">Description</th>
                  <th className="pb-3 px-3 whitespace-nowrap">Method</th>
                  <th className="pb-3 pl-3 pr-8 whitespace-nowrap text-right">Amount</th>
                  <th className="pb-3 pl-4 pr-3 whitespace-nowrap">Status</th>
                  <th className="pb-3 pl-3 whitespace-nowrap text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                {filteredRows.map((tx, i) => {
                  const st = normalizedStatus(tx);
                  return (
                    <tr key={`${tx.id}-${tx.paymentCode || i}`} className="hover:bg-zinc-50/60">
                      <td className="py-3 pr-4 whitespace-nowrap text-zinc-600">
                        {tx.date ? formatDateTime(tx.date) : '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-bold text-zinc-900 block">{tx.invoiceNo || tx.id}</span>
                        {tx.paymentCode && <span className="text-[11px] text-zinc-500">{tx.paymentCode}</span>}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-bold text-zinc-900 block">{tx.customerName || 'Unknown'}</span>
                        <span className="text-[11px] text-zinc-500">{tx.customerPhone || tx.customerEmail || '—'}</span>
                      </td>
                      <td className="py-3 px-3 max-w-[220px]">
                        <span className="text-[11px] font-bold uppercase text-brand-700 mr-1.5">
                          [{REF_LABELS[tx.refType] || tx.refType}]
                        </span>
                        <span className="truncate block" title={tx.description}>{tx.description}</span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">{formatPaymentMethodLabel(tx.paymentMethod)}</td>
                      <td className="py-3 pl-3 pr-8 text-right font-extrabold text-zinc-900 whitespace-nowrap">
                        {formatVnd(tx.amount)}
                      </td>
                      <td className="py-3 pl-4 pr-3 whitespace-nowrap">
                        <Badge size="sm" status={st}>{st}</Badge>
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          title="View details"
                          onClick={() => setSelectedTx(tx)}
                          className="w-8 h-8 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 inline-flex items-center justify-center text-zinc-700 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Print invoice"
                          onClick={() => setPrintDoc(buildInvoiceDoc(tx))}
                          className="w-8 h-8 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 inline-flex items-center justify-center text-zinc-700 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Transaction · ${selectedTx.invoiceNo || selectedTx.id}` : 'Transaction details'}
        maxWidth="max-w-lg"
        footer={
          selectedTx && (
            <>
              <Button variant="primary" size="sm" onClick={() => setPrintDoc(buildInvoiceDoc(selectedTx))}>
                <Printer className="w-3.5 h-3.5" /> Print invoice
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setSelectedTx(null)}>Close</Button>
            </>
          )
        }
      >
        {selectedTx && (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
              <div className="flex justify-between"><span>Customer:</span><strong>{selectedTx.customerName || 'Unknown'}</strong></div>
              <div className="flex justify-between"><span>Contact:</span><span>{selectedTx.customerPhone || selectedTx.customerEmail || '—'}</span></div>
              <div className="flex justify-between"><span>Payment code:</span><strong>{selectedTx.paymentCode || '—'}</strong></div>
              <div className="flex justify-between"><span>Method:</span><strong>{formatPaymentMethodLabel(selectedTx.paymentMethod)}</strong></div>
              <div className="flex justify-between items-center">
                <span>Status:</span>
                <Badge size="sm" status={normalizedStatus(selectedTx)}>{normalizedStatus(selectedTx)}</Badge>
              </div>
              <div className="flex justify-between"><span>Time:</span><span>{selectedTx.date ? formatDateTime(selectedTx.date) : '—'}</span></div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-zinc-200 space-y-1.5">
              <p className="font-bold text-zinc-900">{selectedTx.description}</p>
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatVnd(selectedTx.subtotal ?? selectedTx.amount)}</span>
              </div>
              {Number(selectedTx.discountAmount) > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Discount {selectedTx.voucherCode ? `(${selectedTx.voucherCode})` : ''}</span>
                  <span>-{formatVnd(selectedTx.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-zinc-900 pt-1.5 border-t border-zinc-100">
                <span>Total</span>
                <span className="text-brand-700">{formatVnd(selectedTx.amount)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <PrintableInvoiceModal isOpen={!!printDoc} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );  
};

export default AdminReconciliationPage;