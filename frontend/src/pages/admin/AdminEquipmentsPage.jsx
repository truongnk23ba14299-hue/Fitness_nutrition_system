import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Dumbbell,
  Plus,
  Sparkles,
  Search,
  AlertCircle,
  Eye,
  Trash2,
  Pencil,
  Save,
  X,
} from 'lucide-react';
import { equipmentService } from '../../services/equipmentService';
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
import ExerciseVideo from '../../components/common/ExerciseVideo';
import { parseWorkoutSteps } from '../../utils/workoutHelper';
import { isValidVideoUrl } from '../../utils/videoUtils';

const INACTIVE_STORAGE_KEY = 'fitlife_inactive_equipments';

const readInactiveIds = () => {
  try {
    const raw = localStorage.getItem(INACTIVE_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(Number) : []);
  } catch {
    return new Set();
  }
};

const writeInactiveIds = (set) => {
  try {
    localStorage.setItem(INACTIVE_STORAGE_KEY, JSON.stringify([...set]));
  } catch {}
};

const EMPTY_FORM = {
  name: '',
  brand: 'Technogym',
  imageUrl: '',
  videoUrl: '',
  workoutGuide: '',
  targetMuscle: 'Chest (Pectoralis)',
};

const toFormData = (eq = {}) => ({
  name: eq.name || '',
  brand: eq.brand || '',
  imageUrl: eq.imageUrl || '',
  videoUrl: eq.videoUrl || '',
  workoutGuide: eq.workoutGuide || '',
  targetMuscle: eq.targetMuscle || '',
});

const getMuscleLabel = (targetMuscle) =>
  (targetMuscle || '').split('(')[0].trim() || 'Multiple muscle groups';

const formatGuidePreview = (guide) =>
  (guide || '').replace(/\\n/g, ' ').trim() || '—';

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

export const AdminEquipmentsPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [equipments, setEquipments] = useState([]);
  const [inactiveIds, setInactiveIds] = useState(() => readInactiveIds());
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [muscleFilter, setMuscleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const loadEquipments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await equipmentService.getAllEquipments(muscleFilter.trim());
      setEquipments(Array.isArray(data) ? data : []);
    } catch (e) {
      showToast(getApiErrorMessage(e, 'Couldn’t load the equipment library.'), 'error');
      setEquipments([]);
    } finally {
      setLoading(false);
    }
  }, [muscleFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(() => loadEquipments(), 200);
    return () => clearTimeout(t);
  }, [loadEquipments]);

  const isEqActive = useCallback(
    (eq) => Boolean(eq) && !inactiveIds.has(Number(eq.id)),
    [inactiveIds]
  );

  const filteredEquipments = useMemo(() => {
    return equipments.filter((eq) => {
      const active = isEqActive(eq);
      if (statusFilter === 'ACTIVE' && !active) return false;
      if (statusFilter === 'INACTIVE' && active) return false;
      return true;
    });
  }, [equipments, statusFilter, isEqActive]);

  const openAddModal = () => {
    setSelectedEquipment(null);
    setFormData(EMPTY_FORM);
    setIsEditing(true);
    setModalOpen(true);
  };

  const openDetailsModal = (eq) => {
    setSelectedEquipment(eq);
    setFormData(toFormData(eq));
    setIsEditing(false);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedEquipment(null);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (formData.videoUrl.trim() && !isValidVideoUrl(formData.videoUrl)) {
      showToast('Invalid video link (YouTube, Vimeo or mp4).', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        brand: formData.brand.trim(),
        imageUrl: formData.imageUrl.trim(),
        videoUrl: formData.videoUrl.trim() || null,
        workoutGuide: formData.workoutGuide.trim(),
        targetMuscle: formData.targetMuscle.trim(),
      };
      if (selectedEquipment) {
        const updated = await equipmentService.updateEquipment(selectedEquipment.id, payload);
        setSelectedEquipment(updated);
        setIsEditing(false);
        showToast('Equipment updated.', 'success');
      } else {
        await equipmentService.addEquipment(payload);
        closeModal();
        showToast('New equipment added.', 'success');
      }
      await loadEquipments();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the equipment.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusDropdown = (eq, nextActive) => {
    if (isEqActive(eq) === nextActive) return;
    setInactiveIds((prev) => {
      const next = new Set(prev);
      if (nextActive) next.delete(Number(eq.id));
      else next.add(Number(eq.id));
      writeInactiveIds(next);
      return next;
    });
    showToast(
      `Set equipment "${eq.name}" to ${nextActive ? 'Active' : 'Inactive'}.`,
      'success'
    );
  };

  const handleDelete = async (eq) => {
    const ok = await confirm({
      title: 'Delete equipment',
      message: `Are you sure you want to permanently delete "${eq.name}"?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;

    setBusyId(eq.id);
    try {
      await equipmentService.deleteEquipment(eq.id);
      setInactiveIds((prev) => {
        const next = new Set(prev);
        next.delete(Number(eq.id));
        writeInactiveIds(next);
        return next;
      });
      if (selectedEquipment && selectedEquipment.id === eq.id) {
        closeModal();
      }
      setEquipments((prev) => prev.filter((item) => item.id !== eq.id));
      showToast(`Deleted equipment "${eq.name}".`, 'success');
      await loadEquipments();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the equipment.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading && equipments.length === 0) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Equipment &amp; machines</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
            Manage <span className="text-brand-700">Equipment library</span>
          </h2>
        </div>

        <Button variant="primary" size="md" onClick={openAddModal}>
          <Plus className="w-4 h-4" /> Add equipment
        </Button>
      </div>

      <div className="p-4 rounded-2xl bg-white border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Filter by muscle group (chest, back, legs...)"
            value={muscleFilter}
            onChange={(e) => setMuscleFilter(e.target.value)}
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
          <span className="text-xs text-zinc-500 font-semibold ml-1 whitespace-nowrap">
            Total: {filteredEquipments.length}
          </span>
        </div>
      </div>

      {filteredEquipments.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Dumbbell}
            title="No equipment found"
            description="Try another muscle filter, status filter or add a new machine."
            actionLabel="Add equipment"
            onAction={openAddModal}
          />
        </Card>
      ) : (
        <>
          {/* Mobile (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {filteredEquipments.map((eq) => {
              const active = isEqActive(eq);
              return (
                <Card key={eq.id} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-zinc-900 text-sm block truncate">{eq.name}</span>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge size="sm">{getMuscleLabel(eq.targetMuscle)}</Badge>
                        {eq.brand && <span className="text-xs text-zinc-500">{eq.brand}</span>}
                      </div>
                    </div>
                    <select
                      aria-label={`Status of ${eq.name}`}
                      value={active ? 'ACTIVE' : 'INACTIVE'}
                      onChange={(e) => handleStatusDropdown(eq, e.target.value === 'ACTIVE')}
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold outline-none cursor-pointer ${
                        active ? 'bg-green-50 text-green-800 border-green-200' : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  </div>
                  <p className="text-xs text-zinc-500 line-clamp-2">{formatGuidePreview(eq.workoutGuide)}</p>
                  <div className="flex justify-end gap-1.5 pt-1 border-t border-zinc-100">
                    <IconActionButton icon={Eye} label="View details" onClick={() => openDetailsModal(eq)} />
                    <IconActionButton
                      icon={Trash2}
                      label="Delete equipment"
                      variant="danger"
                      disabled={busyId === eq.id}
                      onClick={() => handleDelete(eq)}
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
                    <th className="pb-3 whitespace-nowrap">Equipment</th>
                    <th className="pb-3 whitespace-nowrap">Brand</th>
                    <th className="pb-3 whitespace-nowrap">Target muscle</th>
                    <th className="pb-3 whitespace-nowrap">Status</th>
                    <th className="pb-3 whitespace-nowrap text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {filteredEquipments.map((eq, idx) => {
                    const active = isEqActive(eq);
                    return (
                      <tr key={eq.id} className="hover:bg-zinc-50/70">
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-zinc-100 ring-1 ring-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {eq.imageUrl ? (
                                <img src={eq.imageUrl} alt={eq.name} className="w-full h-full object-cover" />
                              ) : (
                                <Dumbbell className="w-5 h-5 text-zinc-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-zinc-900 block">{eq.name}</span>
                              <span className="text-xs text-zinc-500 max-w-[300px] truncate block">
                                {formatGuidePreview(eq.workoutGuide)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-semibold text-zinc-800 whitespace-nowrap">{eq.brand || '—'}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <Badge size="sm">{getMuscleLabel(eq.targetMuscle)}</Badge>
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <select
                            aria-label={`Status of ${eq.name}`}
                            value={active ? 'ACTIVE' : 'INACTIVE'}
                            onChange={(e) => handleStatusDropdown(eq, e.target.value === 'ACTIVE')}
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
                              onClick={() => openDetailsModal(eq)}
                            />
                            <IconActionButton
                              icon={Trash2}
                              label="Delete equipment"
                              variant="danger"
                              disabled={busyId === eq.id}
                              tooltipBottom={idx === 0}
                              onClick={() => handleDelete(eq)}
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

      {/* Modal View Details (có thể Edit bên trong) & Add */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={closeModal}
          title={
            !selectedEquipment
              ? 'Add equipment'
              : isEditing
              ? `Edit equipment · #${selectedEquipment.id}`
              : selectedEquipment.name
          }
          maxWidth="max-w-2xl"
          footer={
            isEditing ? (
              <>
                <Button variant="secondary" size="sm" disabled={saving} onClick={() => (selectedEquipment ? setIsEditing(false) : closeModal())}>
                  <X className="w-3.5 h-3.5" /> Cancel
                </Button>
                <Button variant="primary" size="sm" isLoading={saving} onClick={handleSubmit}>
                  <Save className="w-3.5 h-3.5" /> Save equipment
                </Button>
              </>
            ) : (
              selectedEquipment && (
                <>
                  <Button variant="primary" size="sm" onClick={() => { setFormData(toFormData(selectedEquipment)); setIsEditing(true); }}>
                    <Pencil className="w-3.5 h-3.5" /> Edit equipment
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busyId === selectedEquipment.id}
                    onClick={() => handleDelete(selectedEquipment)}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </Button>
                  <Button variant="secondary" size="sm" onClick={closeModal}>Close</Button>
                </>
              )
            )
          }
        >
          {isEditing ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Paste a YouTube / Vimeo or mp4 link for the technique video.</span>
              </div>
              <Input label="Equipment name *" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Brand *" value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} required />
                <Input label="Target muscle *" value={formData.targetMuscle} onChange={(e) => setFormData({ ...formData, targetMuscle: e.target.value })} required />
              </div>
              <ImageUpload label="Equipment image" value={formData.imageUrl} onChange={(newUrl) => setFormData({ ...formData, imageUrl: newUrl })} aspectRatio="aspect-video" />
              <Input
                label="Tutorial video link"
                value={formData.videoUrl}
                onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                error={formData.videoUrl.trim() && !isValidVideoUrl(formData.videoUrl) ? 'Invalid video link' : undefined}
              />
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">Technique guide *</label>
                <textarea rows={4} value={formData.workoutGuide} onChange={(e) => setFormData({ ...formData, workoutGuide: e.target.value })} required className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500" />
              </div>
            </form>
          ) : (
            selectedEquipment && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    {selectedEquipment.brand && <Badge size="md">{selectedEquipment.brand}</Badge>}
                    <Badge size="md" status="ACTIVE">{selectedEquipment.targetMuscle || 'Full body'}</Badge>
                  </div>
                  <select
                    aria-label={`Modal status of ${selectedEquipment.name}`}
                    value={isEqActive(selectedEquipment) ? 'ACTIVE' : 'INACTIVE'}
                    onChange={(e) => handleStatusDropdown(selectedEquipment, e.target.value === 'ACTIVE')}
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold outline-none cursor-pointer ${
                      isEqActive(selectedEquipment)
                        ? 'bg-green-50 text-green-800 border-green-200'
                        : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                    }`}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>

                {selectedEquipment.imageUrl && (
                  <img src={selectedEquipment.imageUrl} alt={selectedEquipment.name} className="w-full h-48 object-cover rounded-xl border border-zinc-200" />
                )}

                <div className="space-y-2">
                  <h4 className="font-bold text-zinc-900">Step-by-step technique</h4>
                  {parseWorkoutSteps(selectedEquipment.workoutGuide).map((step) => (
                    <div key={step.stepNumber} className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-md bg-brand-500 text-ink font-bold flex items-center justify-center shrink-0">
                        {step.stepNumber}
                      </span>
                      <p className="text-zinc-700 leading-relaxed">{step.content}</p>
                    </div>
                  ))}
                </div>

                <ExerciseVideo url={selectedEquipment.videoUrl} name={selectedEquipment.name} />
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  );
};

export default AdminEquipmentsPage;