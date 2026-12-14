import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCircle2, Trash2, Sparkles, ArrowRight, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { notificationService } from '../../services/notificationService';
import { getApiErrorMessage } from '../../services/api';
import Card from '../../components/common/Card';
import Spinner from '../../components/common/Spinner';
import { formatDateTime } from '../../utils/dateUtils';
import { useReminders, ReminderIcon, REMINDER_SEVERITY_STYLES } from '../../components/common/ReminderBanner';

export const NotificationsPage = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { reminders, dismiss: dismissReminder } = useReminders();
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const list = await notificationService.getMyNotifications();
      setNotifs(list);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load notifications.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      showToast('All marked as read.', 'info');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t update read status.'), 'error');
    }
  };

    const handleClickNotif = async (n) => {
    if (!n.isRead) {
      try {
        await notificationService.markAsRead(n.id);
        setNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      } catch (err) {}
    }
    const isConsultation =
      String(n.type || '').toUpperCase() === 'CONSULTATION' ||
      String(n.link || '').startsWith('/client/consultation');
    if (isConsultation) {
      window.dispatchEvent(new CustomEvent('fitlife:open-ask-trainer'));
      return;
    }
    if (n.link) {
      navigate(n.link);
    }
  };

  const deleteNotif = async (e, id) => {
    e.stopPropagation();
    try {
      await notificationService.deleteNotification(id);
      setNotifs((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the notification.'), 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Hero Banner Block */}
      <div className="mb-1">

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-rose-700" />
              <span>Messages &amp; system alerts</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-zinc-900">
              Notification{' '}
              <span className="text-brand-700">
                center &amp; reminders
              </span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Real-time updates from the server about your package, VietQR payments, PT bookings and orders.
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={markAllRead}
              disabled={notifs.every((n) => n.isRead)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-zinc-50 disabled:opacity-50 text-zinc-900 font-semibold text-xs border border-zinc-200 transition-all cursor-pointer shadow-lg hover:border-rose-200"
            >
              <CheckCircle2 className="w-4 h-4 text-brand-600" />
              <span>Mark all as read</span>
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {reminders.length > 0 && (
          <div className="flex items-center gap-2 px-1 pt-1">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Automatic reminders from your package &amp; PT bookings
            </span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
              {reminders.length}
            </span>
          </div>
        )}

        {reminders.map((r) => {
          const s = REMINDER_SEVERITY_STYLES[r.severity] || REMINDER_SEVERITY_STYLES.info;
          return (
            <div key={r.id} className={`p-4 rounded-2xl border shadow-card transition-all duration-200 ${s.container}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${s.icon}`}>
                    <ReminderIcon reminder={r} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-zinc-900">{r.title}</h4>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${s.labelClass}`}>
                        {s.label}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 leading-relaxed ${s.message}`}>{r.message}</p>
                    {r.link && (
                      <Link
                        to={r.link}
                        className={`mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${s.action}`}
                      >
                        <span>{r.linkLabel || 'View details'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => dismissReminder(r.id)}
                  className="text-zinc-500 hover:text-rose-500 transition-colors p-1 cursor-pointer"
                  title="Hide reminders"
                  aria-label="Hide reminders"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}

        <div className="px-1 pt-2 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            System notifications ({notifs.length})
          </span>
        </div>

        {loading ? (
          <Spinner size="md" className="my-8" />
        ) : notifs.length === 0 ? (
          <Card className="p-10 text-center text-xs text-zinc-500 border-zinc-200/80">
            <Bell className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
            You have no system notifications.
          </Card>
        ) : (
          notifs.map((n) => (
            <Card
              key={n.id}
              onClick={() => handleClickNotif(n)}
              className={`p-4 border-zinc-200/80 transition-all cursor-pointer ${
                !n.isRead ? 'bg-green-50/40 border-green-200/80 hover:bg-green-50/60' : 'bg-white hover:bg-zinc-50/60'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      String(n.severity).toUpperCase() === 'URGENT'
                        ? 'bg-rose-50 text-rose-600'
                        : String(n.severity).toUpperCase() === 'WARNING'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-green-50 text-green-600'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-zinc-900">{n.title}</h4>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-600 mt-1 leading-relaxed">{n.message}</p>
                    <span className="text-xs text-zinc-500 mt-2 block">
                      {n.createdAt ? formatDateTime(n.createdAt) : ''}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => deleteNotif(e, n.id)}
                  className="text-zinc-500 hover:text-rose-500 transition-colors p-1 cursor-pointer shrink-0"
                  title="Delete notification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
