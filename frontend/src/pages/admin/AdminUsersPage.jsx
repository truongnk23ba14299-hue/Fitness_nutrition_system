import React, { useState, useEffect, useCallback } from 'react';
import { Search, Lock, Unlock, Sparkles } from 'lucide-react';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';

export const AdminUsersPage = () => {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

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

  const handleToggleStatus = async (user) => {
    const newStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    setUpdatingId(user.id);
    try {
      const updated = await userService.updateUserStatus(user.id, newStatus);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, ...(updated || {}), status: updated?.status || newStatus } : u))
      );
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

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner Block: Theme Sky & Blue Quản Trị Người Dùng */}
      <div className="mb-1">

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-sky-700" />
            <span>User &amp; role administration</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Manage accounts{' '}
            <span className="text-brand-700">
              All users
            </span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Every user in FitLife, filtered by role (Admin, Staff, Trainer, Client), with lock and unlock controls.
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
                      <span className="font-bold text-zinc-900 text-sm block truncate">{u.fullName}</span>
                      <span className="text-xs text-zinc-500 block truncate">{u.email}</span>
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
                </div>

                {u.role !== 'ROLE_ADMIN' && (
                  <Button
                    variant={u.status === 'LOCKED' ? 'emerald' : 'danger'}
                    size="sm"
                    disabled={updatingId === u.id}
                    className="w-full py-2"
                    onClick={() => handleToggleStatus(u)}
                  >
                    {u.status === 'LOCKED' ? (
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
                    <th className="pb-3 whitespace-nowrap">Users</th>
                    <th className="pb-3 whitespace-nowrap">Phone number</th>
                    <th className="pb-3 whitespace-nowrap">Role</th>
                    <th className="pb-3 whitespace-nowrap">Body (height/weight)</th>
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
                            <span className="text-xs text-zinc-500 whitespace-nowrap">{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 whitespace-nowrap">{u.phone || 'Not set'}</td>
                      <td className="py-3.5 whitespace-nowrap">
                        <Badge size="sm" status={u.role}>{u.role}</Badge>
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        {u.heightCm ? `${u.heightCm}cm / ${u.weightKg || '--'}kg` : '--'}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <Badge size="sm" status={u.status || 'ACTIVE'}>{u.status || 'ACTIVE'}</Badge>
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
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
                                <Lock className="w-3.5 h-3.5" /> Lock account
                              </>
                            )}
                          </Button>
                        ) : (
                          <span className="text-xs text-zinc-500 font-semibold italic">
                            Admins can’t be locked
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
    </div>
  );
};

export default AdminUsersPage;
