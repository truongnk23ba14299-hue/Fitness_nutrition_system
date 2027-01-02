import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  Lock,
  Unlock,
  Sparkles,
  Eye,
  EyeOff,
  Calendar,
  Dumbbell,
  ShieldCheck,
  Activity,
  Package,
  Pencil,
  Save,
  X,
  KeyRound,
  UserPlus,
} from 'lucide-react';
import { userService } from '../../services/userService';
import { trainerService } from '../../services/trainerService';
import { packageService } from '../../services/packageService';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';
import Modal from '../../components/common/Modal';
import CreateUserModal from '../../components/admin/CreateUserModal';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import { extractEnrollments } from '../../utils/revenueStats';

const ROLE_META = {
  ROLE_CLIENT: {
    department: 'Gym Member',
    permissions: [
      'Register & manage membership packages',
      'Book 1-on-1 PT sessions & review trainers',
      'View workout plans, meal plans & chat with assigned PT',
      'Shop supplements & track body progress / calorie diary',
    ],
  },
  ROLE_TRAINER: {
    department: 'Coaching & Fitness Department',
    permissions: [
      'Manage teaching schedule & block busy time slots',
      'View assigned clients & body metrics',
      'Build workout plans & nutrition meal plans',
      'Chat in 2-way nutrition consultation & complete PT sessions',
    ],
  },
  ROLE_STAFF: {
    department: 'Front Desk & Customer Care',
    permissions: [
      'Member QR / manual check-in & anti-duplicate check (2h)',
      'Verify or reclaim member phone numbers at the desk',
      'POS counter sales (Day pass / packages) & invoice printing',
      'Confirm / reschedule PT bookings & follow up contact leads',
    ],
  },
  ROLE_ADMIN: {
    department: 'System Administration',
    permissions: [
      'Full access across Admin, Staff, Trainer & Client portals',
      'Manage users, trainers, packages, products, equipment & vouchers',
      'Approve shop orders & resolve SePay bank reconciliation',
      'View revenue analytics & configure system settings',
    ],
  },
};

const calcBmiInfo = (heightCm, weightKg) => {
  const h = Number(heightCm);
  const w = Number(weightKg);
  if (!h || !w || h <= 0 || w <= 0) return null;
  const bmi = w / ((h / 100) * (h / 100));
  let label = 'Normal';
  if (bmi < 18.5) label = 'Underweight';
  else if (bmi >= 25 && bmi < 30) label = 'Overweight';
  else if (bmi >= 30) label = 'Obese';
  return { value: bmi.toFixed(1), label };
};

const buildEditForm = (u = {}) => ({
  fullName: u.fullName || '',
  username: u.username || '',
  email: u.email || '',
  phone: u.phone || '',
  role: u.role || 'ROLE_CLIENT',
  status: u.status || 'ACTIVE',
  phoneVerified: Boolean(u.phoneVerified),
  address: u.address || '',
  gender: u.gender || '',
  dateOfBirth: u.dateOfBirth ? String(u.dateOfBirth).slice(0, 10) : '',
  heightCm: u.heightCm ?? '',
  weightKg: u.weightKg ?? '',
  avatarUrl: u.avatarUrl || '',
  medicalNote: u.medicalNote || '',
  newPassword: '',
  mustChangePassword: Boolean(u.mustChangePassword),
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
    muted: 'border-zinc-200 bg-zinc-50 text-zinc-400 cursor-not-allowed',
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
          disabled && variant !== 'muted' ? 'opacity-50 cursor-not-allowed ' : 'cursor-pointer '
        }${styles[variant] || styles.neutral}`}
      >
        <Icon className="w-4 h-4" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute right-0 z-30 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-semibold text-white shadow-md opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 ${
          tooltipBottom ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
        }`}
      >
        {label}
      </span>
    </div>
  );
};

export const AdminUsersPage = () => {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ROLE_ADMIN';
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);

  // Modal chi tiết & chỉnh sửa
  const [selectedUser, setSelectedUser] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState(() => buildEditForm());
  const [showPassword, setShowPassword] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [detailLoading, setDetailLoading] = useState(false);
  const [extraLoaded, setExtraLoaded] = useState(false);
  const [trainers, setTrainers] = useState([]);
  const [enrollments, setEnrollments] = useState([]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await userService.getAllUsersForAdmin(roleFilter, keyword.trim());
      setUsers(data);
    } catch (e) {
      showToast(getApiErrorMessage(e, 'Couldn’t load users.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, keyword, showToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadUsers();
    }, 200);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const handleOpenDetails = async (user) => {
    setSelectedUser(user);
    setIsEditing(false);
    setShowPassword(false);
    setEditForm(buildEditForm(user));
    if (extraLoaded) return;

    setDetailLoading(true);
    try {
      const [trainerRes, enrRes] = await Promise.allSettled([
        trainerService.adminGetAllTrainers(),
        packageService.getAdminEnrollments(),
      ]);
      if (trainerRes.status === 'fulfilled') {
        setTrainers(Array.isArray(trainerRes.value) ? trainerRes.value : []);
      }
      if (enrRes.status === 'fulfilled') {
        setEnrollments(extractEnrollments(enrRes.value));
      }
      setExtraLoaded(true);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseModal = () => {
    setSelectedUser(null);
    setIsEditing(false);
    setShowPassword(false);
  };

  const handleStartEdit = () => {
    if (!selectedUser) return;
    setEditForm(buildEditForm(selectedUser));
    setShowPassword(false);
    setIsEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e?.preventDefault();
    if (!selectedUser) return;

    if (!editForm.fullName.trim()) {
      showToast('Full name is required.', 'error');
      return;
    }
    if (!editForm.email.trim() && !editForm.phone.trim() && !editForm.username.trim()) {
      showToast('Account must have at least an email, username, or phone number.', 'error');
      return;
    }
    if (editForm.newPassword.trim() && editForm.newPassword.trim().length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }

    const payload = {
      fullName: editForm.fullName.trim(),
      username: editForm.username.trim() || null,
      email: editForm.email.trim() || null,
      phone: editForm.phone.trim() || null,
      role: editForm.role,
      status: editForm.status,
      phoneVerified: Boolean(editForm.phoneVerified),
      address: editForm.address.trim() || null,
      gender: editForm.gender || null,
      dateOfBirth: editForm.dateOfBirth || null,
      heightCm: editForm.heightCm === '' ? null : Number(editForm.heightCm),
      weightKg: editForm.weightKg === '' ? null : Number(editForm.weightKg),
      avatarUrl: editForm.avatarUrl.trim() || null,
      medicalNote: editForm.medicalNote.trim() || null,
      newPassword: editForm.newPassword.trim() || null,
      mustChangePassword: Boolean(editForm.mustChangePassword),
    };

    setSavingEdit(true);
    try {
      const updated = await userService.updateUserByAdmin(selectedUser.id, payload);
      const nextUser = { ...selectedUser, ...updated };
      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? nextUser : u)));
      setSelectedUser(nextUser);
      setEditForm(buildEditForm(nextUser));
      setIsEditing(false);
      setShowPassword(false);
      showToast(`Updated account "${nextUser.fullName}" successfully.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update user information.'), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (user) => {
    const newStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    const actionText = newStatus === 'LOCKED' ? 'Lock' : 'Unlock';
    const ok = await confirm({
      title: `${actionText} account`,
      message: `Are you sure you want to ${actionText.toLowerCase()} the account of "${user.fullName}"?`,
      confirmLabel: actionText,
      danger: newStatus === 'LOCKED',
    });
    if (!ok) return;

    setUpdatingId(user.id);
    try {
      const updated = await userService.updateUserStatus(user.id, newStatus);
      const nextUser = { ...user, ...(updated || {}), status: updated?.status || newStatus };
      setUsers((prev) => prev.map((u) => (u.id === user.id ? nextUser : u)));
      setSelectedUser((prev) => (prev && prev.id === user.id ? nextUser : prev));
      showToast(
        `${newStatus === 'ACTIVE' ? 'Unlocked' : 'Locked'} the account of ${user.fullName}.`,
        'success'
      );
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update the user’s status.'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadUsers();
  };

  const selectedClientEnrollments = useMemo(() => {
    if (!selectedUser || selectedUser.role !== 'ROLE_CLIENT') return [];
    const emailLower = (selectedUser.email || '').trim().toLowerCase();
    return enrollments.filter((enr) => {
      const enrEmail = (enr.userEmail || '').trim().toLowerCase();
      if (emailLower && enrEmail) return enrEmail === emailLower;
      return enr.userFullName && enr.userFullName === selectedUser.fullName;
    });
  }, [selectedUser, enrollments]);

  const currentPackage = useMemo(() => {
    if (selectedClientEnrollments.length === 0) return null;
    return (
      selectedClientEnrollments.find((e) => e.status === 'ACTIVE') ||
      selectedClientEnrollments[0]
    );
  }, [selectedClientEnrollments]);

  const selectedTrainerProfile = useMemo(() => {
    if (!selectedUser || selectedUser.role !== 'ROLE_TRAINER') return null;
    return trainers.find((t) => Number(t.userId) === Number(selectedUser.id)) || null;
  }, [selectedUser, trainers]);

  const selectedBmi = useMemo(
    () => (selectedUser ? calcBmiInfo(selectedUser.heightCm, selectedUser.weightKg) : null),
    [selectedUser]
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="mb-1 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-sky-700" />
            <span>User &amp; role administration</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage accounts <span className="text-brand-700">All users</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            
          </p>
        </div>
        {isAdmin && (
          <Button icon={UserPlus} onClick={() => setCreateOpen(true)}>
            Add user
          </Button>
        )}
      </div>

      {createOpen && (
        <CreateUserModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            loadUsers();
          }}
        />
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by name, username, email or phone..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </form>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {[
            { id: '', label: 'All roles' },
            { id: 'ROLE_CLIENT', label: 'Members (Client)' },
            { id: 'ROLE_TRAINER', label: 'Trainers (PT)' },
            { id: 'ROLE_STAFF', label: 'Front desk (Staff)' },
            { id: 'ROLE_ADMIN', label: 'Administrators (Admin)' },
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRoleFilter(r.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                roleFilter === r.id
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : users.length === 0 ? (
        <Card className="p-10 text-center text-xs text-zinc-500 border-zinc-200/80">
          No user accounts match the current filter.
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {users.map((u) => (
              <Card key={u.id} className="p-4 space-y-3 border-zinc-200/90">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={u.fullName} role={u.role} size="sm" src={u.avatarUrl} />
                    <div className="min-w-0">
                      <span className="font-bold text-zinc-900 text-sm block truncate">
                        #{u.id} · {u.fullName}
                      </span>
                      <span className="text-xs text-zinc-500 block truncate">{u.email || u.username || 'No email'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <IconActionButton
                      icon={Eye}
                      label="View details"
                      onClick={() => handleOpenDetails(u)}
                    />
                    {u.role !== 'ROLE_ADMIN' ? (
                      <IconActionButton
                        icon={u.status === 'LOCKED' ? Unlock : Lock}
                        label={u.status === 'LOCKED' ? 'Unlock account' : 'Lock account'}
                        variant={u.status === 'LOCKED' ? 'primary' : 'danger'}
                        disabled={updatingId === u.id}
                        onClick={() => handleToggleStatus(u)}
                      />
                    ) : (
                      <IconActionButton
                        icon={Lock}
                        label="Protected admin account"
                        variant="muted"
                        disabled
                      />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 bg-zinc-50 p-2.5 rounded-xl">
                  <div className="flex items-center gap-1.5">
                    <Badge size="sm" status={u.role}>{u.role}</Badge>
                    <Badge size="sm" status={u.status || 'ACTIVE'}>
                      {u.status || 'ACTIVE'}
                    </Badge>
                  </div>
                  <span>
                    Phone: <strong>{u.phone || 'Not set'}</strong>
                  </span>
                  <span className="flex items-center gap-1 text-zinc-500">
                    <Calendar className="w-3.5 h-3.5" />
                    {u.createdAt ? formatDate(u.createdAt) : '—'}
                  </span>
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
                    <th className="pb-3 whitespace-nowrap">ID</th>
                    <th className="pb-3 whitespace-nowrap">User / Email</th>
                    <th className="pb-3 whitespace-nowrap">Phone number</th>
                    <th className="pb-3 whitespace-nowrap">Role</th>
                    <th className="pb-3 whitespace-nowrap">Joined date</th>
                    <th className="pb-3 whitespace-nowrap">Status</th>
                    <th className="pb-3 whitespace-nowrap text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {users.map((u, idx) => (
                    <tr key={u.id} className="hover:bg-zinc-50/50">
                      <td className="py-3.5 font-bold text-zinc-900 whitespace-nowrap">#{u.id}</td>
                      <td className="py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={u.fullName} role={u.role} size="sm" src={u.avatarUrl} />
                          <div>
                            <span className="font-bold text-zinc-900 block whitespace-nowrap">{u.fullName}</span>
                            <span className="text-xs text-zinc-500 whitespace-nowrap">
                              {u.email || (u.username ? `@${u.username}` : 'No email')}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 whitespace-nowrap">{u.phone || 'Not set'}</td>
                      <td className="py-3.5 whitespace-nowrap">
                        <Badge size="sm" status={u.role}>{u.role}</Badge>
                      </td>
                      <td className="py-3.5 whitespace-nowrap text-zinc-600">
                        {u.createdAt ? formatDate(u.createdAt) : '—'}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <Badge size="sm" status={u.status || 'ACTIVE'}>{u.status || 'ACTIVE'}</Badge>
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <IconActionButton
                            icon={Eye}
                            label="View details"
                            tooltipBottom={idx === 0}
                            onClick={() => handleOpenDetails(u)}
                          />
                          {u.role !== 'ROLE_ADMIN' ? (
                            <IconActionButton
                              icon={u.status === 'LOCKED' ? Unlock : Lock}
                              label={u.status === 'LOCKED' ? 'Unlock account' : 'Lock account'}
                              variant={u.status === 'LOCKED' ? 'primary' : 'danger'}
                              disabled={updatingId === u.id}
                              tooltipBottom={idx === 0}
                              onClick={() => handleToggleStatus(u)}
                            />
                          ) : (
                            <IconActionButton
                              icon={Lock}
                              label="Protected admin account"
                              variant="muted"
                              disabled
                              tooltipBottom={idx === 0}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Role-Specific User Details & Full Admin Edit Modal */}
      <Modal
        isOpen={Boolean(selectedUser)}
        onClose={handleCloseModal}
        title={
          selectedUser
            ? isEditing
              ? `Edit user · #${selectedUser.id}`
              : `User details · #${selectedUser.id}`
            : 'User details'
        }
        maxWidth="max-w-2xl"
        footer={
          selectedUser &&
          (isEditing ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                disabled={savingEdit}
                onClick={() => setIsEditing(false)}
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={savingEdit}
                onClick={handleSaveEdit}
              >
                <Save className="w-3.5 h-3.5" /> Save changes
              </Button>
            </>
          ) : (
            <>
              {isAdmin && (
                <Button variant="primary" size="sm" onClick={handleStartEdit}>
                  <Pencil className="w-3.5 h-3.5" /> Edit all info
                </Button>
              )}
              {selectedUser.role !== 'ROLE_ADMIN' && (
                <Button
                  variant={selectedUser.status === 'LOCKED' ? 'secondary' : 'danger'}
                  size="sm"
                  disabled={updatingId === selectedUser.id}
                  onClick={() => handleToggleStatus(selectedUser)}
                >
                  {selectedUser.status === 'LOCKED' ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" /> Unlock account
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" /> Lock account
                    </>
                  )}
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={handleCloseModal}>
                Close
              </Button>
            </>
          ))
        }
      >
        {selectedUser &&
          (isEditing ? (
            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              {/* Account & Security Section */}
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3">
                <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-brand-600" /> Account, role &amp; password
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Username</label>
                    <input
                      type="text"
                      value={editForm.username}
                      onChange={(e) => setEditForm((p) => ({ ...p, username: e.target.value }))}
                      placeholder="vd: caotuan"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="user@gym.com"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Phone number</label>
                    <input
                      type="text"
                      value={editForm.phone}
                      onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="0912345678"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">
                      New password (leave blank to keep)
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={editForm.newPassword}
                        onChange={(e) => setEditForm((p) => ({ ...p, newPassword: e.target.value }))}
                        placeholder="Min 6 characters..."
                        className="w-full px-3 py-2 pr-9 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Role</label>
                    <select
                      value={editForm.role}
                      onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    >
                      <option value="ROLE_CLIENT">Client (Member)</option>
                      <option value="ROLE_TRAINER">Trainer (PT)</option>
                      <option value="ROLE_STAFF">Staff (Front desk)</option>
                      <option value="ROLE_ADMIN">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="LOCKED">LOCKED</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 font-medium">
                    <input
                      type="checkbox"
                      checked={editForm.phoneVerified}
                      onChange={(e) => setEditForm((p) => ({ ...p, phoneVerified: e.target.checked }))}
                      className="rounded border-zinc-300 text-brand-600 focus:ring-brand-500"
                    />
                    Phone verified (allow COD &amp; check-in)
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 font-medium">
                    <input
                      type="checkbox"
                      checked={editForm.mustChangePassword}
                      onChange={(e) => setEditForm((p) => ({ ...p, mustChangePassword: e.target.checked }))}
                      className="rounded border-zinc-300 text-brand-600 focus:ring-brand-500"
                    />
                    Require password change on next login
                  </label>
                </div>
              </div>

              {/* Personal & Body Metrics Section */}
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3">
                <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-sky-600" /> Personal &amp; body info
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Full name *</label>
                    <input
                      type="text"
                      required
                      value={editForm.fullName}
                      onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Gender</label>
                    <select
                      value={editForm.gender}
                      onChange={(e) => setEditForm((p) => ({ ...p, gender: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    >
                      <option value="">Not set</option>
                      <option value="MALE">MALE</option>
                      <option value="FEMALE">FEMALE</option>
                      <option value="OTHER">OTHER</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Date of birth</label>
                    <input
                      type="date"
                      value={editForm.dateOfBirth}
                      onChange={(e) => setEditForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Address</label>
                    <input
                      type="text"
                      value={editForm.address}
                      onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Height (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={editForm.heightCm}
                      onChange={(e) => setEditForm((p) => ({ ...p, heightCm: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={editForm.weightKg}
                      onChange={(e) => setEditForm((p) => ({ ...p, weightKg: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-zinc-700 mb-1">Avatar URL</label>
                    <input
                      type="text"
                      value={editForm.avatarUrl}
                      onChange={(e) => setEditForm((p) => ({ ...p, avatarUrl: e.target.value }))}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-zinc-700 mb-1">Medical note</label>
                    <textarea
                      rows={2}
                      value={editForm.medicalNote}
                      onChange={(e) => setEditForm((p) => ({ ...p, medicalNote: e.target.value }))}
                      placeholder="Notes on injury, allergies, health..."
                      className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-200 outline-none focus:border-brand-500"
                    />
                  </div>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4 text-xs">
              {/* Common Account Header */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    name={selectedUser.fullName}
                    role={selectedUser.role}
                    size="md"
                    src={selectedUser.avatarUrl}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-zinc-900 truncate">{selectedUser.fullName}</p>
                    <p className="text-xs text-zinc-500 truncate">
                      {selectedUser.email || 'No email'}
                      {selectedUser.username ? ` · @${selectedUser.username}` : ''}
                    </p>
                    <p className="text-xs text-zinc-600 mt-0.5">
                      Phone: <strong>{selectedUser.phone || 'Not set'}</strong>{' '}
                      {selectedUser.phone && (
                        <span className={selectedUser.phoneVerified ? 'text-green-700 font-semibold' : 'text-amber-700'}>
                          ({selectedUser.phoneVerified ? 'Verified' : 'Unverified'})
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge size="sm" status={selectedUser.role}>{selectedUser.role}</Badge>
                  <Badge size="sm" status={selectedUser.status || 'ACTIVE'}>
                    {selectedUser.status || 'ACTIVE'}
                  </Badge>
                </div>
              </div>

              {/* Common System & Profile Info */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-white border border-zinc-200">
                  <span className="text-xs font-semibold text-zinc-500 uppercase block">
                    Joined date
                  </span>
                  <span className="text-xs font-bold text-zinc-900 mt-1 block">
                    {selectedUser.createdAt ? formatDateTime(selectedUser.createdAt) : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-zinc-200">
                  <span className="text-xs font-semibold text-zinc-500 uppercase block">
                    Department / Group
                  </span>
                  <span className="text-xs font-bold text-zinc-900 mt-1 block">
                    {ROLE_META[selectedUser.role]?.department || selectedUser.role}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-zinc-200 col-span-2 sm:col-span-1">
                  <span className="text-xs font-semibold text-zinc-500 uppercase block">
                    Gender / DOB
                  </span>
                  <span className="text-xs font-bold text-zinc-900 mt-1 block">
                    {selectedUser.gender || '—'} · {selectedUser.dateOfBirth ? formatDate(selectedUser.dateOfBirth) : '—'}
                  </span>
                </div>
                {(selectedUser.address || selectedUser.medicalNote) && (
                  <div className="p-3 rounded-xl bg-white border border-zinc-200 col-span-2 sm:col-span-3 space-y-1">
                    {selectedUser.address && (
                      <p className="text-zinc-700">
                        <span className="font-semibold text-zinc-500">Address:</span> {selectedUser.address}
                      </p>
                    )}
                    {selectedUser.medicalNote && (
                      <p className="text-zinc-700">
                        <span className="font-semibold text-zinc-500">Medical note:</span> {selectedUser.medicalNote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {detailLoading ? (
                <Spinner size="md" className="my-6" />
              ) : (
                <>
                  {/* 1. CLIENT DETAILS */}
                  {selectedUser.role === 'ROLE_CLIENT' && (
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2.5">
                        <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-brand-600" /> Body metrics
                        </h4>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                            <span className="text-xs text-zinc-500 block">Height</span>
                            <strong className="text-sm text-zinc-900">
                              {selectedUser.heightCm ? `${selectedUser.heightCm} cm` : '—'}
                            </strong>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                            <span className="text-xs text-zinc-500 block">Weight</span>
                            <strong className="text-sm text-zinc-900">
                              {selectedUser.weightKg ? `${selectedUser.weightKg} kg` : '—'}
                            </strong>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                            <span className="text-xs text-zinc-500 block">BMI</span>
                            <strong className="text-sm text-brand-700">
                              {selectedBmi ? `${selectedBmi.value} (${selectedBmi.label})` : '—'}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2">
                        <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-sky-600" /> Current membership package
                        </h4>
                        {currentPackage ? (
                          <div className="p-3 rounded-lg bg-white border border-zinc-200/70 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-zinc-900 text-sm">
                                {currentPackage.packageTitle}
                              </span>
                              <Badge size="sm" status={currentPackage.status}>
                                {currentPackage.status}
                              </Badge>
                            </div>
                            <p className="text-zinc-600">
                              Term: <strong>{formatDate(currentPackage.startDate)}</strong> –{' '}
                              <strong>{formatDate(currentPackage.endDate)}</strong>
                            </p>
                            <p className="text-zinc-500">
                              Total enrollments: <strong>{selectedClientEnrollments.length}</strong>
                            </p>
                          </div>
                        ) : (
                          <p className="text-zinc-500 italic">This member has not enrolled in any package yet.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 2. TRAINER (PT) DETAILS */}
                  {selectedUser.role === 'ROLE_TRAINER' && (
                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2.5">
                      <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                        <Dumbbell className="w-3.5 h-3.5 text-brand-600" /> Trainer profile &amp; coaching load
                      </h4>
                      {selectedTrainerProfile ? (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                              <span className="text-xs text-zinc-500 block">Specialty</span>
                              <strong className="text-zinc-900">
                                {selectedTrainerProfile.specialty || '—'}
                              </strong>
                            </div>
                            <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                              <span className="text-xs text-zinc-500 block">Active classes / clients</span>
                              <strong className="text-brand-700">
                                {selectedTrainerProfile.activeClasses ?? 0} / {selectedTrainerProfile.maxClasses ?? 5} classes
                              </strong>
                            </div>
                            <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                              <span className="text-xs text-zinc-500 block">Experience</span>
                              <strong className="text-zinc-900">
                                {selectedTrainerProfile.experienceYears ?? 0} years
                              </strong>
                            </div>
                            <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                              <span className="text-xs text-zinc-500 block">Rating</span>
                              <strong className="text-amber-700">
                                {selectedTrainerProfile.rating ?? 5.0} / 5.0
                              </strong>
                            </div>
                          </div>
                          {selectedTrainerProfile.bio && (
                            <p className="text-zinc-600 bg-white p-2.5 rounded-lg border border-zinc-200/70 leading-relaxed">
                              {selectedTrainerProfile.bio}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-zinc-500 italic">
                          No trainer profile is linked to this account yet. Link one in Admin → Trainer.
                        </p>
                      )}
                    </div>
                  )}

                  {/* 3. STAFF / ADMIN DETAILS */}
                  {(selectedUser.role === 'ROLE_STAFF' || selectedUser.role === 'ROLE_ADMIN') && (
                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2">
                      <h4 className="font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-sky-600" /> Permissions &amp; access scope
                      </h4>
                      <ul className="space-y-1.5 text-zinc-700 bg-white p-3 rounded-lg border border-zinc-200/70 list-disc pl-5">
                        {(ROLE_META[selectedUser.role]?.permissions || []).map((perm, idx) => (
                          <li key={idx}>{perm}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
      </Modal>
    </div>
  );
};

export default AdminUsersPage;