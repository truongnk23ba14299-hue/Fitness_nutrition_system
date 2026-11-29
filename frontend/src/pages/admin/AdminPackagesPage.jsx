import React, { useState, useEffect, useCallback } from 'react';
import { Package, Plus, Edit, Trash2, Sparkles } from 'lucide-react';
import { packageService } from '../../services/packageService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ImageUpload from '../../components/common/ImageUpload';

const EMPTY_FORM = {
  title: '',
  price: 500000,
  durationMonths: 1,
  description: '',
  benefits: '',
  scheduleDetails: '05:30 to 21:30 every day',
  imageUrl: '',
  isActive: true,
};

export const AdminPackagesPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const data = await packageService.adminGetAllPackages();
      setPackages(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load packages.'), 'error');
      setPackages([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const handleOpenAdd = () => {
    setEditingPkg(null);
    setFormData(EMPTY_FORM);
    setModalOpen(true);
  };

  const handleOpenEdit = (p) => {
    setEditingPkg(p);
    setFormData({
      title: p.title || '',
      price: Number(p.price) || 0,
      durationMonths: Number(p.durationMonths) || 1,
      description: p.description || '',
      benefits: p.benefits || '',
      scheduleDetails: p.scheduleDetails || p.schedule || '',
      imageUrl: p.imageUrl || '',
      isActive: p.isActive !== undefined ? Boolean(p.isActive) : true,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      showToast('Enter a package name.', 'warning');
      return;
    }
    if (Number(formData.price) <= 0 || Number(formData.durationMonths) <= 0) {
      showToast('Price and duration must be greater than 0.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        title: formData.title.trim(),
        price: Number(formData.price),
        durationMonths: Number(formData.durationMonths),
      };
      if (editingPkg) {
        await packageService.adminUpdatePackage(editingPkg.id, payload);
        showToast('Package updated.', 'success');
      } else {
        await packageService.adminCreatePackage(payload);
        showToast('Package created.', 'success');
      }
      setModalOpen(false);
      await loadPackages();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the package.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (pkg) => {
    if (!await confirm(`Hide / stop selling package "${pkg.title}"?`)) return;
    try {
      await packageService.adminDeletePackage(pkg.id);
      showToast('Package hidden from sale.', 'info');
      await loadPackages();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the package.'), 'error');
    }
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading && packages.length === 0) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs sm:text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700 shrink-0" />
              <span>FitLife membership packages</span>
            </div>
            <h2 className="text-xl sm:text-4xl font-semibold tracking-tight leading-tight text-zinc-900">
              Manage <span className="text-brand-700">Gym packages</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Set list prices, durations, schedules and benefits, and turn packages on or off for sale.
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-brand-500 text-zinc-950 font-semibold text-sm shadow-[0_0_25px_rgba(16,185,129,0.45)] border border-green-200 transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add package</span>
            </button>
          </div>
        </div>
      </div>

      {packages.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Package}
            title="No packages yet"
            description="Click 'Add package' to create your first membership package."
            actionLabel="Add package"
            onAction={handleOpenAdd}
          />
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {packages.map((p) => (
              <Card key={p.id} className="p-4 space-y-3 border-zinc-200/90">
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-xl bg-zinc-100 ring-1 ring-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-6 h-6 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-zinc-900 text-sm leading-snug line-clamp-2">{p.title}</span>
                      <Badge size="sm" status={p.isActive !== false ? 'ACTIVE' : 'LOCKED'}>
                        {p.isActive !== false ? 'On sale' : 'Hidden'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm font-extrabold text-zinc-900">{formatPrice(p.price)}</span>
                      <span className="text-xs font-semibold text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md">
                        {p.durationMonths} months
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                  {p.benefits || p.description || 'Full gym access'}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
                  <Button variant="secondary" size="sm" onClick={() => handleOpenEdit(p)} className="w-full py-2">
                    <Edit className="w-3.5 h-3.5" /> Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full py-2 text-rose-700 bg-rose-50/50 hover:bg-rose-100"
                    onClick={() => handleDelete(p)}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hide package
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3">Packages</th>
                    <th className="pb-3">Term</th>
                    <th className="pb-3">Price</th>
                    <th className="pb-3">Benefits</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {packages.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-50/50">
                      <td className="py-3.5 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-zinc-100 ring-1 ring-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-5 h-5 text-zinc-400" />
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-zinc-900 block">{p.title}</span>
                          <span className="text-xs text-zinc-500 max-w-[220px] truncate block">{p.description}</span>
                        </div>
                      </td>
                      <td className="py-3.5 font-bold text-zinc-800">{p.durationMonths} months</td>
                      <td className="py-3.5 font-extrabold text-zinc-900">{formatPrice(p.price)}</td>
                      <td className="py-3.5 max-w-[200px] truncate text-zinc-500">{p.benefits || '—'}</td>
                      <td className="py-3.5">
                        <Badge size="sm" status={p.isActive !== false ? 'ACTIVE' : 'LOCKED'}>
                          {p.isActive !== false ? 'On sale' : 'Hidden'}
                        </Badge>
                      </td>
                      <td className="py-3.5 text-right space-x-2">
                        <Button variant="secondary" size="sm" onClick={() => handleOpenEdit(p)}>
                          <Edit className="w-3.5 h-3.5" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-700 hover:bg-rose-50"
                          onClick={() => handleDelete(p)}
                          title="Hide package"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Modal Add / Edit */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingPkg ? 'Edit package' : 'Create a new package'}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Package name *"
              placeholder="e.g. Standard Gym (1 month)"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Price (VND) *"
                type="number"
                min="1000"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                required
              />
              <Input
                label="Duration (months) *"
                type="number"
                min="1"
                value={formData.durationMonths}
                onChange={(e) => setFormData({ ...formData, durationMonths: Number(e.target.value) })}
                required
              />
            </div>
            <Input
              label="Main benefits"
              placeholder="Free locker, drinking water, showers..."
              value={formData.benefits}
              onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
            />
            <Input
              label="Schedule & hours"
              placeholder="05:30 to 21:30 every day"
              value={formData.scheduleDetails}
              onChange={(e) => setFormData({ ...formData, scheduleDetails: e.target.value })}
            />
            <ImageUpload
              label="Cover image"
              value={formData.imageUrl}
              onChange={(newUrl) => setFormData({ ...formData, imageUrl: newUrl })}
              helperText="Upload a package image from your computer or phone"
              aspectRatio="aspect-video"
            />
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Package description
              </label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="rounded border-zinc-300 text-brand-700 focus:ring-brand-500/30"
              />
              <span>Show this package to members</span>
            </label>

            <Button type="submit" variant="primary" isLoading={saving} className="w-full">
              Save package
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default AdminPackagesPage;
