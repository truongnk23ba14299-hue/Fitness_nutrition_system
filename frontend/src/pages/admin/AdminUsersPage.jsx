import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  Lock,
  Unlock,
  Sparkles,
  Eye,
  Calendar,
  Dumbbell,
  ShieldCheck,
  Activity,
  Package,
} from 'lucide-react';
import { userService } from '../../services/userService';
import { trainerService } from '../../services/trainerService';
import { packageService } from '../../services/packageService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';
import Modal from '../../components/common/Modal';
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

export const AdminUsersPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  // Modal chi tiết theo role
  const [selectedUser, setSelectedUser] = useState(null);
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

  // Dữ liệu đặc thù cho user đang mở Modal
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
      <div className="mb-1">
        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-sky-700" />
            <span>User &amp; role administration</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage accounts <span className="text-brand-700">All users</span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Every user in FitLife, filtered by role (Admin, Staff, Trainer, Client), with role-specific details and lock/unlock controls.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by name, email or phone..."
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
                      <span className="text-xs text-zinc-500 block truncate">{u.email || 'No email'}</span>
                    </div>
                  </div>
                  <Badge size="sm" status={u.status || 'ACTIVE'}>
                    {u.status || 'ACTIVE'}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 bg-zinc-50 p-2.5 rounded-xl">
                  <Badge size="sm" status={u.role}>{u.role}</Badge>
                  <span>
                    Phone: <strong>{u.phone || 'Not set'}</strong>
                  </span>
                  <span className="flex items-center gap-1 text-zinc-500">
                    <Calendar className="w-3.5 h-3.5" />
                    {u.createdAt ? formatDate(u.createdAt) : '—'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1 py-2"
                    onClick={() => handleOpenDetails(u)}
                  >
                    <Eye className="w-3.5 h-3.5" /> View details
                  </Button>
                  {u.role !== 'ROLE_ADMIN' && (
                    <Button
                      variant={u.status === 'LOCKED' ? 'primary' : 'danger'}
                      size="sm"
                      disabled={updatingId === u.id}
                      className="flex-1 py-2"
                      onClick={() => handleToggleStatus(u)}
                    >
                      {u.status === 'LOCKED' ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" /> Unlock
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" /> Lock
                        </>
                      )}
                    </Button>
                  )}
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
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-zinc-50/50">
                      <td className="py-3.5 font-bold text-zinc-900 whitespace-nowrap">#{u.id}</td>
                      <td className="py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={u.fullName} role={u.role} size="sm" src={u.avatarUrl} />
                          <div>
                            <span className="font-bold text-zinc-900 block whitespace-nowrap">{u.fullName}</span>
                            <span className="text-xs text-zinc-500 whitespace-nowrap">{u.email || 'No email'}</span>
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
                      <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleOpenDetails(u)}
                        >
                          <Eye className="w-3.5 h-3.5" /> View details
                        </Button>
                        {u.role !== 'ROLE_ADMIN' ? (
                          <Button
                            variant={u.status === 'LOCKED' ? 'primary' : 'danger'}
                            size="sm"
                            disabled={updatingId === u.id}
                            onClick={() => handleToggleStatus(u)}
                          >
                            {u.status === 'LOCKED' ? (
                              <>
                                <Unlock className="w-3.5 h-3.5" /> Unlock
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" /> Lock
                              </>
                            )}
                          </Button>
                        ) : (
                          <span className="text-xs text-zinc-400 font-semibold italic">
                            Protected
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Role-Specific User Details Modal */}
      <Modal
        isOpen={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser ? `User details · #${selectedUser.id}` : 'User details'}
        maxWidth="max-w-lg"
        footer={
          selectedUser && (
            <>
              {selectedUser.role !== 'ROLE_ADMIN' && (
                <Button
                  variant={selectedUser.status === 'LOCKED' ? 'primary' : 'danger'}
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
              <Button variant="secondary" size="sm" onClick={() => setSelectedUser(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {selectedUser && (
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
                  <p className="text-xs text-zinc-500 truncate">{selectedUser.email || 'No email'}</p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Phone: <strong>{selectedUser.phone || 'Not set'}</strong>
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

            {/* Common System Info */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-white border border-zinc-200">
                <span className="text-[11px] font-semibold text-zinc-500 uppercase block">
                  Joined date
                </span>
                <span className="text-xs font-bold text-zinc-900 mt-1 block">
                  {selectedUser.createdAt ? formatDateTime(selectedUser.createdAt) : '—'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-zinc-200">
                <span className="text-[11px] font-semibold text-zinc-500 uppercase block">
                  Department / Group
                </span>
                <span className="text-xs font-bold text-zinc-900 mt-1 block">
                  {ROLE_META[selectedUser.role]?.department || selectedUser.role}
                </span>
              </div>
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
                          <span className="text-[11px] text-zinc-500 block">Height</span>
                          <strong className="text-sm text-zinc-900">
                            {selectedUser.heightCm ? `${selectedUser.heightCm} cm` : '—'}
                          </strong>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                          <span className="text-[11px] text-zinc-500 block">Weight</span>
                          <strong className="text-sm text-zinc-900">
                            {selectedUser.weightKg ? `${selectedUser.weightKg} kg` : '—'}
                          </strong>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                          <span className="text-[11px] text-zinc-500 block">BMI</span>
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
                            <span className="text-[11px] text-zinc-500 block">Specialty</span>
                            <strong className="text-zinc-900">
                              {selectedTrainerProfile.specialty || '—'}
                            </strong>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                            <span className="text-[11px] text-zinc-500 block">Active classes / clients</span>
                            <strong className="text-brand-700">
                              {selectedTrainerProfile.activeClasses ?? 0} / {selectedTrainerProfile.maxClasses ?? 5} classes
                            </strong>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                            <span className="text-[11px] text-zinc-500 block">Experience</span>
                            <strong className="text-zinc-900">
                              {selectedTrainerProfile.experienceYears ?? 0} years
                            </strong>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-zinc-200/70">
                            <span className="text-[11px] text-zinc-500 block">Rating</span>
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
        )}
      </Modal>
    </div>
  );
};

export default AdminUsersPage;