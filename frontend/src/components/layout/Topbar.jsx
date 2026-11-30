import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Home, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../common/Avatar';
import { useReminders } from '../common/ReminderBanner';
import { notificationService } from '../../services/notificationService';
import { formatDateTime } from '../../utils/dateUtils';

export const Topbar = ({ title, subtitle, onOpenMobileMenu }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const [showNotifications, setShowNotifications] = useState(false);
  const [serverNotifs, setServerNotifs] = useState([]);

  const isClient = user?.role === 'ROLE_CLIENT';
  const { reminders } = useReminders(location.pathname);

  useEffect(() => {
    if (!isAuthenticated) {
      setServerNotifs([]);
      return;
    }
    let active = true;
    notificationService
      .getMyNotifications()
      .then((list) => {
        if (active) setServerNotifs(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setServerNotifs([]);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, location.pathname]);

  const unreadServerCount = serverNotifs.filter((n) => !n.isRead).length;
  const clientBadgeCount = isClient ? reminders.length + unreadServerCount : 0;
  const hasDanger =
    reminders.some((r) => r.severity === 'danger') ||
    serverNotifs.some((n) => !n.isRead && String(n.severity).toUpperCase() === 'URGENT');

  const handleMarkAsRead = async (notif) => {
    if (notif.isRead) return;
    try {
      await notificationService.markAsRead(notif.id);
      setServerNotifs((prev) => prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)));
    } catch (e) {}
  };

  return (
    <header className="h-14 sm:h-16 bg-white/95 backdrop-blur-sm border-b border-zinc-200 px-4 sm:px-6 flex items-center justify-between gap-2.5 sticky top-0 z-20">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden w-10 h-10 rounded-[10px] border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold text-zinc-900 leading-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden md:block text-xs text-zinc-500 mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <Link
          to="/"
          className="w-10 h-10 rounded-[10px] border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 flex items-center justify-center transition-colors shadow-2xs"
          title="Back to home"
          aria-label="Back to home"
        >
          <Home className="w-4 h-4" />
        </Link>

        {isClient ? (
          <Link
            to="/client/notifications"
            className="relative w-10 h-10 rounded-[10px] border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 flex items-center justify-center transition-colors shadow-2xs"
            title={clientBadgeCount > 0 ? `You have ${clientBadgeCount} notifications` : 'Notifications'}
            aria-label={clientBadgeCount > 0 ? `Notifications: ${clientBadgeCount} items` : 'Notifications'}
          >
            <Bell className="w-4 h-4" />
            {clientBadgeCount > 0 && (
              <span
                className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold leading-[18px] text-center text-white ring-2 ring-white ${
                  hasDanger ? 'bg-red-600' : 'bg-ink'
                }`}
              >
                {clientBadgeCount > 9 ? '9+' : clientBadgeCount}
              </span>
            )}
          </Link>
        ) : (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative w-10 h-10 rounded-[10px] border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadServerCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold leading-[18px] text-center text-ink bg-brand-500 ring-2 ring-white">
                  {unreadServerCount > 9 ? '9+' : unreadServerCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-xl shadow-elevated border border-zinc-200 p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-100 mb-2">
                  <span className="text-sm font-semibold text-zinc-900">
                    Notifications ({unreadServerCount} unread)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    className="text-xs text-brand-700 font-semibold cursor-pointer hover:underline px-2 h-8"
                  >
                    Close
                  </button>
                </div>
                {serverNotifs.length === 0 ? (
                  <p className="text-sm text-zinc-500 text-center py-4">You’re all caught up</p>
                ) : (
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {serverNotifs.map((n) => (
                      <button
                        type="button"
                        key={n.id}
                        onClick={() => handleMarkAsRead(n)}
                        className={`w-full text-left p-2.5 rounded-[10px] text-sm transition-colors cursor-pointer ${
                          n.isRead
                            ? 'bg-white text-zinc-500 hover:bg-zinc-50'
                            : 'bg-brand-50 text-zinc-900 hover:bg-brand-100'
                        }`}
                      >
                        <span className="block leading-snug font-semibold">{n.title}</span>
                        {n.message && <span className="block text-xs text-zinc-600 mt-0.5">{n.message}</span>}
                        <span className="text-xs text-zinc-500 mt-1 block">
                          {formatDateTime(n.createdAt)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="pl-0.5">
          <Avatar name={user?.fullName} role={user?.role} size="sm" src={user?.avatarUrl} />
        </div>
      </div>
    </header>
  );
};

export default Topbar;
