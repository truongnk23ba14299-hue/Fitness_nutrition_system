import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Info,
  Search,
  Sparkles,
  MessageSquare,
  ClipboardList,
  Apple,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';
import { formatDate } from '../../utils/dateUtils';

const PAGE_SIZE = 10;

const calcBmi = (weightKg, heightCm) => {
  const w = Number(weightKg);
  const h = Number(heightCm);
  if (!w || !h) return '—';
  return (w / ((h / 100) * (h / 100))).toFixed(1);
};

export const TrainerClientsPage = () => {
  const { showToast } = useToast();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const list = await trainerService.getMyClients();
      setClients(list);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load PT clients.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const handleOpenDetail = async (userId) => {
    setDetailLoading(true);
    try {
      const detail = await trainerService.getClientDetail(userId);
      setSelectedClient(detail);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load the client’s profile.'), 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const st = String(c.status || 'ACTIVE').toUpperCase();
      if (statusFilter === 'ACTIVE' && st !== 'ACTIVE') return false;
      if (statusFilter === 'OTHER' && st === 'ACTIVE') return false;
      if (!q) return true;
      return (
          String(c.fullName || '').toLowerCase().includes(q) ||
          String(c.phone || '').toLowerCase().includes(q) ||
          String(c.email || '').toLowerCase().includes(q) ||
          String(c.packageName || '').toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="mb-1">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-zinc-600" />
              <span>Professional 1-on-1 client management</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Your <span className="text-brand-700">private clients</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Track body metrics, injury history and remaining PT sessions for each client assigned to you.
            </p>
          </div>
        </div>

        {/* Search + Status Filter (giống AdminUsersPage) */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
                type="text"
                placeholder="Search clients by name, phone or package..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
            {[
              { id: 'ALL', label: `All (${clients.length})` },
              {
                id: 'ACTIVE',
                label: `Active (${clients.filter((c) => String(c.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length})`,
              },
              {
                id: 'OTHER',
                label: `Expired / Other (${clients.filter((c) => String(c.status || 'ACTIVE').toUpperCase() !== 'ACTIVE').length})`,
              },
            ].map((tab) => (
                <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                        statusFilter === tab.id
                            ? 'bg-zinc-900 text-white'
                            : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
                    }`}
                >
                  {tab.label}
                </button>
            ))}
          </div>
        </div>

        {loading ? (
            <Spinner size="lg" className="my-12" />
        ) : filtered.length === 0 ? (
            <Card className="p-10 text-center border-zinc-200/80 text-xs text-zinc-500">
              <Users className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
              No private clients match the current filter.
            </Card>
        ) : (
            <>
              {/* Mobile Compact Cards (< md) */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {paginated.map((client) => {
                  const total = Number(client.ptSessionsTotal || 0);
                  const remaining = Number(client.ptSessionsRemaining || 0);
                  const completed = Math.max(0, total - remaining);
                  const progressPct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

                  return (
                      <Card key={`${client.userId}-${client.enrollmentId || 0}`} className="p-4 space-y-3 border-zinc-200/90">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={client.fullName} src={client.avatarUrl} size="sm" />
                            <div className="min-w-0">
                        <span className="font-bold text-zinc-900 text-sm block truncate">
                          {client.fullName}
                        </span>
                              <span className="text-xs text-zinc-500 block truncate">
                          {[client.phone, client.email].filter(Boolean).join(' • ') || '—'}
                        </span>
                            </div>
                          </div>
                          <Badge size="sm" status={client.status || 'ACTIVE'}>{client.status || 'ACTIVE'}</Badge>
                        </div>

                        <div className="text-xs bg-zinc-50 p-2.5 rounded-xl space-y-1.5">
                          <div className="flex justify-between gap-2">
                            <span className="text-zinc-500">Package:</span>
                            <strong className="text-zinc-800 truncate">{client.packageName || '1-on-1 PT course'}</strong>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-zinc-500">Body:</span>
                            <span className="font-semibold text-zinc-800">
                        {client.latestWeightKg ?? '—'} kg · {client.latestBodyFatPct ?? '—'}% fat
                      </span>
                          </div>
                          {total > 0 && (
                              <div>
                                <div className="flex justify-between text-xs text-zinc-500 mb-1">
                                  <span>PT sessions</span>
                                  <strong className="text-zinc-800">{completed}/{total} ({remaining} left)</strong>
                                </div>
                                <div className="h-1.5 w-full bg-zinc-200 rounded-full overflow-hidden">
                                  <div style={{ width: `${progressPct}%` }} className="h-full bg-brand-500 rounded-full" />
                                </div>
                              </div>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-1.5">
                          <div className="relative group">
                            <Link
                                to={`/trainer/consultations?client=${client.userId}`}
                                aria-label="Chat"
                                className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors inline-flex items-center justify-center"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </Link>
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                        Chat
                      </span>
                          </div>

                          <div className="relative group">
                            <Link
                                to={`/trainer/workout-builder?client=${client.userId}`}
                                aria-label="Workout"
                                className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors inline-flex items-center justify-center"
                            >
                              <ClipboardList className="w-4 h-4" />
                            </Link>
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                        Workout
                      </span>
                          </div>

                          <div className="relative group">
                            <Link
                                to={`/trainer/nutrition-builder?client=${client.userId}`}
                                aria-label="Meal"
                                className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors inline-flex items-center justify-center"
                            >
                              <Apple className="w-4 h-4" />
                            </Link>
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                        Meal
                      </span>
                          </div>

                          <div className="relative group">
                            <button
                                type="button"
                                disabled={detailLoading}
                                onClick={() => handleOpenDetail(client.userId)}
                                aria-label="Stats"
                                className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors cursor-pointer inline-flex items-center justify-center disabled:opacity-50"
                            >
                              <Info className="w-4 h-4" />
                            </button>
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                        Stats
                      </span>
                          </div>
                        </div>
                      </Card>
                  );
                })}
              </div>

              {/* Desktop Admin-Style Table (>= md) */}
              <Card className="hidden md:block p-6 border-zinc-200/80">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                    <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                      <th className="pb-3 whitespace-nowrap">Client</th>
                      <th className="pb-3 whitespace-nowrap">Package &amp; validity</th>
                      <th className="pb-3 whitespace-nowrap">PT sessions</th>
                      <th className="pb-3 whitespace-nowrap">Latest body stats</th>
                      <th className="pb-3 whitespace-nowrap">Status</th>
                      <th className="pb-3 whitespace-nowrap text-right">Actions</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                    {paginated.map((client) => {
                      const total = Number(client.ptSessionsTotal || 0);
                      const remaining = Number(client.ptSessionsRemaining || 0);
                      const completed = Math.max(0, total - remaining);
                      const progressPct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
                      const lowRemaining = total > 0 && remaining <= 2 && String(client.status).toUpperCase() === 'ACTIVE';

                      return (
                          <tr key={`${client.userId}-${client.enrollmentId || 0}`} className="hover:bg-zinc-50/60">
                            <td className="py-3.5 pr-3 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={client.fullName} src={client.avatarUrl} size="sm" />
                                <div>
                                  <span className="font-bold text-zinc-900 block">{client.fullName}</span>
                                  <span className="text-xs text-zinc-500">
                                {[client.phone, client.email].filter(Boolean).join(' • ') || '—'}
                              </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 pr-3 whitespace-nowrap">
                          <span className="font-semibold text-zinc-900 block max-w-[200px] truncate">
                            {client.packageName || '1-on-1 PT course'}
                          </span>
                              <span className="text-xs text-zinc-500">
                            {client.startDate && client.endDate
                                ? `${formatDate(client.startDate)} → ${formatDate(client.endDate)}`
                                : '—'}
                          </span>
                            </td>
                            <td className="py-3.5 pr-4 whitespace-nowrap min-w-[150px]">
                              {total > 0 ? (
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                      <span className="font-bold text-zinc-800">{completed}/{total}</span>
                                      <span className={lowRemaining ? 'text-amber-700 font-bold' : 'text-zinc-500'}>
                                  {remaining} left
                                </span>
                                    </div>
                                    <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                                      <div style={{ width: `${progressPct}%` }} className="h-full bg-brand-500 rounded-full" />
                                    </div>
                                  </div>
                              ) : (
                                  <span className="text-zinc-400">Unlimited / custom</span>
                              )}
                            </td>
                            <td className="py-3.5 pr-3 whitespace-nowrap">
                          <span className="font-bold text-zinc-900 block">
                            {client.latestWeightKg !== null && client.latestWeightKg !== undefined
                                ? `${client.latestWeightKg} kg`
                                : '—'}
                            {client.latestBodyFatPct !== null && client.latestBodyFatPct !== undefined
                                ? ` · ${client.latestBodyFatPct}% fat`
                                : ''}
                          </span>
                              <span className="text-xs text-zinc-500">
                            {client.lastRecordDate ? `Measured ${formatDate(client.lastRecordDate)}` : 'Not measured'}
                          </span>
                            </td>
                            <td className="py-3.5 pr-3 whitespace-nowrap">
                              <Badge size="sm" status={client.status || 'ACTIVE'}>{client.status || 'ACTIVE'}</Badge>
                            </td>
                            <td className="py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <div className="relative group">
                                  <Link
                                      to={`/trainer/consultations?client=${client.userId}`}
                                      aria-label="Chat"
                                      className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors inline-flex items-center justify-center"
                                  >
                                    <MessageSquare className="w-4 h-4" />
                                  </Link>
                                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                                Chat
                              </span>
                                </div>

                                <div className="relative group">
                                  <Link
                                      to={`/trainer/workout-builder?client=${client.userId}`}
                                      aria-label="Workout"
                                      className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors inline-flex items-center justify-center"
                                  >
                                    <ClipboardList className="w-4 h-4" />
                                  </Link>
                                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                                Workout
                              </span>
                                </div>

                                <div className="relative group">
                                  <Link
                                      to={`/trainer/nutrition-builder?client=${client.userId}`}
                                      aria-label="Meal"
                                      className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors inline-flex items-center justify-center"
                                  >
                                    <Apple className="w-4 h-4" />
                                  </Link>
                                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                                Meal
                              </span>
                                </div>

                                <div className="relative group">
                                  <button
                                      type="button"
                                      disabled={detailLoading}
                                      onClick={() => handleOpenDetail(client.userId)}
                                      aria-label="Stats"
                                      className="w-8 h-8 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors cursor-pointer inline-flex items-center justify-center disabled:opacity-50"
                                  >
                                    <Info className="w-4 h-4" />
                                  </button>
                                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow z-20">
                                Stats
                              </span>
                                </div>
                              </div>
                            </td>
                          </tr>
                      );
                    })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Pagination Bar */}
              {filtered.length > PAGE_SIZE && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-white rounded-2xl border border-zinc-200/80 text-xs">
              <span className="text-zinc-500 font-medium">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
                <strong className="text-zinc-900">{filtered.length}</strong> clients
              </span>
                    <div className="flex items-center gap-2">
                      <Button
                          variant="secondary"
                          size="sm"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Prev
                      </Button>
                      <span className="px-2.5 font-bold text-zinc-800">
                  Page {safePage} / {totalPages}
                </span>
                      <Button
                          variant="secondary"
                          size="sm"
                          disabled={safePage >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
              )}
            </>
        )}

        {/* Modal Detail Client Profile */}
        {selectedClient && (
            <Modal
                isOpen={!!selectedClient}
                onClose={() => setSelectedClient(null)}
                title={`Body profile: ${selectedClient.fullName}`}
                maxWidth="max-w-lg"
            >
              <div className="space-y-4 text-xs">
                <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Email:</span>
                    <span className="font-bold text-zinc-800">{selectedClient.email || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Phone:</span>
                    <span className="font-bold text-zinc-800">{selectedClient.phone || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Basic stats:</span>
                    <span className="font-bold text-zinc-800">
                  {selectedClient.heightCm ? `${selectedClient.heightCm} cm` : '—'} ·{' '}
                      {selectedClient.latestBodyRecord?.weightKg ?? selectedClient.weightKg
                          ? `${selectedClient.latestBodyRecord?.weightKg ?? selectedClient.weightKg} kg`
                          : '—'}{' '}
                      (BMI:{' '}
                      {calcBmi(
                          selectedClient.latestBodyRecord?.weightKg ?? selectedClient.weightKg,
                          selectedClient.heightCm
                      )}
                      )
                </span>
                  </div>
                </div>

                <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-100 text-rose-900 leading-relaxed">
                  <strong className="block mb-1">Injuries &amp; medical conditions:</strong>
                  {selectedClient.medicalNote || 'No medical conditions or injuries recorded.'}
                </div>

                {Array.isArray(selectedClient.bodyRecords) && selectedClient.bodyRecords.length > 0 && (
                    <div className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-100 space-y-2">
                      <strong className="block text-zinc-800">Latest measurements:</strong>
                      <div className="divide-y divide-zinc-200/70 max-h-40 overflow-y-auto">
                        {selectedClient.bodyRecords.slice(0, 5).map((rec) => (
                            <div key={rec.id} className="py-1.5 flex items-center justify-between">
                              <span className="text-zinc-500">{formatDate(rec.recordDate)}</span>
                              <span className="font-semibold text-zinc-800">
                        {rec.weightKg ?? '—'} kg · Fat: {rec.bodyFatPct ?? '—'}% · Muscle: {rec.muscleKg ?? '—'} kg
                      </span>
                            </div>
                        ))}
                      </div>
                    </div>
                )}

                <Button variant="primary" className="w-full" onClick={() => setSelectedClient(null)}>
                  Close profile
                </Button>
              </div>
            </Modal>
        )}
      </div>
  );
};

export default TrainerClientsPage;
