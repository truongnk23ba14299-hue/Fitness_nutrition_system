import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MessagesSquare,
  Search,
  RefreshCw,
  Phone,
  Mail,
  Clock,
  CheckCircle2,
  PhoneCall,
  Sparkles,
  Inbox,
} from 'lucide-react';
import { leadService } from '../../services/leadService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/dateUtils';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';

const STATUS_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'NEW', label: 'New' },
  { id: 'CONTACTED', label: 'Contacted' },
  { id: 'CLOSED', label: 'Done' },
];

const STATUS_BADGE = {
  NEW: { label: 'New', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  CONTACTED: { label: 'Contacted', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  CLOSED: { label: 'Done', cls: 'bg-green-50 text-green-800 border-green-200' },
};

export const LeadsManagementPage = () => {
  const { showToast } = useToast();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [keyword, setKeyword] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const data = await leadService.getAllLeads();
      setLeads(data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load consultation requests.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const handleStatusChange = async (lead, nextStatus) => {
    setUpdatingId(lead.id);
    try {
      const updated = await leadService.updateLeadStatus(lead.id, nextStatus);
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, ...(updated || {}), status: nextStatus } : l)));
      showToast(`Updated request #${lead.id} to "${STATUS_BADGE[nextStatus]?.label || nextStatus}".`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update the request status.'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = useMemo(() => {
    const map = { ALL: leads.length, NEW: 0, CONTACTED: 0, CLOSED: 0 };
    for (const l of leads) {
      const s = String(l.status || 'NEW').toUpperCase();
      if (map[s] !== undefined) map[s] += 1;
    }
    return map;
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return leads.filter((l) => {
      const st = String(l.status || 'NEW').toUpperCase();
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!kw) return true;
      return (
        (l.fullName && l.fullName.toLowerCase().includes(kw)) ||
        (l.phone && l.phone.toLowerCase().includes(kw)) ||
        (l.email && l.email.toLowerCase().includes(kw)) ||
        (l.topic && l.topic.toLowerCase().includes(kw)) ||
        (l.message && l.message.toLowerCase().includes(kw))
      );
    });
  }, [leads, statusFilter, keyword]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner */}
      <div className="mb-1">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-brand-700" />
              <span>Customer care · Leads</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-3">
              <MessagesSquare className="w-7 h-7 text-brand-700" /> Consultation requests
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 max-w-2xl">
              Receive and follow up on visitors who left their details on the Contact page (<code className="font-mono">/api/leads</code>).
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={loadLeads}
            className="shrink-0 bg-white text-zinc-900 border-zinc-200 hover:bg-zinc-50"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4 border-zinc-200/80">
          <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Total requests</p>
          <p className="text-2xl font-extrabold text-zinc-900 mt-1 tabular-nums">{counts.ALL}</p>
        </Card>
        <Card className="p-4 border-amber-200/90 bg-amber-50/40">
          <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">New</p>
          <p className="text-2xl font-extrabold text-amber-900 mt-1 tabular-nums">{counts.NEW}</p>
        </Card>
        <Card className="p-4 border-sky-200/90 bg-sky-50/40">
          <p className="text-xs font-bold text-sky-700 uppercase tracking-wider">Contacted</p>
          <p className="text-2xl font-extrabold text-sky-900 mt-1 tabular-nums">{counts.CONTACTED}</p>
        </Card>
        <Card className="p-4 border-green-200/90 bg-green-50/40">
          <p className="text-xs font-bold text-brand-700 uppercase tracking-wider">Done</p>
          <p className="text-2xl font-extrabold text-zinc-900 mt-1 tabular-nums">{counts.CLOSED}</p>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="p-4 rounded-2xl bg-white border border-zinc-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by name, phone, email, topic..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full bg-zinc-50 text-xs pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`shrink-0 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {f.label} ({counts[f.id] ?? 0})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : filteredLeads.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No consultation requests yet"
          description="Requests sent from the Contact page will appear here for the front desk and admins to handle."
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {filteredLeads.map((l) => {
              const st = STATUS_BADGE[l.status] || STATUS_BADGE.NEW;
              return (
                <Card key={l.id} className="p-4 space-y-3 border-zinc-200/90">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-zinc-900 text-sm">#{l.id} · {l.fullName}</span>
                      <p className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatDateTime(l.createdAt)}
                      </p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>

                  <div className="text-xs space-y-1 text-zinc-700 bg-zinc-50 p-3 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-brand-600" />
                      <a href={`tel:${l.phone}`} className="font-bold text-brand-700 hover:underline">
                        {l.phone}
                      </a>
                    </div>
                    {l.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{l.email}</span>
                      </div>
                    )}
                    <p className="font-semibold text-zinc-900 pt-1">{l.topic || 'General enquiry'}</p>
                    <p className="text-zinc-600 leading-relaxed">{l.message}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {l.status !== 'CONTACTED' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        disabled={updatingId === l.id}
                        onClick={() => handleStatusChange(l, 'CONTACTED')}
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Contacted
                      </Button>
                    )}
                    {l.status !== 'CLOSED' && (
                      <Button
                        variant="emerald"
                        size="sm"
                        className="flex-1"
                        disabled={updatingId === l.id}
                        onClick={() => handleStatusChange(l, 'CLOSED')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Done
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3">Customer</th>
                    <th className="pb-3">Contact</th>
                    <th className="pb-3">Topic &amp; message</th>
                    <th className="pb-3">Time</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Resolve</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700">
                  {filteredLeads.map((l) => {
                    const st = STATUS_BADGE[l.status] || STATUS_BADGE.NEW;
                    return (
                      <tr key={l.id} className="align-top hover:bg-zinc-50/50">
                        <td className="py-3.5 pr-3">
                          <span className="font-bold text-zinc-900 block">#{l.id} · {l.fullName}</span>
                        </td>
                        <td className="py-3.5 pr-3 whitespace-nowrap">
                          <a href={`tel:${l.phone}`} className="font-bold text-brand-700 hover:underline block">
                            {l.phone}
                          </a>
                          {l.email && <span className="text-xs text-zinc-500">{l.email}</span>}
                        </td>
                        <td className="py-3.5 pr-4 max-w-md">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-bold text-xs mb-1">
                            {l.topic || 'General enquiry'}
                          </span>
                          <p className="text-zinc-600 leading-relaxed">{l.message}</p>
                        </td>
                        <td className="py-3.5 pr-3 whitespace-nowrap text-zinc-500">
                          {formatDateTime(l.createdAt)}
                        </td>
                        <td className="py-3.5 pr-3 whitespace-nowrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${st.cls}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap space-x-1.5">
                          {l.status !== 'CONTACTED' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={updatingId === l.id}
                              onClick={() => handleStatusChange(l, 'CONTACTED')}
                            >
                              <PhoneCall className="w-3.5 h-3.5" /> Contacted
                            </Button>
                          )}
                          {l.status !== 'CLOSED' ? (
                            <Button
                              variant="emerald"
                              size="sm"
                              disabled={updatingId === l.id}
                              onClick={() => handleStatusChange(l, 'CLOSED')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Done
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={updatingId === l.id}
                              onClick={() => handleStatusChange(l, 'NEW')}
                            >
                              Reopen
                            </Button>
                          )}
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
    </div>
  );
};

export default LeadsManagementPage;
