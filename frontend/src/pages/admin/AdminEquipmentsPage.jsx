import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Info, Sparkles, Search, AlertCircle, Edit, Trash2 } from 'lucide-react';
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
import ExerciseDetailModal from '../../components/common/ExerciseDetailModal';
import ImageUpload from '../../components/common/ImageUpload';
import { VideoBadge } from '../../components/common/ExerciseVideo';
import { isValidVideoUrl } from '../../utils/videoUtils';

const EMPTY_FORM = {
  name: '',
  brand: 'Technogym',
  imageUrl: '',
  videoUrl: '',
  workoutGuide: '',
  targetMuscle: 'Chest (Pectoralis)',
};

export const AdminEquipmentsPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [equipments, setEquipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [muscleFilter, setMuscleFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [previewEquipment, setPreviewEquipment] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const loadEquipments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await equipmentService.getAllEquipments(muscleFilter.trim());
      setEquipments(data);
    } catch (e) {
      showToast(getApiErrorMessage(e, 'Couldn’t load the equipment library.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [muscleFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadEquipments();
    }, 200);
    return () => clearTimeout(t);
  }, [loadEquipments]);

  const openAddModal = () => {
    setEditingEquipment(null);
    setFormData(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (eq) => {
    setEditingEquipment(eq);
    setFormData({
      name: eq.name || '',
      brand: eq.brand || '',
      imageUrl: eq.imageUrl || '',
      videoUrl: eq.videoUrl || '',
      workoutGuide: eq.workoutGuide || '',
      targetMuscle: eq.targetMuscle || '',
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingEquipment(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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
      if (editingEquipment) {
        await equipmentService.updateEquipment(editingEquipment.id, payload);
        showToast('Equipment updated.', 'success');
      } else {
        await equipmentService.addEquipment(payload);
        showToast('New equipment added.', 'success');
      }
      closeModal();
      await loadEquipments();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the equipment.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (eq) => {
    if (!await confirm(`Delete equipment "${eq.name}"?`)) return;
    setDeletingId(eq.id);
    try {
      await equipmentService.deleteEquipment(eq.id);
      showToast(`Deleted equipment "${eq.name}"!`, 'info');
      await loadEquipments();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete this equipment.'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Orange & Amber Quản Trị Thiết Bị */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-orange-700" />
              <span>Equipment &amp; machines</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Manage{' '}
              <span className="text-brand-700">
                Equipment library
              </span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Manage the machine catalog synced from <code className="font-mono">/api/equipments</code>: add equipment and look up technique guides by muscle group.
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-brand-500 text-ink font-semibold text-sm shadow-[0_0_25px_rgba(249,115,22,0.45)] border border-orange-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add equipment</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter */}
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
        <span className="text-xs text-zinc-500 font-semibold">
          Total: {equipments.length} items
        </span>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : equipments.length === 0 ? (
        <Card className="p-10 text-center text-xs text-zinc-500 border-zinc-200/80">
          No equipment matches your search.
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {equipments.map((eq) => (
            <Card
              key={eq.id}
              hoverEffect
              onClick={() => setPreviewEquipment(eq)}
              className="overflow-hidden flex flex-col justify-between cursor-pointer border-zinc-200/80 shadow-2xs"
            >
              <div>
                <div className="h-44 bg-zinc-100 overflow-hidden relative">
                  {eq.imageUrl ? (
                    <img src={eq.imageUrl} alt={eq.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                      No image
                    </div>
                  )}
                  <VideoBadge url={eq.videoUrl} className="absolute top-2 left-2" />
                  {eq.brand && (
                    <span className="absolute top-2 right-2 bg-white/95 text-zinc-800 text-xs font-bold px-2 py-0.5 rounded-md shadow-xs">
                      {eq.brand}
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <Badge size="sm">{(eq.targetMuscle || '').split('(')[0] || 'Multiple muscle groups'}</Badge>
                  <h4 className="text-sm font-bold text-zinc-900">{eq.name}</h4>
                  <p className="text-xs text-zinc-500 line-clamp-3 leading-relaxed">
                    {(eq.workoutGuide || '').replace(/\\n/g, ' ')}
                  </p>
                </div>
              </div>

              <div className="p-4 pt-0 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => setPreviewEquipment(eq)}
                >
                  <Info className="w-3.5 h-3.5" /> Details
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="px-2.5"
                  title="Edit equipment"
                  onClick={() => openEditModal(eq)}
                >
                  <Edit className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  className="px-2.5"
                  title="Delete equipment"
                  disabled={deletingId === eq.id}
                  onClick={() => handleDelete(eq)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewEquipment && (
        <ExerciseDetailModal
          isOpen={!!previewEquipment}
          onClose={() => setPreviewEquipment(null)}
          item={previewEquipment}
        />
      )}

      {/* Modal Add / Edit Equipment */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={closeModal}
          title={editingEquipment ? 'Edit equipment' : 'Add a new machine'}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Paste a YouTube / Vimeo form-guide link so members can watch it right in the equipment library. Leave it empty and we’ll suggest a YouTube search.
              </span>
            </div>

            <Input
              label="Equipment name *"
              placeholder="e.g. Pec Fly Machine"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Brand *"
                placeholder="Technogym / Life Fitness"
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                required
              />
              <Input
                label="Target muscle *"
                placeholder="Chest, thighs, back..."
                value={formData.targetMuscle}
                onChange={(e) => setFormData({ ...formData, targetMuscle: e.target.value })}
                required
              />
            </div>
            <ImageUpload
              label="Equipment image"
              value={formData.imageUrl}
              onChange={(newUrl) => setFormData({ ...formData, imageUrl: newUrl })}
              helperText="Upload an image or paste an image URL"
              aspectRatio="aspect-video"
            />
            <Input
              label="Tutorial video link"
              placeholder="https://www.youtube.com/watch?v=..."
              value={formData.videoUrl}
              onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
              error={formData.videoUrl.trim() && !isValidVideoUrl(formData.videoUrl) ? 'Invalid video link (YouTube, Vimeo or mp4)' : undefined}
            />
            <div>
              <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                Technique guide *
              </label>
              <textarea
                rows={4}
                placeholder="Describe correct posture, breathing and seat adjustment..."
                value={formData.workoutGuide}
                onChange={(e) => setFormData({ ...formData, workoutGuide: e.target.value })}
                className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500"
                required
              />
            </div>

            <Button type="submit" variant="primary" className="w-full" isLoading={saving}>
              Save equipment
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default AdminEquipmentsPage;
