import React, { useState, useEffect, useCallback } from 'react';
import { Star, Plus, Edit, Search, Power, Sparkles } from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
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

export const AdminTrainersPage = () => {
  const { showToast } = useToast();
  const [trainers, setTrainers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState(null);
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

  useEffect(() => {
    const t = setTimeout(() => {
      loadTrainers();
    }, 200);
    return () => clearTimeout(t);
  }, [loadTrainers]);

  useEffect(() => {
    userService
      .getAllUsersForAdmin()
      .then((list) => setAllUsers(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const handleOpenAdd = () => {
    setEditingTrainer(null);
    setFormData(EMPTY_FORM);
    setModalOpen(true);
  };

  const handleOpenEdit = (t) => {
    setEditingTrainer(t);
    setFormData({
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
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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
      if (editingTrainer) {
        await trainerService.adminUpdateTrainer(editingTrainer.id, payload);
        showToast('Trainer updated.', 'success');
      } else {
        await trainerService.adminCreateTrainer(payload);
        showToast('Trainer added.', 'success');
      }
      setModalOpen(false);
      await loadTrainers();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save the trainer.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (trainer) => {
    const nextActive = !trainer.isActive;
    setBusyId(trainer.id);
    try {
      await trainerService.adminUpdateTrainerStatus(trainer.id, nextActive);
      showToast(
        nextActive
          ? `Reactivated trainer ${trainer.fullName} for bookings.`
          : `Moved trainer ${trainer.fullName} to on-leave status.`,
        'success'
      );
      await loadTrainers();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t change the trainer’s status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Purple & Indigo Quản Trị HLV */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs sm:text-xs font-bold uppercase tracking-wider">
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
              Manage personal trainers via <code className="font-mono">/api/admin/trainers</code>: create profiles, update specialties and turn coaching on or off.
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
            { key: 'ACTIVE', label: 'Coaching' },
            { key: 'INACTIVE', label: 'On leave' },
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
            {trainers.map((t) => (
              <Card key={t.id} className="p-4 space-y-3 border-zinc-200/90">
                <div className="flex items-start gap-3">
                  <Avatar name={t.fullName} src={t.avatarUrl} role="ROLE_TRAINER" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-zinc-900 text-sm">{t.fullName}</span>
                      <Badge size="sm" status={t.isActive ? 'ACTIVE' : 'LOCKED'}>
                        {t.isActive ? 'Coaching' : 'On leave'}
                      </Badge>
                    </div>
                    <p className="text-xs font-semibold text-brand-700 mt-0.5 line-clamp-1">{t.specialty}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-zinc-600">
                      <span className="font-semibold">{t.experienceYears} yrs exp.</span>
                      <span className="flex items-center gap-1 font-bold text-amber-700">
                        <Star className="w-3.5 h-3.5 fill-amber-500" /> {t.rating}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
                  <Button variant="secondary" size="sm" className="w-full py-2" onClick={() => handleOpenEdit(t)}>
                    <Edit className="w-3.5 h-3.5" /> Edit
                  </Button>
                  <Button
                    variant={t.isActive ? 'ghost' : 'emerald'}
                    size="sm"
                    disabled={busyId === t.id}
                    className={`w-full py-2 ${t.isActive ? 'text-amber-700 bg-amber-50 hover:bg-amber-100' : ''}`}
                    onClick={() => handleToggleStatus(t)}
                  >
                    <Power className="w-3.5 h-3.5" /> {t.isActive ? 'On leave' : 'Reopen'}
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
                    <th className="pb-3">HLV</th>
                    <th className="pb-3">Experience</th>
                    <th className="pb-3">Specialty</th>
                    <th className="pb-3">Class load</th>
                    <th className="pb-3">Rating</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {trainers.map((t) => (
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
                      <td className="py-3.5 font-bold text-zinc-800">{t.experienceYears} year</td>
                      <td className="py-3.5 font-semibold text-brand-700 max-w-[200px] truncate">{t.specialty}</td>
                      <td className="py-3.5 font-bold text-zinc-800 whitespace-nowrap">
                        {t.activeClasses ?? 0}/{t.maxClasses ?? 5} classes
                      </td>
                      <td className="py-3.5">
                        <span className="flex items-center gap-1 font-bold text-amber-700">
                          <Star className="w-3.5 h-3.5 fill-amber-500" /> {t.rating}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <Badge size="sm" status={t.isActive ? 'ACTIVE' : 'LOCKED'}>
                          {t.isActive ? 'Coaching' : 'On leave'}
                        </Badge>
                      </td>
                      <td className="py-3.5 text-right space-x-2 whitespace-nowrap">
                        <Button variant="secondary" size="sm" onClick={() => handleOpenEdit(t)}>
                          <Edit className="w-3.5 h-3.5" /> Edit
                        </Button>
                        <Button
                          variant={t.isActive ? 'ghost' : 'emerald'}
                          size="sm"
                          disabled={busyId === t.id}
                          className={t.isActive ? 'text-amber-700 hover:bg-amber-50' : ''}
                          onClick={() => handleToggleStatus(t)}
                        >
                          <Power className="w-3.5 h-3.5" /> {t.isActive ? 'On leave' : 'Activate'}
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
          title={editingTrainer ? 'Edit trainer' : 'Add a new trainer'}
          maxWidth="max-w-lg"
        >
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
                      (tr) => tr.userId === u.id && tr.id !== editingTrainer?.id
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
              Active &amp; accepting client bookings
            </label>

            <Button type="submit" variant="primary" isLoading={saving} className="w-full">
              Save trainer
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default AdminTrainersPage;
