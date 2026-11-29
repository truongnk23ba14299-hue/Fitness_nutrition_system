import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users, Info, Search, Sparkles, MessageSquare, ClipboardList, Apple } from 'lucide-react';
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

export const TrainerClientsPage = () => {
  const { showToast } = useToast();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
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

  const filtered = clients.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(c.fullName || '').toLowerCase().includes(q) ||
      String(c.phone || '').includes(q) ||
      String(c.email || '').toLowerCase().includes(q) ||
      String(c.packageName || '').toLowerCase().includes(q)
    );
  });

  const calcBmi = (weightKg, heightCm) => {
    const w = Number(weightKg);
    const h = Number(heightCm);
    if (!w || !h) return '—';
    return (w / ((h / 100) * (h / 100))).toFixed(1);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Hero Banner Block: Theme Tím / Indigo & Violet */}
      <div className="mb-1">

        <div className="relative z-10 space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-zinc-600" />
            <span>Professional 1-on-1 client management</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
            Your{' '}
            <span className="text-brand-700">
              private clients
            </span>
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Track body metrics, injury history and remaining PT sessions for each client assigned to you.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="p-3 bg-white rounded-2xl border border-zinc-200/80 max-w-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search clients by name, phone or package..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-1.5 outline-none bg-transparent"
          />
        </div>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center border-zinc-200/80 text-xs text-zinc-500">
          <Users className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
          No private clients are assigned to you yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((client) => {
            const total = Number(client.ptSessionsTotal || 0);
            const remaining = Number(client.ptSessionsRemaining || 0);
            const completed = Math.max(0, total - remaining);
            const progressPct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

            return (
              <Card key={`${client.userId}-${client.enrollmentId || 0}`} className="p-6 border-zinc-200/80 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={client.fullName} src={client.avatarUrl} size="md" />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-zinc-900 truncate">{client.fullName}</h3>
                        <p className="text-xs text-zinc-500 truncate">
                          {[client.phone, client.email].filter(Boolean).join(' • ')}
                        </p>
                      </div>
                    </div>
                    <Badge status={client.status || 'ACTIVE'}>{client.status || 'ACTIVE'}</Badge>
                  </div>

                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 text-xs space-y-1">
                    <div className="text-zinc-500">
                      Course / Package: <strong className="text-zinc-800">{client.packageName || '—'}</strong>
                    </div>
                    <div className="text-zinc-500">
                      Valid:{' '}
                      <strong className="text-zinc-800">
                        {client.startDate && client.endDate
                          ? `${formatDate(client.startDate)} → ${formatDate(client.endDate)}`
                          : '—'}
                      </strong>
                    </div>
                  </div>

                  {/* Body Metrics Summary */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 bg-white rounded-xl border border-zinc-100">
                      <span className="text-xs text-zinc-500 block">Latest weight</span>
                      <span className="font-bold text-zinc-800">
                        {client.latestWeightKg !== null && client.latestWeightKg !== undefined
                          ? `${client.latestWeightKg} kg`
                          : '—'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-zinc-100">
                      <span className="text-xs text-zinc-500 block">Body fat</span>
                      <span className="font-bold text-zinc-800">
                        {client.latestBodyFatPct !== null && client.latestBodyFatPct !== undefined
                          ? `${client.latestBodyFatPct}%`
                          : '—'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-zinc-100">
                      <span className="text-xs text-zinc-500 block">Last measured</span>
                      <span className="font-bold text-brand-700">
                        {client.lastRecordDate ? formatDate(client.lastRecordDate) : 'Not measured'}
                      </span>
                    </div>
                  </div>

                  {/* PT Session Progress bar */}
                  {total > 0 ? (
                    <div>
                      <div className="flex justify-between text-xs text-zinc-500 mb-1">
                        <span>PT sessions done:</span>
                        <span className="font-bold text-zinc-800">
                          {completed}/{total} sessions ( {remaining})
                        </span>
                      </div>
                      <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${progressPct}%` }}
                          className="h-full bg-brand-500 rounded-full"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-zinc-500">
                      {client.enrollmentId
                        ? 'This package has no fixed number of PT sessions.'
                        : '1-on-1 PT course'}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-zinc-100 mt-4 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <Link
                      to={`/trainer/consultations?client=${client.userId}`}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-green-50 hover:border-green-300 text-xs font-bold text-zinc-700 hover:text-brand-700 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Chat
                    </Link>
                    <Link
                      to={`/trainer/workout-builder?client=${client.userId}`}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-green-50 hover:border-green-300 text-xs font-bold text-zinc-700 hover:text-brand-700 transition-colors"
                    >
                      <ClipboardList className="w-3.5 h-3.5" /> Workout
                    </Link>
                    <Link
                      to={`/trainer/nutrition-plans?client=${client.userId}`}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-green-50 hover:border-green-300 text-xs font-bold text-zinc-700 hover:text-brand-700 transition-colors"
                    >
                      <Apple className="w-3.5 h-3.5" /> Meal
                    </Link>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    disabled={detailLoading}
                    onClick={() => handleOpenDetail(client.userId)}
                  >
                    <Info className="w-3.5 h-3.5" /> View body stats &amp; medical notes
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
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
                <span className="font-bold text-zinc-800">{selectedClient.email}</span>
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
