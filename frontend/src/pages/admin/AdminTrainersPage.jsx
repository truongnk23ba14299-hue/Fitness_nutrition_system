import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Star,
  Plus,
  Search,
  Sparkles,
  Eye,
  Lock,
  Unlock,
  Pencil,
  Save,
  X,
  Dumbbell,
} from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';

const EMPTY_FORM = {
  fullName: '',
  experienceYears: 5,
  specialty: '',
  bio: '',
  avatarUrl: '',
  rating: 4.9,
  maxClasses: 5,
  isActive: true,
  userId: '',
};

const toFormData = (t = {}) => ({
  fullName: t.fullName || '',
  experienceYears: t.experienceYears ?? 0,
  specialty: t.specialty || '',
  bio: t.bio || '',
  avatarUrl: t.avatarUrl || '',
  rating: t.rating ?? 5,
  maxClasses: t.maxClasses ?? 5,
  isActive: t.isActive !== false,
  userId: t.userId ? String(t.userId) : '',
});

// Nút chỉ hiển thị icon, rê chuột vào sẽ hiện tooltip chữ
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
        className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40 ${
          disabled ? 'opacity-50 cursor-not-allowed ' : 'cursor-pointer '
        }${styles[variant] || styles.neutral}`}
      >
        <Icon className="w-4 h-4" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute right-0 z-30 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 ${
          tooltipBottom ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
        }`}
      >
        {label}
      </span>
    </div>
  );
};

export const AdminTrainersPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [trainers, setTrainers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [lockedLocalIds, setLockedLocalIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const loadTrainers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { keyword: keyword.trim() };
      if (statusFilter === 'ACTIVE') params.isActive = true;
      if (statusFilter === 'INACTIVE') params.isActive = false;
      const data = await trainerService.adminGetAllTrainers(params);
      setTrainers(data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load trainers.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [keyword, statusFilter, showToast]);

  const loadUsers = useCallback(async () => {
    try {
      const list = await userService.getAllUsersForAdmin();
      setAllUsers(Array.isArray(list) ? list : []);
    } catch {
      // Bỏ qua nếu không tải được danh sách user phụ trợ
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadTrainers();
    }, 200);
    return () => clearTimeout(t);
  }, [loadTrainers]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const userById = useMemo(() => {
    const map = new Map();
    allUsers.forEach((u) => map.set(Number(u.id), u));
    return map;
  }, [allUsers]);

  // Kiểm tra PT có đang bị khóa (LOCKED) không
  const isTrainerLocked = useCallback(
    (trainer) => {
      if (!trainer) return false;
      if (trainer.userId) {
        const linked = userById.get(Number(trainer.userId));
        if (linked) {
          return String(linked.status || '').toUpperCase() === 'LOCKED';
        }
      }
      return lockedLocalIds.has(trainer.id);
    },
    [userById, lockedLocalIds]
  );

  const handleOpenAdd = () => {
    setSelectedTrainer(null);
    setFormData(EMPTY_FORM);
    setIsEditing(true);
    setModalOpen(true);
  };

  const handleOpenDetails = (t) => {
    setSelectedTrainer(t);
    setFormData(toFormData(t));
    setIsEditing(false);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setIsEditing(false);
  };

  const handleStartEdit = () => {
    if (!selectedTrainer) return;
    setFormData(toFormData(selectedTrainer));
    setIsEditing(true);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const trimmedAvatar = (formData.avatarUrl || '').trim();
    if (trimmedAvatar.length > 255) {
      showToast('Trainer avatar URL can be at most 255 characters (backend avatarUrl column limit).', 'error');
      return;
    }

    const payload = {
      fullName: formData.fullName.trim(),
      specialty: formData.specialty.trim(),
      experienceYears: Number(formData.experienceYears),
      bio: formData.bio.trim(),
      avatarUrl: trimmedAvatar || null,
      rating: Number(formData.rating),
      maxClasses: Math.max(1, Number(formData.maxClasses) || 5),
      isActive: Boolean(formData.isActive),
      userId: formData.userId ? Number(formData.userId) : null,
    };

    setSaving(true);
    try {
      if (selectedTrainer) {
        const updated = await trainerService.adminUpdateTrainer(selectedTrainer.id, payload);
        setSelectedTrainer(updated);
        setIsEditing(false);
        showToast('Trainer updated.', 'success');
      } else {
        await trainerService.adminCreateTrainer(payload);
        setModalOpen(false);
        setIsEditing(false);
        showToast('Trainer added.', 'success');
      }
      await Promise.all([loadTrainers(), loadUsers()]);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the trainer.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Đổi trạng thái Active / Inactive từ dropdown
  const applyTrainerActiveStatus = async (trainer, nextActive) => {
    if (Boolean(trainer.isActive) === Boolean(nextActive)) return;
    setBusyId(trainer.id);
    try {
      const updated = await trainerService.adminUpdateTrainerStatus(trainer.id, nextActive);
      setSelectedTrainer((prev) =>
        prev && prev.id === trainer.id ? { ...prev, ...(updated || {}), isActive: nextActive } : prev
      );
      showToast(
        nextActive
          ? `Set trainer ${trainer.fullName} to Active.`
          : `Set trainer ${trainer.fullName} to Inactive.`,
        'success'
      );
      await loadTrainers();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t change the trainer’s status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Bấm icon Ổ khóa / Mở khóa: chuyển sang Lock hoặc mở khóa về Active
  const handleToggleLock = async (trainer) => {
    const currentlyLocked = isTrainerLocked(trainer);
    const nextLocked = !currentlyLocked;
    const actionText = nextLocked ? 'Lock' : 'Unlock';

    const ok = await confirm({
      title: `${actionText} trainer`,
      message: `Are you sure you want to ${actionText.toLowerCase()} "${trainer.fullName}"?`,
      confirmLabel: actionText,
      danger: nextLocked,
    });
    if (!ok) return;

    setBusyId(trainer.id);
    try {
      if (trainer.userId) {
        const nextUserStatus = nextLocked ? 'LOCKED' : 'ACTIVE';
        const updatedUser = await userService.updateUserStatus(trainer.userId, nextUserStatus);
        setAllUsers((prev) =>
          prev.map((u) =>
            Number(u.id) === Number(trainer.userId)
              ? { ...u, ...(updatedUser || {}), status: updatedUser?.status || nextUserStatus }
              : u
          )
        );
      } else {
        setLockedLocalIds((prev) => {
          const next = new Set(prev);
          if (nextLocked) next.add(trainer.id);
          else next.delete(trainer.id);
          return next;
        });
      }

      const nextActive = !nextLocked;
      if (Boolean(trainer.isActive) !== nextActive) {
        const updatedTrainer = await trainerService.adminUpdateTrainerStatus(trainer.id, nextActive);
        setSelectedTrainer((prev) =>
          prev && prev.id === trainer.id ? { ...prev, ...(updatedTrainer || {}), isActive: nextActive } : prev
        );
      }

      showToast(
        nextLocked
          ? `Locked trainer "${trainer.fullName}".`
          : `Unlocked trainer "${trainer.fullName}" (Active).`,
        'success'
      );
      await loadTrainers();
    } catch (err) {
      showToast(getApiErrorMessage(err, `Couldn’t ${actionText.toLowerCase()} the trainer.`), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const selectedLocked = isTrainerLocked(selectedTrainer);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner Block */}
      <div className="mb-1">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
              <span>Coaches &amp; sports trainers</span>
            </div>
            <h2 className="text-xl sm:text-4xl font-semibold tracking-tight leading-tight text-zinc-900">
              Manage{' '}
              <span className="text-brand-700">
                Personal trainers (PT)
              </span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Manage personal trainers via <code className="font-mono">/api/admin/trainers</code>: view details, edit profiles, switch Active / Inactive or Lock accounts.
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-ink text-white font-semibold text-sm shadow-[0_0_25px_rgba(168,85,247,0.4)] border border-zinc-200 transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add trainer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by trainer name or specialty..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {[
            { key: 'ALL', label: 'All' },
            { key: 'ACTIVE', label: 'Active' },
            { key: 'INACTIVE', label: 'Inactive' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                statusFilter === f.key
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : trainers.length === 0 ? (
        <Card className="p-10 text-center text-xs text-zinc-500 border-zinc-200/80">
          No trainers match the filter.
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {trainers.map((t) => {
              const locked = isTrainerLocked(t);
              return (
                <Card key={t.id} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start gap-3">
                    <Avatar name={t.fullName} src={t.avatarUrl} role="ROLE_TRAINER" size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-zinc-900 text-sm">{t.fullName}</span>
                        {locked ? (
                          <Badge size="sm" status="LOCKED">Locked</Badge>
                        ) : (
                          <select
                            aria-label={`Status of ${t.fullName}`}
                            value={t.isActive ? 'ACTIVE' : 'INACTIVE'}
                            disabled={busyId === t.id}
                            onChange={(e) => applyTrainerActiveStatus(t, e.target.value === 'ACTIVE')}
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                              t.isActive
                                ? 'bg-green-50 text-green-800 border-green-200'
                                : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                            } ${busyId === t.id ? 'opacity-60 cursor-not-allowed' : ''}`}
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE">Inactive</option>
                          </select>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-brand-700 mt-0.5 line-clamp-1">{t.specialty}</p>
                      <div className="flex items-center justify-between gap-3 mt-1 text-xs text-zinc-600">
                        <div className="flex items-center gap-3">
                          <span className="font-semibold">{t.experienceYears} yrs exp.</span>
                          <span className="flex items-center gap-1 font-bold text-amber-700">
                            <Star className="w-3.5 h-3.5 fill-amber-500" /> {t.rating}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <IconActionButton
                            icon={Eye}
                            label="View details"
                            onClick={() => handleOpenDetails(t)}
                          />
                          <IconActionButton
                            icon={locked ? Unlock : Lock}
                            label={locked ? 'Unlock' : 'Lock'}
                            variant={locked ? 'primary' : 'danger'}
                            disabled={busyId === t.id}
                            onClick={() => handleToggleLock(t)}
                          />
                        </div>
                      </div>
                    </div>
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
                    <th className="pb-3">HLV</th>
                    <th className="pb-3">Experience</th>
                    <th className="pb-3">Specialty</th>
                    <th className="pb-3">Rating</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {trainers.map((t, idx) => {
                    const locked = isTrainerLocked(t);
                    return (
                      <tr key={t.id} className="hover:bg-zinc-50/50">
                        <td className="py-3.5 flex items-center gap-3">
                          <Avatar name={t.fullName} src={t.avatarUrl} role="ROLE_TRAINER" size="sm" />
                          <div>
                            <span className="font-bold text-zinc-900 block">{t.fullName}</span>
                            <span className="text-xs text-zinc-500 max-w-[220px] truncate block">{t.bio}</span>
                            <span className="text-xs font-semibold text-zinc-600 block">
                              {t.userEmail ? `TK: ${t.userEmail}` : 'No linked account'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 font-bold text-zinc-800 whitespace-nowrap">{t.experienceYears} year</td>
                        <td className="py-3.5 font-semibold text-brand-700 max-w-[200px] truncate">{t.specialty}</td>
                        <td className="py-3.5">
                          <span className="flex items-center gap-1 font-bold text-amber-700">
                            <Star className="w-3.5 h-3.5 fill-amber-500" /> {t.rating}
                          </span>
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          {locked ? (
                            <Badge size="sm" status="LOCKED">Locked</Badge>
                          ) : (
                            <select
                              aria-label={`Status of ${t.fullName}`}
                              value={t.isActive ? 'ACTIVE' : 'INACTIVE'}
                              disabled={busyId === t.id}
                              onChange={(e) => applyTrainerActiveStatus(t, e.target.value === 'ACTIVE')}
                              className={`rounded-full border px-2.5 py-1 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                                t.isActive
                                  ? 'bg-green-50 text-green-800 border-green-200 hover:bg-green-100/70'
                                  : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200/70'
                              } ${busyId === t.id ? 'opacity-60 cursor-not-allowed' : ''}`}
                            >
                              <option value="ACTIVE">Active</option>
                              <option value="INACTIVE">Inactive</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <IconActionButton
                              icon={Eye}
                              label="View details"
                              tooltipBottom={idx === 0}
                              onClick={() => handleOpenDetails(t)}
                            />
                            <IconActionButton
                              icon={locked ? Unlock : Lock}
                              label={locked ? 'Unlock' : 'Lock'}
                              variant={locked ? 'primary' : 'danger'}
                              disabled={busyId === t.id}
                              tooltipBottom={idx === 0}
                              onClick={() => handleToggleLock(t)}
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
          title={
            !selectedTrainer
              ? 'Add a new trainer'
              : isEditing
              ? `Edit trainer · #${selectedTrainer.id}`
              : `Trainer details · #${selectedTrainer.id}`
          }
          maxWidth="max-w-lg"
          footer={
            isEditing ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => (selectedTrainer ? setIsEditing(false) : handleCloseModal())}
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </Button>
                <Button variant="primary" size="sm" isLoading={saving} onClick={handleSubmit}>
                  <Save className="w-3.5 h-3.5" /> Save trainer
                </Button>
              </>
            ) : (
              selectedTrainer && (
                <>
                  <Button variant="primary" size="sm" onClick={handleStartEdit}>
                    <Pencil className="w-3.5 h-3.5" /> Edit trainer
                  </Button>
                  <Button
                    variant={selectedLocked ? 'secondary' : 'danger'}
                    size="sm"
                    disabled={busyId === selectedTrainer.id}
                    onClick={() => handleToggleLock(selectedTrainer)}
                  >
                    {selectedLocked ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" /> Unlock
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" /> Lock
                      </>
                    )}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleCloseModal}>
                    Close
                  </Button>
                </>
              )
            )
          }
        >
          {isEditing ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Trainer full name *"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                required
              />
              <div className="grid grid-cols-3 gap-3">
                <Input
                  label="Experience (yrs) *"
                  type="number"
                  min="0"
                  max="50"
                  value={formData.experienceYears}
                  onChange={(e) => setFormData({ ...formData, experienceYears: Number(e.target.value) })}
                  required
                />
                <Input
                  label="Rating (0 - 5) *"
                  type="number"
                  step="0.1"
                  min="0"
                  max="5"
                  value={formData.rating}
                  onChange={(e) => setFormData({ ...formData, rating: Number(e.target.value) })}
                  required
                />
                <Input
                  label="Max classes *"
                  type="number"
                  min="1"
                  max="50"
                  value={formData.maxClasses}
                  onChange={(e) => setFormData({ ...formData, maxClasses: Number(e.target.value) })}
                  required
                />
              </div>
              <Input
                label="Coaching specialty *"
                placeholder="e.g. Muscle gain & fat loss, contest prep..."
                value={formData.specialty}
                onChange={(e) => setFormData({ ...formData, specialty: e.target.value })}
                required
              />

              <div className="space-y-2">
                <Input
                  label="Trainer avatar URL (max 255 characters)"
                  placeholder="https://images.unsplash.com/..."
                  value={formData.avatarUrl}
                  onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
                  helperText="The backend limits avatarUrl to 255 characters; use an HTTPS image URL instead of Base64."
                />
                {formData.avatarUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <Avatar name={formData.fullName || 'HLV'} src={formData.avatarUrl} size="md" />
                    <span className="text-xs text-zinc-500">
                      URL length: {formData.avatarUrl.length}/255 characters
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Linked login account (/trainer portal)
                </label>
                <select
                  value={formData.userId}
                  onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
                  className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 px-3 py-2.5 outline-none focus:border-brand-500"
                >
                  <option value="">-- No linked account --</option>
                  {allUsers
                    .filter((u) => {
                      const r = String(u.role || '').toUpperCase();
                      if (r.includes('ADMIN') || r.includes('STAFF')) return false;
                      const linkedElsewhere = trainers.some(
                        (tr) => tr.userId === u.id && tr.id !== selectedTrainer?.id
                      );
                      return !linkedElsewhere;
                    })
                    .map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        #{u.id} · {u.fullName} ({u.email || u.phone}) [{u.role}]
                      </option>
                    ))}
                </select>
                <p className="text-xs text-zinc-500 mt-1">
                  Choose the account the trainer uses to sign in to the trainer portal (a ROLE_CLIENT account is upgraded to ROLE_TRAINER).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 rounded accent-brand-500"
                />
                Active (accepting client bookings)
              </label>
            </form>
          ) : (
            selectedTrainer && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={selectedTrainer.fullName}
                      src={selectedTrainer.avatarUrl}
                      role="ROLE_TRAINER"
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900 truncate">{selectedTrainer.fullName}</p>
                      <p className="text-xs font-semibold text-brand-700 truncate">
                        {selectedTrainer.specialty || '—'}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5 truncate">
                        {selectedTrainer.userEmail ? `Account: ${selectedTrainer.userEmail}` : 'No linked account'}
                      </p>
                    </div>
                  </div>
                  {selectedLocked ? (
                    <Badge size="sm" status="LOCKED">Locked</Badge>
                  ) : (
                    <Badge
                      size="sm"
                      tone={selectedTrainer.isActive ? 'success' : 'neutral'}
                    >
                      {selectedTrainer.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white border border-zinc-200">
                    <span className="text-[11px] font-semibold text-zinc-500 uppercase block">
                      Experience
                    </span>
                    <span className="text-sm font-bold text-zinc-900 mt-1 block">
                      {selectedTrainer.experienceYears ?? 0} years
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-zinc-200">
                    <span className="text-[11px] font-semibold text-zinc-500 uppercase block">
                      Rating
                    </span>
                    <span className="text-sm font-bold text-amber-700 mt-1 flex items-center gap-1">
                      <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                      {selectedTrainer.rating ?? 5.0} / 5.0
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
                  <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Dumbbell className="w-3.5 h-3.5 text-brand-600" /> Bio &amp; profile
                  </h4>
                  <p className="text-zinc-700 bg-white p-3 rounded-lg border border-zinc-200/70 leading-relaxed">
                    {selectedTrainer.bio || 'No bio provided yet.'}
                  </p>
                </div>
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  );
};

export default AdminTrainersPage;