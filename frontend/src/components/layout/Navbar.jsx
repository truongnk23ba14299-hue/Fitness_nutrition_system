import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Dumbbell,
  ShoppingBag,
  User,
  LogOut,
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
  Calendar,
  Package,
  ChevronRight,
  Bell,
  Clock,
  TrendingUp,
  ClipboardList,
  Salad,
  MessagesSquare,
  CreditCard,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import Avatar from '../common/Avatar';
import { useReminders } from '../common/ReminderBanner';
import { notificationService } from '../../services/notificationService';
import { formatDateTime } from '../../utils/dateUtils';

const CLIENT_ACCOUNT_MENU = [
  { to: '/client/profile', label: 'Profile', icon: User },
  { to: '/client/book-pt', label: 'Book PT', icon: Calendar },
  { to: '/client/my-bookings', label: 'My bookings', icon: Clock },
  { to: '/client/progress', label: 'Body progress', icon: TrendingUp },
  { to: '/client/diary', label: 'Calorie diary', icon: ClipboardList },
  { to: '/client/meals', label: 'Meal library', icon: Salad },
  { to: '/client/consultation', label: 'Ask your trainer', icon: MessagesSquare },
  { to: '/client/my-packages', label: 'Packages & QR code', icon: Package },
  { to: '/client/my-orders', label: 'Orders', icon: ShoppingBag },
  { to: '/client/payment-history', label: 'Payment history', icon: CreditCard },
  { to: '/client/settings', label: 'Change password', icon: KeyRound },
];

export const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [serverNotifs, setServerNotifs] = useState([]);
  const actionsRef = useRef(null);

  const isClient = user?.role === 'ROLE_CLIENT';
  const { reminders } = useReminders(location.pathname);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setNotifDropdownOpen(false);
  }, [location.pathname]);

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

  useEffect(() => {
    if (!userDropdownOpen && !notifDropdownOpen) return undefined;
    const handlePointerDown = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
        setNotifDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setUserDropdownOpen(false);
        setNotifDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [userDropdownOpen, notifDropdownOpen]);

  const unreadServerCount = serverNotifs.filter((n) => !n.isRead).length;
  const notifCount = isClient ? reminders.length + unreadServerCount : unreadServerCount;

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      try {
        await notificationService.markAsRead(notif.id);
        setServerNotifs((prev) => prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)));
      } catch (e) {}
    }
    if (notif.link) {
      setNotifDropdownOpen(false);
      navigate(notif.link);
    }
  };

  // `short` labels are used on medium-wide screens (lg) so every link stays on one line
  const navLinks = [
    { label: 'Home', path: '/' },
    { label: 'Packages', path: '/packages' },
    { label: 'Trainer', short: 'HLV', path: '/trainers' },
    { label: 'Equipment & exercises', short: 'Exercises', path: '/equipments' },
    { label: 'Nutrition shop', short: 'Shop', path: '/products' },
    { label: 'About us', short: 'About', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'ROLE_ADMIN') return '/admin/dashboard';
    if (user.role === 'ROLE_STAFF') return '/staff/dashboard';
    if (user.role === 'ROLE_TRAINER') return '/trainer/dashboard';
    return '/client/profile';
  };

  const getRoleDisplayName = (r) => {
    switch (r) {
      case 'ROLE_ADMIN': return 'Administrator';
      case 'ROLE_STAFF': return 'Front desk';
      case 'ROLE_TRAINER': return 'Trainer';
      default: return 'Member';
    }
  };

  const shouldShowCart = isAuthenticated && (user?.role === 'ROLE_CLIENT' || user?.role === 'ROLE_ADMIN');

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[72px] gap-2 sm:gap-4">
          
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0 select-none">
            <div className="w-9 h-9 rounded-[10px] bg-brand-500 flex items-center justify-center text-ink group-hover:bg-brand-600 transition-colors">
              <Dumbbell className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
            </div>
            <div>
              <span className="heading-display text-2xl text-ink">
                FitLife
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex flex-1 min-w-0 items-center justify-center gap-0.5 xl:gap-1">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  title={link.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-2.5 xl:px-3 h-10 inline-flex items-center rounded-[10px] text-sm whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-zinc-900 font-semibold bg-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 font-medium'
                  }`}
                >
                  <span className="xl:hidden">{link.short || link.label}</span>
                  <span className="hidden xl:inline">{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Icons & Profile */}
          <div ref={actionsRef} className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">

            {/* Shopping Cart Button */}
            {shouldShowCart && (
              <Link
                to="/cart"
                className="relative w-10 h-10 rounded-[10px] border border-zinc-200 hover:bg-zinc-50 text-zinc-700 flex items-center justify-center transition-colors shadow-2xs"
                aria-label="Cart"
              >
                <ShoppingBag className="w-4 h-4" />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 bg-brand-500 text-ink text-xs font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center ring-2 ring-white">
                    {totalItems > 99 ? '99+' : totalItems}
                  </span>
                )}
              </Link>
            )}

            {/* Notification Bell & User Profile */}
            {isAuthenticated ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifDropdownOpen((prev) => !prev);
                      setUserDropdownOpen(false);
                    }}
                    className="relative w-10 h-10 rounded-[10px] border border-zinc-200 hover:bg-zinc-50 text-zinc-700 flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                    title={notifCount > 0 ? `You have ${notifCount} notifications` : 'Notifications'}
                    aria-label={notifCount > 0 ? `Notifications: ${notifCount} items` : 'Notifications'}
                  >
                    <Bell className="w-4 h-4" />
                    {notifCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-xs font-bold leading-[18px] text-center ring-2 ring-white">
                        {notifCount > 9 ? '9+' : notifCount}
                      </span>
                    )}
                  </button>

                  {notifDropdownOpen && (
                    <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-2xl shadow-elevated border border-zinc-200/80 p-3 z-50">
                      <div className="flex items-center justify-between pb-2 border-b border-zinc-100 mb-2">
                        <span className="text-sm font-semibold text-zinc-900">
                          Notifications {notifCount > 0 ? `(${notifCount})` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNotifDropdownOpen(false)}
                          className="text-xs text-brand-700 font-semibold cursor-pointer hover:underline px-2 h-7"
                        >
                          Close
                        </button>
                      </div>

                      {reminders.length === 0 && serverNotifs.length === 0 ? (
                        <p className="text-sm text-zinc-500 text-center py-5">You’re all caught up</p>
                      ) : (
                        <div className="space-y-1.5 max-h-72 overflow-y-auto">
                          {isClient &&
                            reminders.map((r) => (
                              <Link
                                key={r.id}
                                to={r.link || '/client/notifications'}
                                onClick={() => setNotifDropdownOpen(false)}
                                className="block w-full text-left p-2.5 rounded-[10px] text-sm bg-rose-50/70 hover:bg-rose-50 text-zinc-900 transition-colors"
                              >
                                <span className="block leading-snug font-semibold">{r.title}</span>
                                {r.message && (
                                  <span className="block text-xs text-zinc-600 mt-0.5 line-clamp-2">{r.message}</span>
                                )}
                              </Link>
                            ))}

                          {serverNotifs.slice(0, 8).map((n) => (
                            <button
                              type="button"
                              key={n.id}
                              onClick={() => handleNotificationClick(n)}
                              className={`w-full text-left p-2.5 rounded-[10px] text-sm transition-colors cursor-pointer ${
                                n.isRead
                                  ? 'bg-white text-zinc-500 hover:bg-zinc-50'
                                  : 'bg-brand-50 text-zinc-900 hover:bg-brand-100'
                              }`}
                            >
                              <span className="block leading-snug font-semibold">{n.title}</span>
                              {n.message && (
                                <span className="block text-xs text-zinc-600 mt-0.5 line-clamp-2">{n.message}</span>
                              )}
                              <span className="text-xs text-zinc-500 mt-1 block">
                                {formatDateTime(n.createdAt)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {isClient && (
                        <div className="border-t border-zinc-100 pt-2 mt-2">
                          <Link
                            to="/client/notifications"
                            onClick={() => setNotifDropdownOpen(false)}
                            className="flex items-center justify-center gap-1.5 w-full py-2 text-xs font-semibold text-brand-700 hover:bg-zinc-50 rounded-lg transition-colors"
                          >
                            <span>View all notifications</span>
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="h-6 w-px bg-zinc-200 hidden sm:block" aria-hidden="true" />

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen((prev) => !prev);
                      setNotifDropdownOpen(false);
                    }}
                    className="flex items-center gap-1.5 sm:gap-2 p-1.5 sm:pr-2.5 rounded-xl border border-zinc-200/80 hover:bg-zinc-50 transition-colors cursor-pointer"
                    aria-label="My account"
                  >
                    <Avatar name={user?.fullName} role={user?.role} size="sm" src={user?.avatarUrl} />
                    <div className="hidden sm:block lg:hidden xl:block text-left">
                      <p className="text-xs font-semibold text-zinc-800 truncate max-w-[120px] whitespace-nowrap">
                        {user?.fullName}
                      </p>
                      <p className="text-xs text-zinc-500 font-medium whitespace-nowrap">
                        {getRoleDisplayName(user?.role)}
                      </p>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400 hidden sm:block" />
                  </button>

                  {/* Dropdown Menu */}
                  {userDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-elevated border border-zinc-200/80 p-2 z-50">
                      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-zinc-100 mb-1">
                        <Avatar name={user?.fullName} role={user?.role} size="md" src={user?.avatarUrl} />
                        <div className="truncate">
                          <p className="text-sm font-semibold text-zinc-900 truncate">{user?.fullName}</p>
                          <p className="text-xs text-zinc-500 truncate">{user?.email}</p>
                        </div>
                      </div>

                      <div className="py-1 space-y-0.5 max-h-[60vh] overflow-y-auto">
                        {isClient ? (
                          CLIENT_ACCOUNT_MENU.map((item) => {
                            const Icon = item.icon;
                            const active = location.pathname === item.to;
                            return (
                              <Link
                                key={item.to}
                                to={item.to}
                                onClick={() => setUserDropdownOpen(false)}
                                className={`flex items-center gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors ${
                                  active
                                    ? 'bg-zinc-100 text-zinc-900 font-semibold'
                                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                                }`}
                              >
                                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand-600' : 'text-zinc-400'}`} aria-hidden="true" />
                                <span>{item.label}</span>
                              </Link>
                            );
                          })
                        ) : (
                          <Link
                            to={getDashboardPath()}
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 rounded-lg transition-colors"
                          >
                            <LayoutDashboard className="w-4 h-4 text-brand-600" aria-hidden="true" />
                            Dashboard
                          </Link>
                        )}
                      </div>

                      <div className="border-t border-zinc-100 pt-1 mt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUserDropdownOpen(false);
                            logout();
                            navigate('/login');
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="hidden sm:inline-flex items-center h-10 px-4 rounded-[10px] text-sm font-semibold text-zinc-900 hover:bg-zinc-100 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center h-10 px-4 rounded-[10px] bg-ink hover:bg-ink-700 text-white text-sm font-semibold transition-colors"
                >
                  Tham gia
                </Link>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden w-10 h-10 rounded-[10px] border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-200 bg-white px-4 pt-3 pb-6 space-y-2 shadow-elevated max-h-[calc(100dvh-4rem)] overflow-y-auto">
          <div className="space-y-1">
            {navLinks.map((link) => {
              const active = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-zinc-100 text-zinc-900'
                      : 'text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <span>{link.label}</span>
                  <ChevronRight className={`w-4 h-4 ${active ? 'text-brand-600' : 'text-zinc-300'}`} aria-hidden="true" />
                </Link>
              );
            })}
          </div>

          {isAuthenticated ? (
            isClient ? (
              <div className="pt-3 border-t border-zinc-100 space-y-1">
                <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Account
                </p>
                <Link
                  to="/client/notifications"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                    <span>Notifications</span>
                  </span>
                  {notifCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-xs font-bold leading-5 text-center">
                      {notifCount > 9 ? '9+' : notifCount}
                    </span>
                  )}
                </Link>
                {CLIENT_ACCOUNT_MENU.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      <Icon className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                    navigate('/login');
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <div className="pt-3 border-t border-zinc-100 space-y-2">
                <Link
                  to={getDashboardPath()}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 w-full h-12 px-4 rounded-[10px] bg-brand-500 hover:bg-brand-600 text-ink text-sm font-semibold"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Go to {getRoleDisplayName(user?.role).toLowerCase()}</span>
                </Link>
              </div>
            )
          ) : (
            <div className="pt-3 border-t border-zinc-100 grid grid-cols-2 gap-2.5">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center h-12 rounded-[10px] border border-zinc-300 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center h-12 rounded-[10px] bg-brand-500 hover:bg-brand-600 text-sm font-semibold text-ink"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
