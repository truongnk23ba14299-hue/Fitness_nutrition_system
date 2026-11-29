import React, { useCallback, useEffect, useState } from 'react';
import { Sparkles, Scale, RefreshCw, BadgeCheck, Inbox } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { paymentService } from '../../services/paymentService';
import { getApiErrorMessage } from '../../services/api';
import { formatDateTime } from '../../utils/dateUtils';
import { bankTxStatus, formatVnd } from '../../utils/bankTransactionLabels';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';

const FILTERS = [
  { id: 'ACTION', label: 'Irregular' },
  { id: 'DUPLICATE', label: 'Duplicate transfer' },
  { id: 'LATE', label: 'Late transfer' },
  { id: 'UNDERPAID', label: 'Underpaid' },
  { id: 'OVERPAID', label: 'Overpaid' },
  { id: 'UNMATCHED', label: 'Wrong reference' },
  { id: 'REACTIVATED', label: 'Reactivated' },
  { id: 'REFUNDED', label: 'Refunded' },
  { id: 'ALL', label: 'All transactions' },
];

const REF_LABEL = { ORDER: 'Orders', ENROLLMENT: 'Packages', POS: 'Point of sale' };

export const AdminReconciliationPage = () => {
  const { showToast } = useToast();
  const [filter, setFilter] = useState('ACTION');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(null); // { tx, action }
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await paymentService.getBankTransactions(filter));
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load transactions.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openReactivate = (tx) => {
    setResolving({ tx, action: 'REACTIVATED' });
    setNote('');
  };

  const openRefund = (tx) => {
    setResolving({ tx, action: 'REFUNDED' });
    setNote('');
  };

  const submitResolve = async () => {
    if (!resolving) return;
    setSaving(true);
    try {
      await paymentService.resolveBankTransaction(resolving.tx.id, resolving.action, note.trim() || null);
      showToast(
        resolving.action === 'REFUNDED'
          ? 'Transaction marked as refunded.'
          : 'Package reactivated for the customer.',
        'success'
      );
      setResolving(null);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t process the transaction.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const canReactivate = (tx) =>
    tx.status === 'LATE' && (tx.refType === 'ENROLLMENT' || tx.refType === 'POS');

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="mb-1">
        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-rose-700" />
            <span>SePay reconciliation · refunds</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight flex items-center gap-3">
            <Scale className="w-8 h-8 text-rose-700" /> Bank transaction reconciliation
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-2xl leading-relaxed">
            Every incoming payment is recorded. Duplicate, late, underpaid, overpaid or wrong-reference
            transfers are flagged to Admin/front desk to follow up with the customer. Packages paid late can be reactivated here.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`shrink-0 text-xs font-bold px-3.5 py-2 rounded-full border cursor-pointer transition-colors ${
              filter === f.id ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            {f.label}
          </button>
        ))}
        <button
          type="button"
          onClick={load}
          className="ml-auto shrink-0 inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-full text-zinc-600 hover:bg-zinc-100 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Reload
        </button>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={filter === 'ACTION' ? 'Nothing needs attention' : 'No transactions'}
          description="Irregular incoming payments from the SePay webhook will show up here."
        />
      ) : (
        <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 text-zinc-500 uppercase tracking-wider text-xs">
              <tr>
                <th className="text-left px-4 py-3">Time</th>
                <th className="text-left px-4 py-3">Code / transfer note</th>
                <th className="text-left px-4 py-3">Customer</th>
                <th className="text-right px-4 py-3">Received</th>
                <th className="text-right px-4 py-3">Excess / to resolve</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Resolve</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((tx) => {
                const st = bankTxStatus(tx.status);
                const detected = tx.detectedStatus !== tx.status ? bankTxStatus(tx.detectedStatus) : null;
                return (
                  <tr key={tx.id} className="align-top hover:bg-zinc-50/60">
                    <td className="px-4 py-3 whitespace-nowrap text-zinc-600">{formatDateTime(tx.createdAt)}</td>
                    <td className="px-4 py-3 max-w-[240px]">
                      <div className="font-bold text-zinc-900">{tx.paymentCode || '—'}</div>
                      {tx.refType && (
                        <div className="text-xs text-zinc-500">
                          {REF_LABEL[tx.refType] || tx.refType} #{tx.refId} · payment {tx.paymentStatus}
                          {tx.paymentAmount != null && ` · needs ${formatVnd(tx.paymentAmount)}`}
                        </div>
                      )}
                      <div className="text-xs text-zinc-500 truncate" title={tx.content}>
                        "{tx.content || ''}"
                      </div>
                      <div className="text-xs text-zinc-500">Transaction: {tx.gatewayTransactionId || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-800">{tx.customerName || 'Unknown'}</div>
                      <div className="text-xs text-zinc-500">{tx.customerPhone || tx.customerEmail || ''}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-zinc-900 whitespace-nowrap">{formatVnd(tx.amount)}</td>
                    <td className="px-4 py-3 text-right font-bold whitespace-nowrap text-rose-700">
                      {tx.refundAmount != null ? formatVnd(tx.refundAmount) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full border ${st.cls}`}>
                        {st.label}
                      </span>
                      {detected && <div className="text-xs text-zinc-500 mt-1">Detected: {detected.label}</div>}
                      {tx.resolvedByName && (
                        <div className="text-xs text-zinc-500 mt-1">
                          {tx.resolvedByName} · {formatDateTime(tx.resolvedAt)}
                        </div>
                      )}
                      {tx.note && <div className="text-xs text-zinc-500 mt-0.5 italic">"{tx.note}"</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {tx.needsAction ? (
                        <div className="flex flex-col items-end gap-1.5">
                          {canReactivate(tx) && (
                            <button
                              type="button"
                              onClick={() => openReactivate(tx)}
                              className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-green-50 text-green-800 border border-green-200 hover:bg-green-100 cursor-pointer whitespace-nowrap"
                            >
                              <BadgeCheck className="w-3.5 h-3.5" /> Reactivate package
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openRefund(tx)}
                            className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 cursor-pointer whitespace-nowrap"
                          >
                            Refunded
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={Boolean(resolving)}
        onClose={() => !saving && setResolving(null)}
        title={resolving?.action === 'REFUNDED' ? 'Confirm refund' : 'Reactivate package'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolving(null)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submitResolve} disabled={saving}>
              {saving ? 'Saving...' : 'Confirm'}
            </Button>
          </>
        }
      >
        {resolving && (
          <div className="space-y-3 text-sm text-zinc-700">
            {resolving.action === 'REFUNDED' ? (
              <p>
                Confirm refund of{' '}
                <strong>{formatVnd(resolving.tx.refundAmount ?? resolving.tx.amount)}</strong> for transaction{' '}
                <strong>{resolving.tx.paymentCode || resolving.tx.gatewayTransactionId || `#${resolving.tx.id}`}</strong>.
              </p>
            ) : (
              <p>
                Record <strong>{formatVnd(resolving.tx.amount)}</strong> for code{' '}
                <strong>{resolving.tx.paymentCode}</strong> and reactivate the customer’s package.
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Note (contact person, what was discussed...)
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                className="w-full bg-white text-sm rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminReconciliationPage;
