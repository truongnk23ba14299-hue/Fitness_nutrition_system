import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessagesSquare, X, Clock, Dumbbell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { userService } from '../../services/userService';
import { nutritionService } from '../../services/nutritionService';
import { bookingService } from '../../services/bookingService';
import ConsultationChat, { CONSULTATION_POLL_MS } from './ConsultationChat';
import Spinner from '../common/Spinner';
import Avatar from '../common/Avatar';
import Button from '../common/Button';

export const FloatingAskTrainerWidget = () => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  const isClient = isAuthenticated && user?.role === 'ROLE_CLIENT';
  const hideOnRoute =
    location.pathname.startsWith('/client/consultation') ||
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/forgot-password';

  const [open, setOpen] = useState(false);
  const [profileId, setProfileId] = useState(null);
  const [trainers, setTrainers] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [selectedTrainerId, setSelectedTrainerId] = useState('');
  const [hasPendingBooking, setHasPendingBooking] = useState(false);
  const [loadingTrainers, setLoadingTrainers] = useState(false);

  const clientId = user?.id ?? profileId;

  const refreshSummaries = useCallback(async () => {
    if (!isClient) return;
    try {
      const list = await nutritionService.getUnreadSummary();
      setSummaries(Array.isArray(list) ? list : []);
    } catch {
      // Ignore background polling errors
    }
  }, [isClient]);

  const loadTrainersAndBookings = useCallback(async () => {
    if (!isClient) return;
    setLoadingTrainers(true);
    try {
      const [trainerRes, bookingRes, summaryRes] = await Promise.allSettled([
        nutritionService.getMyConsultationTrainers(),
        bookingService.getMyBookings(),
        nutritionService.getUnreadSummary(),
      ]);

      const list =
        trainerRes.status === 'fulfilled' && Array.isArray(trainerRes.value)
          ? trainerRes.value
          : [];
      const sumList =
        summaryRes.status === 'fulfilled' && Array.isArray(summaryRes.value)
          ? summaryRes.value
          : [];

      setTrainers(list);
      setSummaries(sumList);

      if (list.length > 0) {
        setSelectedTrainerId((prev) => {
          if (prev && list.some((t) => String(t.trainerId) === String(prev))) return prev;
          const sumMap = new Map(sumList.map((s) => [String(s.trainerId), s]));
          const sorted = [...list].sort((a, b) => {
            const sa = sumMap.get(String(a.trainerId));
            const sb = sumMap.get(String(b.trainerId));
            const ua = Number(sa?.unreadCount || 0) > 0 ? 1 : 0;
            const ub = Number(sb?.unreadCount || 0) > 0 ? 1 : 0;
            if (ub !== ua) return ub - ua;
            const ta = sa?.lastMessageAt ? new Date(sa.lastMessageAt).getTime() : 0;
            const tb = sb?.lastMessageAt ? new Date(sb.lastMessageAt).getTime() : 0;
            return tb - ta;
          });
          return String(sorted[0].trainerId);
        });
      } else {
        setSelectedTrainerId('');
      }

      const bookings =
        bookingRes.status === 'fulfilled' && Array.isArray(bookingRes.value)
          ? bookingRes.value
          : [];
      setHasPendingBooking(
        bookings.some((b) => String(b.status || '').toUpperCase() === 'PENDING')
      );
    } finally {
      setLoadingTrainers(false);
    }
  }, [isClient]);

  // Fall back to another userId source if AuthContext has no id yet
  useEffect(() => {
    if (!isClient || user?.id) return undefined;
    let active = true;
    userService
      .getMyProfile()
      .then((p) => active && setProfileId(p?.id ?? null))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isClient, user?.id]);

  // Reset on logout
  useEffect(() => {
    if (!isClient) {
      setOpen(false);
      setTrainers([]);
      setSummaries([]);
      setSelectedTrainerId('');
    }
  }, [isClient]);

  // Load trainers & unread messages on login / when the chat opens
  useEffect(() => {
    if (!isClient) return;
    loadTrainersAndBookings();
  }, [isClient, loadTrainersAndBookings]);

    useEffect(() => {
    if (!isClient) return undefined;
    if (open) {
      loadTrainersAndBookings();
      return undefined;
    }
    const t = setTimeout(refreshSummaries, 400);
    return () => clearTimeout(t);
  }, [isClient, open, loadTrainersAndBookings, refreshSummaries]);

  // Poll unread trainer messages every 5s
  useEffect(() => {
    if (!isClient) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshSummaries();
    }, 5000);
    return () => clearInterval(timer);
  }, [isClient, refreshSummaries]);

  // Close on Esc
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Open the chat when the user clicks a CONSULTATION notification
  useEffect(() => {
    const handleOpenWidget = (e) => {
      if (e?.detail?.trainerId) {
        setSelectedTrainerId(String(e.detail.trainerId));
      }
      setOpen(true);
    };
    window.addEventListener('fitlife:open-ask-trainer', handleOpenWidget);
    return () => window.removeEventListener('fitlife:open-ask-trainer', handleOpenWidget);
  }, []);

  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [String(s.trainerId), s])),
    [summaries]
  );

  const totalUnread = useMemo(
    () => summaries.reduce((sum, s) => sum + (Number(s?.unreadCount) || 0), 0),
    [summaries]
  );

  const selectedTrainer =
    trainers.find((t) => String(t.trainerId) === String(selectedTrainerId)) || trainers[0] || null;

  if (!isClient || hideOnRoute) return null;

  return (
    <>
            {/* Icon-only round button in the bottom-right corner */}
      {!open && (
        <div className="fixed bottom-5 right-5 z-40 group">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={
              totalUnread > 0
                ? `Ask your trainer (${totalUnread} unread)`
                : 'Ask your trainer'
            }
            className={`relative w-14 h-14 rounded-full bg-ink text-white shadow-elevated flex items-center justify-center hover:bg-ink-700 hover:scale-105 active:scale-95 transition-all cursor-pointer ${
              totalUnread > 0
                ? 'ring-4 ring-rose-500/30 border border-rose-400/60'
                : 'border border-white/15'
            }`}
          >
            <span className="w-10 h-10 rounded-full bg-brand-500 text-ink flex items-center justify-center">
              <MessagesSquare className="w-5 h-5" />
            </span>

            {totalUnread > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 opacity-75 animate-ping"
                />
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold flex items-center justify-center ring-2 ring-white shadow-sm">
                  {totalUnread > 9 ? '9+' : totalUnread}
                </span>
              </>
            )}
          </button>

          <span
            role="tooltip"
            className="pointer-events-none absolute right-0 bottom-full mb-2 whitespace-nowrap rounded-xl bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100"
          >
            {totalUnread > 0
              ? `${totalUnread} new message${totalUnread > 1 ? 's' : ''} from trainer`
              : 'Ask your trainer'}
          </span>
        </div>
      )}
      {/* Floating chat panel, bottom-right */}
      {open && (
        <div
          role="dialog"
          aria-label="Ask your trainer"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[410px] h-[560px] max-h-[calc(100vh-2rem)] bg-white rounded-3xl shadow-2xl border border-zinc-200/90 flex flex-col overflow-hidden"
        >
          {/* Header widget */}
          <div className="px-4 py-3 bg-ink text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-brand-500 text-ink flex items-center justify-center shrink-0">
                <MessagesSquare className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight truncate">Ask your trainer</p>
                <p className="text-[11px] text-zinc-300 truncate">
                  1-on-1 nutrition &amp; workout coaching
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="w-8 h-8 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Trainer picker when there are multiple trainers */}
          {trainers.length > 1 && (
            <div className="px-3 py-2 border-b border-zinc-100 bg-zinc-50 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {trainers.map((t) => {
                const active = String(t.trainerId) === String(selectedTrainer?.trainerId);
                const unread = Number(summaryMap.get(String(t.trainerId))?.unreadCount || 0);
                return (
                  <button
                    key={t.trainerId}
                    type="button"
                    onClick={() => setSelectedTrainerId(String(t.trainerId))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      active
                        ? 'bg-green-50 text-green-900 border-brand-500'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    <Avatar src={t.avatarUrl} name={t.fullName} size="xs" />
                    <span>{t.fullName}</span>
                    {unread > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Chat content */}
          <div className="flex-1 min-h-0 flex flex-col p-2.5 bg-zinc-50/70">
            {!clientId || (loadingTrainers && trainers.length === 0) ? (
              <div className="flex-1 flex items-center justify-center">
                <Spinner size="md" />
              </div>
            ) : !selectedTrainer ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-5 bg-white rounded-2xl border border-zinc-200/80 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center">
                  {hasPendingBooking ? <Clock className="w-6 h-6" /> : <Dumbbell className="w-6 h-6" />}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-zinc-900">
                    {hasPendingBooking
                      ? 'Your PT request is pending approval'
                      : 'No assigned personal trainer yet'}
                  </p>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    {hasPendingBooking
                      ? 'Once confirmed, 1-on-1 chat with your trainer will open here.'
                      : 'Book a PT course to start chatting 1-on-1 about meals and workouts.'}
                  </p>
                </div>
                <Link
                  to={hasPendingBooking ? '/client/my-bookings' : '/client/book-pt'}
                  onClick={() => setOpen(false)}
                >
                  <Button variant="primary" size="sm">
                    {hasPendingBooking ? 'View my bookings' : 'Book a PT course'}
                  </Button>
                </Link>
              </div>
            ) : (
              <ConsultationChat
                key={selectedTrainer.trainerId}
                clientId={clientId}
                trainerId={selectedTrainer.trainerId}
                compact
                className="flex-1 min-h-0 rounded-2xl"
                title={selectedTrainer.fullName}
                subtitle={
                  selectedTrainer.specialty
                    ? `${selectedTrainer.specialty} • Updates every ${CONSULTATION_POLL_MS / 1000}s`
                    : `Updates every ${CONSULTATION_POLL_MS / 1000}s`
                }
                emptyHint={`Send ${selectedTrainer.fullName} a question, e.g. 'What should I eat before workout?'`}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default FloatingAskTrainerWidget;