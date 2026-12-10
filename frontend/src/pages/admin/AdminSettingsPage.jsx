import React, { useState, useEffect, useCallback } from 'react';
import { Save, Ticket, Plus, Trash2, Power } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { adminService } from '../../services/adminService';
import { voucherService } from '../../services/voucherService';
import { getApiErrorMessage } from '../../services/api';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';

const EMPTY_VOUCHER = {
  code: '',
  title: '',
  discountType: 'PERCENT',
  discountValue: '10',
  maxDiscount: '200000',
  minOrderValue: '500000',
  quantity: '100',
  scope: 'ALL',
  expiryDate: '2027-12-31',
};

export const AdminSettingsPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [gymName, setGymName] = useState('');
  const [address, setAddress] = useState('');
  const [hotline, setHotline] = useState('');
  const [cancelHoursLimit, setCancelHoursLimit] = useState('4');
  const [dailyPassPrice, setDailyPassPrice] = useState('50000');
  const [defaultMaxClasses, setDefaultMaxClasses] = useState('5');
  const [autoApproveBookings, setAutoApproveBookings] = useState(false);

  const [vouchers, setVouchers] = useState([]);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [newVoucher, setNewVoucher] = useState(EMPTY_VOUCHER);
  const [creatingVoucher, setCreatingVoucher] = useState(false);
  const [busyVoucherId, setBusyVoucherId] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, voucherRes] = await Promise.allSettled([
        adminService.getSettings(),
        voucherService.getAllAdminVouchers(),
      ]);

      if (settingsRes.status === 'fulfilled') {
        const s = settingsRes.value || {};
        setGymName(s.gym_name || '');
        setAddress(s.address || '');
        setHotline(s.hotline || '');
        setCancelHoursLimit(s.cancel_hours_limit || '4');
        setDailyPassPrice(s.daily_pass_price || '50000');
        setDefaultMaxClasses(s.default_trainer_max_classes || '5');
        setAutoApproveBookings(String(s.auto_approve_bookings ?? 'false').toLowerCase() === 'true');
      } else {
        showToast(getApiErrorMessage(settingsRes.reason, 'Couldn’t load system settings.'), 'error');
      }

      if (voucherRes.status === 'fulfilled') {
        setVouchers(voucherRes.value);
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await adminService.updateSettings({
        gym_name: gymName.trim(),
        address: address.trim(),
        hotline: hotline.trim(),
        cancel_hours_limit: String(cancelHoursLimit || '4'),
        daily_pass_price: String(dailyPassPrice || '50000'),
        default_trainer_max_classes: String(defaultMaxClasses || '5'),
        auto_approve_bookings: String(autoApproveBookings),
      });
      setGymName(updated.gym_name || gymName);
      setAddress(updated.address || address);
      setHotline(updated.hotline || hotline);
      setCancelHoursLimit(updated.cancel_hours_limit || cancelHoursLimit);
      setDailyPassPrice(updated.daily_pass_price || dailyPassPrice);
      setDefaultMaxClasses(updated.default_trainer_max_classes || defaultMaxClasses);
      setAutoApproveBookings(String(updated.auto_approve_bookings ?? autoApproveBookings).toLowerCase() === 'true');
      showToast('System settings saved.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save system settings.'), 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddVoucher = async (e) => {
    e.preventDefault();
    if (!newVoucher.code.trim() || !newVoucher.title.trim()) {
      showToast('Enter a code and a campaign name.', 'warning');
      return;
    }
    setCreatingVoucher(true);
    try {
      await voucherService.createVoucher(newVoucher);
      const refreshed = await voucherService.getAllAdminVouchers();
      setVouchers(refreshed);
      setNewVoucher(EMPTY_VOUCHER);
      setVoucherModalOpen(false);
      showToast('New voucher issued.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t create the voucher.'), 'error');
    } finally {
      setCreatingVoucher(false);
    }
  };

  const handleToggleVoucher = async (voucher) => {
    setBusyVoucherId(voucher.id);
    try {
      await voucherService.toggleVoucherActive(voucher);
      setVouchers(await voucherService.getAllAdminVouchers());
      showToast(`Updated status for ${voucher.code}!`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update voucher status.'), 'error');
    } finally {
      setBusyVoucherId(null);
    }
  };

  const handleDeleteVoucher = async (voucher) => {
    if (!await confirm(`Delete voucher "${voucher.code}"?`)) return;
    setBusyVoucherId(voucher.id);
    try {
      await voucherService.deleteVoucher(voucher.id);
      setVouchers(await voucherService.getAllAdminVouchers());
      showToast(`Deleted voucher ${voucher.code}!`, 'info');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete voucher (may already be used).'), 'error');
    } finally {
      setBusyVoucherId(null);
    }
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-3">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-900">
            Settings &amp; <span className="text-brand-700">system parameters</span>
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-700 text-[11px] font-bold">
            {vouchers.length} vouchers
          </span>
        </div>
        <Button variant="primary" size="sm" onClick={() => setVoucherModalOpen(true)}>
          <Plus className="w-3.5 h-3.5" /> New voucher
        </Button>
      </div>

      {/* 2-Column Side-by-Side Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Left (5/12): System Settings */}
        <Card className="lg:col-span-5 p-4 border-zinc-200/90 flex flex-col justify-between">
          <form onSubmit={handleSave} className="space-y-3">
            <h3 className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-2">
              Club &amp; operating rules
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Input label="Gym name *" value={gymName} onChange={(e) => setGymName(e.target.value)} required />
              <Input label="Hotline *" value={hotline} onChange={(e) => setHotline(e.target.value)} required />
            </div>

            <Input label="Main address *" value={address} onChange={(e) => setAddress(e.target.value)} required />

            <div className="grid grid-cols-3 gap-2.5">
              <Input label="Cancel (h) *" type="number" min="0" value={cancelHoursLimit} onChange={(e) => setCancelHoursLimit(e.target.value)} required />
              <Input label="Day pass (₫) *" type="number" min="0" value={dailyPassPrice} onChange={(e) => setDailyPassPrice(e.target.value)} required />
              <Input label="Max PT cls *" type="number" min="1" max="50" value={defaultMaxClasses} onChange={(e) => setDefaultMaxClasses(e.target.value)} required />
            </div>

            <label className="p-2.5 bg-zinc-50 rounded-xl border border-zinc-200/80 flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-zinc-800 block">Auto-approve PT bookings</span>
                <span className="text-[11px] text-zinc-500">Off = requests start PENDING for PT/staff review</span>
              </div>
              <input
                type="checkbox"
                checked={autoApproveBookings}
                onChange={(e) => setAutoApproveBookings(e.target.checked)}
                className="w-4 h-4 text-brand-600 rounded border-zinc-300 shrink-0"
              />
            </label>

            <Button type="submit" variant="emerald" size="sm" isLoading={savingSettings} className="w-full font-bold">
              <Save className="w-3.5 h-3.5" /> Save system settings
            </Button>
          </form>
        </Card>

        {/* Right (7/12): Vouchers Table */}
        <Card className="lg:col-span-7 p-4 border-zinc-200/90 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-green-100 text-green-700 flex items-center justify-center">
                <Ticket className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Vouchers</h3>
                <p className="text-[11px] text-zinc-500">Checkout, cart &amp; desk POS codes</p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200 text-xs font-bold">
              {vouchers.length} codes
            </span>
          </div>

          {vouchers.length === 0 ? (
            <p className="py-12 text-center text-xs text-zinc-500">No vouchers yet. Click "New voucher" to add one.</p>
          ) : (
            <div className="overflow-x-auto max-h-[365px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-2">Code</th>
                    <th className="pb-2">Discount</th>
                    <th className="pb-2">Uses</th>
                    <th className="pb-2">Scope</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {vouchers.map((v) => {
                    const active = v.active ?? v.isActive;
                    return (
                      <tr key={v.id} className="hover:bg-zinc-50/70">
                        <td className="py-2 pr-2">
                          <span className="font-extrabold text-zinc-900 block">{v.code}</span>
                          <span className="text-[11px] text-zinc-500 max-w-[140px] truncate block" title={v.title}>{v.title}</span>
                        </td>
                        <td className="py-2 pr-2 font-bold text-zinc-900 whitespace-nowrap">
                          {v.discountType === 'PERCENT' ? `${v.discountValue}%` : formatPrice(v.discountValue)}
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap">{v.usedCount ?? 0}/{v.quantity ?? '—'}</td>
                        <td className="py-2 pr-2 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-[11px] font-semibold">
                            {v.scope === 'PACKAGE' ? 'Packages' : v.scope === 'PRODUCT' ? 'Products' : 'All'}
                          </span>
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${active ? 'bg-green-50 text-green-700 border-green-200' : 'bg-zinc-100 text-zinc-600 border-zinc-200'}`}>
                            {active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-2 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={busyVoucherId === v.id}
                            onClick={() => handleToggleVoucher(v)}
                            className="p-1.5 rounded-lg bg-zinc-100 hover:bg-green-50 text-zinc-600 hover:text-brand-700 cursor-pointer disabled:opacity-50"
                            title={active ? 'Set Inactive' : 'Set Active'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyVoucherId === v.id}
                            onClick={() => handleDeleteVoucher(v)}
                            className="p-1.5 rounded-lg bg-zinc-100 hover:bg-rose-50 text-zinc-600 hover:text-rose-600 cursor-pointer disabled:opacity-50"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Modal Add Voucher */}
      <Modal isOpen={voucherModalOpen} onClose={() => setVoucherModalOpen(false)} title="Issue a new voucher" maxWidth="max-w-lg">
        <form onSubmit={handleAddVoucher} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input label="Code *" placeholder="SUMMER20" value={newVoucher.code} onChange={(e) => setNewVoucher({ ...newVoucher, code: e.target.value.toUpperCase() })} required />
            <div className="sm:col-span-2">
              <Input label="Campaign name *" placeholder="Summer 20% off" value={newVoucher.title} onChange={(e) => setNewVoucher({ ...newVoucher, title: e.target.value })} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Discount type</label>
              <select
                value={newVoucher.discountType}
                onChange={(e) => setNewVoucher({ ...newVoucher, discountType: e.target.value })}
                className="w-full bg-white text-zinc-900 text-xs rounded-xl border border-zinc-200 px-3 py-2.5 outline-none"
              >
                <option value="PERCENT">Percent (%)</option>
                <option value="FIXED">Fixed amount (₫)</option>
              </select>
            </div>
            <Input
              label={newVoucher.discountType === 'PERCENT' ? 'Value (%) *' : 'Value (₫) *'}
              type="number"
              min="1"
              value={newVoucher.discountValue}
              onChange={(e) => setNewVoucher({ ...newVoucher, discountValue: e.target.value })}
              required
            />
            {newVoucher.discountType === 'PERCENT' && (
              <Input label="Max discount (₫)" type="number" min="0" value={newVoucher.maxDiscount} onChange={(e) => setNewVoucher({ ...newVoucher, maxDiscount: e.target.value })} />
            )}
            <Input label="Min order (₫)" type="number" min="0" value={newVoucher.minOrderValue} onChange={(e) => setNewVoucher({ ...newVoucher, minOrderValue: e.target.value })} />
            <Input label="Quantity *" type="number" min="1" value={newVoucher.quantity} onChange={(e) => setNewVoucher({ ...newVoucher, quantity: e.target.value })} required />
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Scope</label>
              <select
                value={newVoucher.scope}
                onChange={(e) => setNewVoucher({ ...newVoucher, scope: e.target.value })}
                className="w-full bg-white text-zinc-900 text-xs rounded-xl border border-zinc-200 px-3 py-2.5 outline-none"
              >
                <option value="ALL">All services</option>
                <option value="PACKAGE">Packages only</option>
                <option value="PRODUCT">Products only</option>
              </select>
            </div>
            <Input label="Expiry date *" type="date" value={newVoucher.expiryDate} onChange={(e) => setNewVoucher({ ...newVoucher, expiryDate: e.target.value })} required />
          </div>
          <Button type="submit" variant="emerald" size="md" isLoading={creatingVoucher} className="w-full font-bold">
            <Plus className="w-4 h-4" /> Add voucher
          </Button>
        </form>
      </Modal>
    </div>
  );
};

export default AdminSettingsPage;