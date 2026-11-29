import React, { useState, useEffect, useCallback } from 'react';
import { Save, Sparkles, Ticket, Plus, Trash2, Power } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { adminService } from '../../services/adminService';
import { voucherService } from '../../services/voucherService';
import { getApiErrorMessage } from '../../services/api';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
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

  // Voucher Management State
  const [vouchers, setVouchers] = useState([]);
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
      const refreshed = await voucherService.getAllAdminVouchers();
      setVouchers(refreshed);
      showToast(`Updated status for code ${voucher.code}!`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update the voucher status.'), 'error');
    } finally {
      setBusyVoucherId(null);
    }
  };

  const handleDeleteVoucher = async (voucher) => {
    if (!await confirm(`Delete voucher "${voucher.code}"?`)) return;
    setBusyVoucherId(voucher.id);
    try {
      await voucherService.deleteVoucher(voucher.id);
      const refreshed = await voucherService.getAllAdminVouchers();
      setVouchers(refreshed);
      showToast(`Deleted voucher ${voucher.code}!`, 'info');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the voucher (it may already be used in an order).'), 'error');
    } finally {
      setBusyVoucherId(null);
    }
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Slate & Titanium Cấu Hình */}
      <div className="mb-1">

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-cyan-700" />
            <span>System administration &amp; operating rules</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Settings &amp;{' '}
            <span className="text-brand-700">
              system parameters
            </span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Configure club settings via <code className="font-mono">/api/admin/settings</code> and manage voucher campaigns synced with the server.
          </p>
        </div>
      </div>

      {/* System Settings Card */}
      <Card className="p-6 sm:p-8 space-y-6 border-zinc-200/90">
        <form onSubmit={handleSave} className="space-y-5">
          <h3 className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-2">
            Gym details
          </h3>

          <Input
            label="Gym brand name *"
            value={gymName}
            onChange={(e) => setGymName(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Hotline *"
              value={hotline}
              onChange={(e) => setHotline(e.target.value)}
              required
            />
            <Input
              label="Main address *"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </div>

          <h3 className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-2 pt-2">
            Policies &amp; operating rules
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="PT cancellation notice (hours) *"
              type="number"
              min="0"
              value={cancelHoursLimit}
              onChange={(e) => setCancelHoursLimit(e.target.value)}
              required
            />
            <Input
              label="Day pass price (VND) *"
              type="number"
              min="0"
              value={dailyPassPrice}
              onChange={(e) => setDailyPassPrice(e.target.value)}
              required
            />
            <Input
              label="Default max classes per PT *"
              type="number"
              min="1"
              max="50"
              value={defaultMaxClasses}
              onChange={(e) => setDefaultMaxClasses(e.target.value)}
              required
            />
          </div>

          <div className="p-4 bg-zinc-50 rounded-xl border border-zinc-200/80 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-zinc-800 block">PT booking approval policy</span>
              <span className="text-xs text-zinc-500">
                PT class requests start as PENDING and require confirmation by the trainer or front desk
              </span>
            </div>
            <input
              type="checkbox"
              checked={autoApproveBookings}
              onChange={(e) => setAutoApproveBookings(e.target.checked)}
              className="w-4 h-4 text-brand-600 rounded border-zinc-300 focus:ring-brand-500/30 cursor-pointer"
            />
          </div>

          <Button type="submit" variant="emerald" size="lg" isLoading={savingSettings} className="w-full font-extrabold">
            <Save className="w-4 h-4" /> Save system settings
          </Button>
        </form>
      </Card>

      {/* Voucher & Promo Code Management Card */}
      <Card className="p-6 sm:p-8 space-y-6 border-zinc-200/90">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-green-100 text-green-700 flex items-center justify-center">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-zinc-900">
                Vouchers (promotional codes)
              </h3>
              <p className="text-xs text-zinc-500">
                Applies at package checkout, the supplement cart and the front-desk POS
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-green-50 text-green-700 border border-green-200 text-xs font-bold">
            {vouchers.length} codes
          </span>
        </div>

        {/* Create New Voucher Form */}
        <form
          onSubmit={handleAddVoucher}
          className="p-4 sm:p-5 rounded-2xl bg-zinc-50/90 border border-zinc-200/90 space-y-4"
        >
          <div className="text-xs font-extrabold text-zinc-800 uppercase tracking-wider">
            + Issue a new voucher
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Code *"
              placeholder="VD: SUMMER20"
              value={newVoucher.code}
              onChange={(e) => setNewVoucher({ ...newVoucher, code: e.target.value.toUpperCase() })}
              required
            />
            <div className="sm:col-span-2">
              <Input
                label="Campaign name *"
                placeholder="e.g. Summer 20% off packages"
                value={newVoucher.title}
                onChange={(e) => setNewVoucher({ ...newVoucher, title: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Discount type
              </label>
              <select
                value={newVoucher.discountType}
                onChange={(e) => setNewVoucher({ ...newVoucher, discountType: e.target.value })}
                className="w-full bg-white text-zinc-900 text-sm rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:border-brand-500"
              >
                <option value="PERCENT">Theo %</option>
                <option value="FIXED">Fixed amount</option>
              </select>
            </div>

            <Input
              label={newVoucher.discountType === 'PERCENT' ? 'Discount (%) *' : 'Discount amount (₫) *'}
              type="number"
              min="1"
              value={newVoucher.discountValue}
              onChange={(e) => setNewVoucher({ ...newVoucher, discountValue: e.target.value })}
              required
            />

            {newVoucher.discountType === 'PERCENT' ? (
              <Input
                label="Max discount (₫)"
                type="number"
                min="0"
                value={newVoucher.maxDiscount}
                onChange={(e) => setNewVoucher({ ...newVoucher, maxDiscount: e.target.value })}
              />
            ) : (
              <Input
                label="Quantity issued *"
                type="number"
                min="1"
                value={newVoucher.quantity}
                onChange={(e) => setNewVoucher({ ...newVoucher, quantity: e.target.value })}
                required
              />
            )}

            <Input
              label="Minimum order (₫)"
              type="number"
              min="0"
              value={newVoucher.minOrderValue}
              onChange={(e) => setNewVoucher({ ...newVoucher, minOrderValue: e.target.value })}
            />

            {newVoucher.discountType === 'PERCENT' && (
              <Input
                label="Quantity issued *"
                type="number"
                min="1"
                value={newVoucher.quantity}
                onChange={(e) => setNewVoucher({ ...newVoucher, quantity: e.target.value })}
                required
              />
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Applies to
              </label>
              <select
                value={newVoucher.scope}
                onChange={(e) => setNewVoucher({ ...newVoucher, scope: e.target.value })}
                className="w-full bg-white text-zinc-900 text-sm rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:border-brand-500"
              >
                <option value="ALL">All services</option>
                <option value="PACKAGE">Packages only</option>
                <option value="PRODUCT">Products only</option>
              </select>
            </div>

            <Input
              label="Expiry date *"
              type="date"
              value={newVoucher.expiryDate}
              onChange={(e) => setNewVoucher({ ...newVoucher, expiryDate: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="emerald" size="sm" isLoading={creatingVoucher} className="font-bold">
              <Plus className="w-4 h-4" /> Add voucher
            </Button>
          </div>
        </form>

        {/* Existing Vouchers Table */}
        {vouchers.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-500">No vouchers yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                  <th className="pb-3">Code</th>
                  <th className="pb-3">Campaign</th>
                  <th className="pb-3">Discount</th>
                  <th className="pb-3">Min. order</th>
                  <th className="pb-3">Uses</th>
                  <th className="pb-3">Scope</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                {vouchers.map((v) => {
                  const active = v.active ?? v.isActive;
                  return (
                    <tr key={v.id} className="hover:bg-zinc-50/70">
                      <td className="py-3 font-extrabold text-zinc-900 whitespace-nowrap">{v.code}</td>
                      <td className="py-3 font-semibold text-zinc-900">{v.title}</td>
                      <td className="py-3 font-bold text-zinc-900 whitespace-nowrap">
                        {v.discountType === 'PERCENT'
                          ? `${v.discountValue}%${v.maxDiscount ? ` (max ${formatPrice(v.maxDiscount)})` : ''}`
                          : formatPrice(v.discountValue)}
                      </td>
                      <td className="py-3 whitespace-nowrap">{formatPrice(v.minOrderValue)}</td>
                      <td className="py-3 whitespace-nowrap">
                        {v.usedCount ?? 0}/{v.quantity ?? '—'}
                      </td>
                      <td className="py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-xs font-semibold">
                          {v.scope === 'PACKAGE'
                            ? 'Packages'
                            : v.scope === 'PRODUCT'
                            ? 'Products'
                            : 'Everything'}
                        </span>
                      </td>
                      <td className="py-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            active
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                          }`}
                        >
                          {active ? 'On' : 'Paused'}
                        </span>
                      </td>
                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyVoucherId === v.id}
                          onClick={() => handleToggleVoucher(v)}
                          className="p-1.5 rounded-lg bg-zinc-100 hover:bg-green-50 text-zinc-600 hover:text-brand-700 cursor-pointer disabled:opacity-50"
                          title={active ? 'Pause code' : 'Reactivate'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyVoucherId === v.id}
                          onClick={() => handleDeleteVoucher(v)}
                          className="p-1.5 rounded-lg bg-zinc-100 hover:bg-rose-50 text-zinc-600 hover:text-rose-600 cursor-pointer disabled:opacity-50"
                          title="Delete code"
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
  );
};

export default AdminSettingsPage;
