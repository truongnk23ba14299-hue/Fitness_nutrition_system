import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessagesSquare, Sparkles, Search, Users } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { trainerService } from '../../services/trainerService';
import { nutritionService } from '../../services/nutritionService';
import { getApiErrorMessage } from '../../services/api';
import ConsultationChat, { CONSULTATION_POLL_MS } from '../../components/nutrition/ConsultationChat';
import Avatar from '../../components/common/Avatar';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';

export const TrainerConsultationPage = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [clients, setClients] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');

  const selectedId = searchParams.get('client') || '';

  const refreshSummaries = useCallback(async () => {
    try {
      const list = await nutritionService.getUnreadSummary();
      setSummaries(Array.isArray(list) ? list : []);
    } catch {
      // Bỏ qua lỗi polling nền
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.allSettled([trainerService.getMyClients(), nutritionService.getUnreadSummary()])
      .then(([clientsRes, summaryRes]) => {
        if (!active) return;
        const list = clientsRes.status === 'fulfilled' && Array.isArray(clientsRes.value)
          ? clientsRes.value
          : [];
        if (clientsRes.status === 'rejected') {
          showToast(getApiErrorMessage(clientsRes.reason, 'Couldn’t load clients.'), 'error');
        }
        const sumList = summaryRes.status === 'fulfilled' && Array.isArray(summaryRes.value)
          ? summaryRes.value
          : [];
        setClients(list);
        setSummaries(sumList);

        if (!searchParams.get('client') && list.length > 0) {
          const sumMap = new Map(sumList.map((s) => [String(s.clientId), s]));
          const sorted = [...list].sort((a, b) => {
            const sa = sumMap.get(String(a.userId));
            const sb = sumMap.get(String(b.userId));
            const ua = Number(sa?.unreadCount || 0) > 0 ? 1 : 0;
            const ub = Number(sb?.unreadCount || 0) > 0 ? 1 : 0;
            if (ub !== ua) return ub - ua;
            const ta = sa?.lastMessageAt ? new Date(sa.lastMessageAt).getTime() : 0;
            const tb = sb?.lastMessageAt ? new Date(sb.lastMessageAt).getTime() : 0;
            return tb - ta;
          });
          setSearchParams({ client: String(sorted[0].userId) }, { replace: true });
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshSummaries();
    }, 10000);
    return () => clearInterval(timer);
  }, [refreshSummaries]);

  useEffect(() => {
    if (!selectedId) return;
    const t = setTimeout(refreshSummaries, 500);
    return () => clearTimeout(t);
  }, [selectedId, refreshSummaries]);

  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [String(s.clientId), s])),
    [summaries]
  );

  const sortedClients = useMemo(() => {
    return [...clients].sort((a, b) => {
      const sa = summaryMap.get(String(a.userId));
      const sb = summaryMap.get(String(b.userId));
      const ua = Number(sa?.unreadCount || 0) > 0 ? 1 : 0;
      const ub = Number(sb?.unreadCount || 0) > 0 ? 1 : 0;
      if (ub !== ua) return ub - ua;
      const ta = sa?.lastMessageAt ? new Date(sa.lastMessageAt).getTime() : 0;
      const tb = sb?.lastMessageAt ? new Date(sb.lastMessageAt).getTime() : 0;
      return tb - ta;
    });
  }, [clients, summaryMap]);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return sortedClients;
    return sortedClients.filter(
      (c) => (c.fullName || '').toLowerCase().includes(kw) || (c.email || '').toLowerCase().includes(kw)
    );
  }, [sortedClients, keyword]);

  const selected = clients.find((c) => String(c.userId) === String(selectedId));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="mb-1">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-brand-700" />
            <span>1-on-1 nutrition coaching</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight flex items-center gap-3">
            <MessagesSquare className="w-8 h-8 text-brand-700" /> Client message inbox
          </h2>
          <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
            Answer diet questions from your clients. New messages refresh every {CONSULTATION_POLL_MS / 1000} seconds.
          </p>
        </div>
      </div>

      {loading ? (
        <Spinner size="lg" className="my-12" />
      ) : clients.length === 0 ? (
        <EmptyState icon={Users} title="No clients yet" description="You don’t have any private clients to coach yet." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Danh sách học viên */}
          <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-hidden flex flex-col">
            <div className="p-3 border-b border-zinc-100">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Search clients..."
                  className="w-full bg-zinc-50 text-sm rounded-xl border border-zinc-200 pl-9 pr-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
            </div>
            <div className="max-h-[240px] lg:max-h-[62vh] overflow-y-auto divide-y divide-zinc-100">
              {filtered.map((c) => {
                const active = String(c.userId) === String(selectedId);
                const sum = summaryMap.get(String(c.userId));
                const unread = Number(sum?.unreadCount || 0);
                return (
                  <button
                    key={c.userId}
                    type="button"
                    onClick={() => setSearchParams({ client: String(c.userId) })}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-colors ${
                      active ? 'bg-green-50' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <Avatar src={c.avatarUrl} name={c.fullName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-sm font-bold truncate ${active ? 'text-brand-700' : 'text-zinc-800'}`}>
                          {c.fullName}
                        </p>
                        {unread > 0 && (
                          <span className="shrink-0 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                            {unread > 9 ? '9+' : unread}
                          </span>
                        )}
                      </div>
                      <p className={`text-xs truncate ${unread > 0 ? 'font-semibold text-zinc-800' : 'text-zinc-500'}`}>
                        {sum?.lastMessage || c.packageName || c.email}
                      </p>
                    </div>
                  </button>
                );
              })}
              {filtered.length === 0 && <p className="p-4 text-xs text-zinc-500 text-center">No clients found.</p>}
            </div>
          </div>

          {/* Khung chat */}
          <div className="lg:col-span-2">
            {selected ? (
              <ConsultationChat
                key={selected.userId}
                clientId={selected.userId}
                title={selected.fullName}
                subtitle={[selected.packageName, selected.phone].filter(Boolean).join(' • ')}
                emptyHint="No messages with this client yet. Send a hello or your first nutrition tip."
              />
            ) : (
              <EmptyState icon={MessagesSquare} title="Choose a client" description="Choose a client from the list on the left to see the conversation." />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TrainerConsultationPage;
