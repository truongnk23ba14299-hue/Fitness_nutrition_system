import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Package,
  Plus,
  Sparkles,
  Search,
  Eye,
  Trash2,
  Pencil,
  Save,
  X,
} from 'lucide-react';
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
  durationDays: '',
  ptSessions: 0,
  description: '',
  benefits: '',
  scheduleDetails: '05:30 to 21:30 every day',
  imageUrl: '',
  isActive: true,
};

const toFormData = (p = {}) => ({
  title: p.title || '',
  price: Number(p.price) || 0,
  durationMonths: Number(p.durationMonths ?? 1),
  durationDays: p.durationDays ?? '',
  ptSessions: Number(p.ptSessions ?? 0),
  description: p.description || '',
  benefits: p.benefits || '',
  scheduleDetails: p.scheduleDetails || p.schedule || '',
  imageUrl: p.imageUrl || '',
  isActive: p.isActive !== undefined ? Boolean(p.isActive) : true,
});

const formatShortBenefits = (text = '') => {
  const raw = String(text || '').trim();
  if (!raw) return '—';
  const parts = raw
    .split(/[,\n|;•]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const firstTwo = parts.slice(0, 2).join(', ');
  const shortText = firstTwo.length > 32 ? `${firstTwo.slice(0, 32).trim()}…` : firstTwo;
  return parts.length > 2 ? `${shortText} (+${parts.length - 2})` : shortText;
};

const IconActionButton = ({ icon: Icon, label, variant = 'neutral', disabled = false, tooltipBottom = false, onClick }) => {
  const styles = {
    neutral: 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900',
    primary: 'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100',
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

export const AdminPackagesPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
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

  const filteredPackages = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return packages.filter((p) => {
      const active = p.isActive !== false;
      if (statusFilter === 'ACTIVE' && !active) return false;
      if (statusFilter === 'INACTIVE' && active) return false;

      if (!kw) return true;
      return [p.title, p.description, p.benefits].some(
        (v) => v && String(v).toLowerCase().includes(kw)
      );
    });
  }, [packages, keyword, statusFilter]);

  const buildUpdatePayload = (pkg, overrides = {}) => ({
    title: pkg.title?.trim() || '',
    price: Number(pkg.price) || 0,
    durationMonths: Number(pkg.durationMonths ?? 1),
    durationDays: pkg.durationDays ? Number(pkg.durationDays) : null,
    ptSessions: Number(pkg.ptSessions ?? 0),
    description: pkg.description || '',
    benefits: pkg.benefits || '',
    scheduleDetails: pkg.scheduleDetails || pkg.schedule || '',
    imageUrl: pkg.imageUrl || '',
    isActive: pkg.isActive !== false,
    ...overrides,
  });

  const handleOpenAdd = () => {
    setSelectedPkg(null);
    setFormData(EMPTY_FORM);
    setIsEditing(true);
    setModalOpen(true);
  };

  const handleOpenDetails = (p) => {
    setSelectedPkg(p);
    setFormData(toFormData(p));
    setIsEditing(false);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!formData.title.trim()) {
      showToast('Enter a package name.', 'warning');
      return;
    }
    if (Number(formData.price) <= 0) {
      showToast('Price must be greater than 0.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        title: formData.title.trim(),
        price: Number(formData.price),
        durationMonths: Number(formData.durationMonths),
        durationDays: formData.durationDays === '' ? null : Number(formData.durationDays),
        ptSessions: Number(formData.ptSessions ?? 0),
      };
      if (selectedPkg) {
        const updated = await packageService.adminUpdatePackage(selectedPkg.id, payload);
        setSelectedPkg(updated);
        setIsEditing(false);
        showToast('Package updated.', 'success');
      } else {
        await packageService.adminCreatePackage(payload);
        setModalOpen(false);
        setIsEditing(false);
        showToast('Package created.', 'success');
      }
      await loadPackages();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the package.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusDropdown = async (pkg, nextActive) => {
    if ((pkg.isActive !== false) === nextActive) return;
    setBusyId(pkg.id);
    try {
      const updated = await packageService.adminUpdatePackage(
        pkg.id,
        buildUpdatePayload(pkg, { isActive: nextActive })
      );
      setSelectedPkg((prev) => (prev && prev.id === pkg.id ? updated : prev));
      showToast(`Set package "${pkg.title}" to ${nextActive ? 'Active' : 'Inactive'}.`, 'success');
      await loadPackages();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update package status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (pkg) => {
    const ok = await confirm({
      title: 'Delete package',
      message: `Are you sure you want to delete "${pkg.title}"? It will disappear from all pages.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;

    setBusyId(pkg.id);
    try {
      await packageService.adminDeletePackage(pkg.id);
      if (selectedPkg && selectedPkg.id === pkg.id) {
        setModalOpen(false);
        setSelectedPkg(null);
        setIsEditing(false);
      }
      setPackages((prev) => prev.filter((item) => item.id !== pkg.id));
      showToast(`Deleted package "${pkg.title}".`, 'success');
      await loadPackages();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the package.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  const formatTerm = (p) =>
    p.durationDays ? `${p.durationDays} day(s)` : `${p.durationMonths} month(s)`;

  if (loading && packages.length === 0) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>FitLife membership packages</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
            Manage <span className="text-brand-700">Gym packages</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl">
            Manage prices, durations, benefits and Active / Inactive status.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={handleOpenAdd}>
          <Plus className="w-4 h-4" /> Add package
        </Button>
      </div>

      {/* Auto Search + Status Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by package name or benefits..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'INACTIVE', label: 'Inactive' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
                statusFilter === f.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filteredPackages.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Package}
            title="No matching packages"
            description="Try a different search keyword or status filter."
          />
        </Card>
      ) : (
        <>
          {/* Mobile (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {filteredPackages.map((p) => {
              const active = p.isActive !== false;
              return (
                <Card key={p.id} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-zinc-900 text-sm block truncate">{p.title}</span>
                      <span className="text-xs text-zinc-500">
                        {formatPrice(p.price)} · {formatTerm(p)}
                      </span>
                      <span className="text-xs text-zinc-500 block truncate" title={p.benefits}>
                        {formatShortBenefits(p.benefits)}
                      </span>
                    </div>
                    <select
                      value={active ? 'ACTIVE' : 'INACTIVE'}
                      disabled={busyId === p.id}
                      onChange={(e) => handleStatusDropdown(p, e.target.value === 'ACTIVE')}
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold outline-none cursor-pointer ${
                        active ? 'bg-green-50 text-green-800 border-green-200' : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-1.5 pt-1 border-t border-zinc-100">
                    <IconActionButton icon={Eye} label="View details" onClick={() => handleOpenDetails(p)} />
                    <IconActionButton
                      icon={Trash2}
                      label="Delete package"
                      variant="danger"
                      disabled={busyId === p.id}
                      onClick={() => handleDelete(p)}
                    />
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop (>= md) */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3">Package</th>
                    <th className="pb-3">Term</th>
                    <th className="pb-3">Price</th>
                    <th className="pb-3">Benefits</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {filteredPackages.map((p, idx) => {
                    const active = p.isActive !== false;
                    return (
                      <tr key={p.id} className="hover:bg-zinc-50/50">
                        <td className="py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-zinc-100 ring-1 ring-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {p.imageUrl ? (
                                <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                              ) : (
                                <Package className="w-5 h-5 text-zinc-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-zinc-900 block max-w-[200px] truncate" title={p.title}>
                                {p.title}
                              </span>
                              <span className="text-xs text-zinc-500 max-w-[200px] truncate block">{p.description}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 font-bold text-zinc-800 whitespace-nowrap">{formatTerm(p)}</td>
                        <td className="py-3.5 font-extrabold text-zinc-900 whitespace-nowrap">{formatPrice(p.price)}</td>
                        <td className="py-3.5 max-w-[160px] truncate text-zinc-500" title={p.benefits}>
                          {formatShortBenefits(p.benefits)}
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <select
                            aria-label={`Status of ${p.title}`}
                            value={active ? 'ACTIVE' : 'INACTIVE'}
                            disabled={busyId === p.id}
                            onChange={(e) => handleStatusDropdown(p, e.target.value === 'ACTIVE')}
                            className={`rounded-full border px-2.5 py-1 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                              active
                                ? 'bg-green-50 text-green-800 border-green-200 hover:bg-green-100/70'
                                : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200/70'
                            }`}
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE">Inactive</option>
                          </select>
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <IconActionButton
                              icon={Eye}
                              label="View details"
                              tooltipBottom={idx === 0}
                              onClick={() => handleOpenDetails(p)}
                            />
                            <IconActionButton
                              icon={Trash2}
                              label="Delete package"
                              variant="danger"
                              disabled={busyId === p.id}
                              tooltipBottom={idx === 0}
                              onClick={() => handleDelete(p)}
                            />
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

      {/* Modal View Details / Add / Edit */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={handleCloseModal}
          title={!selectedPkg ? 'Create package' : isEditing ? `Edit package · #${selectedPkg.id}` : `Package details · #${selectedPkg.id}`}
          maxWidth="max-w-lg"
          footer={
            isEditing ? (
              <>
                <Button variant="secondary" size="sm" disabled={saving} onClick={() => (selectedPkg ? setIsEditing(false) : handleCloseModal())}>
                  <X className="w-3.5 h-3.5" /> Cancel
                </Button>
                <Button variant="primary" size="sm" isLoading={saving} onClick={handleSubmit}>
                  <Save className="w-3.5 h-3.5" /> Save package
                </Button>
              </>
            ) : (
              selectedPkg && (
                <>
                  <Button variant="primary" size="sm" onClick={() => { setFormData(toFormData(selectedPkg)); setIsEditing(true); }}>
                    <Pencil className="w-3.5 h-3.5" /> Edit package
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busyId === selectedPkg.id}
                    onClick={() => handleDelete(selectedPkg)}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleCloseModal}>Close</Button>
                </>
              )
            )
          }
        >
          {isEditing ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input label="Package name *" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required />
              <div className="grid grid-cols-3 gap-3">
                <Input label="Price (VND) *" type="number" min="1000" value={formData.price} onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })} required />
                <Input label="Months *" type="number" min="0" value={formData.durationMonths} onChange={(e) => setFormData({ ...formData, durationMonths: Number(e.target.value) })} required />
                <Input label="PT sessions" type="number" min="0" value={formData.ptSessions} onChange={(e) => setFormData({ ...formData, ptSessions: Number(e.target.value) })} />
              </div>
              <Input label="Main benefits" value={formData.benefits} onChange={(e) => setFormData({ ...formData, benefits: e.target.value })} />
              <Input label="Schedule & hours" value={formData.scheduleDetails} onChange={(e) => setFormData({ ...formData, scheduleDetails: e.target.value })} />
              <ImageUpload label="Cover image" value={formData.imageUrl} onChange={(newUrl) => setFormData({ ...formData, imageUrl: newUrl })} aspectRatio="aspect-video" />
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Package description</label>
                <textarea rows={3} value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500" />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                <input type="checkbox" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} className="rounded border-zinc-300 text-brand-700" />
                <span>Active (show for sale)</span>
              </label>
            </form>
          ) : (
            selectedPkg && (
              <div className="space-y-3.5 text-xs">
                {selectedPkg.imageUrl && (
                  <img src={selectedPkg.imageUrl} alt={selectedPkg.title} className="w-full h-40 object-cover rounded-xl border border-zinc-200" />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-bold text-zinc-900">{selectedPkg.title}</h4>
                    <p className="text-zinc-600 mt-0.5">{formatPrice(selectedPkg.price)} · {formatTerm(selectedPkg)}</p>
                  </div>
                  <Badge size="sm" tone={selectedPkg.isActive !== false ? 'success' : 'neutral'}>
                    {selectedPkg.isActive !== false ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
                  <p><strong>Schedule:</strong> {selectedPkg.scheduleDetails || selectedPkg.schedule || '—'}</p>
                  <p><strong>Benefits:</strong> {selectedPkg.benefits || '—'}</p>
                  <p><strong>Description:</strong> {selectedPkg.description || '—'}</p>
                </div>
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  );
};

export default AdminPackagesPage;