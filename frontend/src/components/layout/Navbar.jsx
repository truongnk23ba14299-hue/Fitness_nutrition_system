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
  Activity,
  Apple,
  Settings,
  Bell,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { notificationService } from '../../services/notificationService';
import Avatar from '../common/Avatar';

export const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!userDropdownOpen) return undefined;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setUserDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [userDropdownOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const handleEscape = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'ROLE_CLIENT') {
      setUnreadNotifs(0);
      return undefined;
    }
    let active = true;
    notificationService
      .getMyNotifications()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setUnreadNotifs(list.filter((n) => !n.isRead).length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.role, location.pathname]);

  const navLinks = [
    { label: 'Home', path: '/' },
    { label: 'Packages', path: '/packages' },
    { label: 'Trainers', path: '/trainers' },
    { label: 'Equipment & exercises', short: 'Exercises', path: '/equipments' },
    { label: 'Nutrition shop', short: 'Shop', path: '/products' },
    { label: 'About us', short: 'About', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  const clientDropdownItems = [
    {
      to: '/client/dashboard',
      label: 'Overview',
      desc: 'Package, next session, today’s calories',
      icon: LayoutDashboard,
    },
    {
      to: '/client/profile',
      label: 'Profile',
      desc: 'Body info & BMI',
      icon: User,
    },
    {
      to: '/client/training',
      label: 'Training',
      desc: 'Book PT, my bookings, body progress',
      icon: Activity,
    },
    {
      to: '/client/nutrition',
      label: 'Nutrition',
      desc: 'Calorie diary, meal library, ask your trainer',
      icon: Apple,
    },
    {
      to: '/client/account',
      label: 'Account',
      desc: 'Packages & QR code, orders, payments, password',
      icon: Settings,
    },
  ];

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'ROLE_ADMIN') return '/admin/dashboard';
    if (user.role === 'ROLE_STAFF') return '/staff/dashboard';
    if (user.role === 'ROLE_TRAINER') return '/trainer/dashboard';
    return '/client/dashboard';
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
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-[72px] gap-2 sm:gap-4">
            {/* Brand Logo */}
            <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0 select-none">
              <div className="w-9 h-9 rounded-[10px] bg-brand-500 flex items-center justify-center text-ink group-hover:bg-brand-600 transition-colors">
                <Dumbbell className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
              </div>
              <div>
                <span className="heading-display text-2xl text-ink">FitLife</span>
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
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Client Notifications */}
              {isAuthenticated && user?.role === 'ROLE_CLIENT' && (
                <Link
                  to="/client/notifications"
                  className="relative w-10 h-10 rounded-[10px] border border-zinc-200 hover:bg-zinc-50 text-zinc-700 flex items-center justify-center transition-colors shadow-2xs"
                  aria-label="Notifications"
                  title="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifs > 0 && (
                    <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-xs font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center ring-2 ring-white">
                      {unreadNotifs > 9 ? '9+' : unreadNotifs}
                    </span>
                  )}
                </Link>
              )}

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

              {/* User Dropdown Menu or Auth Buttons */}
              {isAuthenticated ? (
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setUserDropdownOpen((v) => !v);
                    }}
                    className="flex items-center gap-1.5 sm:gap-2 p-1.5 sm:pr-2.5 rounded-xl border border-zinc-200/80 hover:bg-zinc-50 transition-colors cursor-pointer"
                    aria-label="My account"
                    aria-expanded={userDropdownOpen}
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
                    <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 hidden sm:block transition-transform ${userDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* User Dropdown Menu (Mobile + Desktop) */}
                  {userDropdownOpen && (
                    <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-[70px] sm:top-auto sm:mt-2 sm:w-72 bg-white rounded-2xl shadow-elevated border border-zinc-200/80 p-2 z-50">
                      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-zinc-100 mb-1">
                        <Avatar name={user?.fullName} role={user?.role} size="md" src={user?.avatarUrl} />
                        <div className="truncate">
                          <p className="text-sm font-semibold text-zinc-900 truncate">{user?.fullName}</p>
                          <p className="text-xs text-zinc-500 truncate">{user?.email}</p>
                        </div>
                      </div>

                      <div className="py-1 space-y-0.5">
                        {user?.role === 'ROLE_CLIENT' ? (
                          clientDropdownItems.map((item) => {
                            const Icon = item.icon;
                            const active = location.pathname === item.to;
                            return (
                              <Link
                                key={item.to}
                                to={item.to}
                                onClick={() => setUserDropdownOpen(false)}
                                className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl transition-colors ${
                                  active ? 'bg-brand-50 text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'
                                }`}
                              >
                                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-brand-700' : 'text-zinc-400'}`} />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-zinc-900 leading-tight">{item.label}</p>
                                  <p className="text-xs text-zinc-500 leading-snug mt-0.5">{item.desc}</p>
                                </div>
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
                    Sign up
                  </Link>
                </div>
              )}

              {/* Mobile Hamburger */}
              <button
                type="button"
                onClick={() => {
                  setUserDropdownOpen(false);
                  setMobileMenuOpen((v) => !v);
                }}
                className="lg:hidden w-10 h-10 rounded-[10px] border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer with Backdrop */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          {/* Dark Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Right Drawer Panel */}
          <aside
            aria-label="Mobile navigation"
            className="relative z-10 w-72 max-w-[85vw] h-full bg-white shadow-2xl border-l border-zinc-200 flex flex-col"
          >
            <div className="h-16 px-4 border-b border-zinc-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center text-ink">
                  <Dumbbell className="w-4 h-4" strokeWidth={2.4} />
                </div>
                <span className="heading-display text-xl text-ink">FitLife</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-9 h-9 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 flex items-center justify-center cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              <p className="px-3 pt-1 pb-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                Explore
              </p>
              {navLinks.map((link) => {
                const active = location.pathname === link.path;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                      active ? 'bg-brand-50 text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    <span>{link.label}</span>
                    <ChevronRight className={`w-4 h-4 ${active ? 'text-brand-600' : 'text-zinc-300'}`} aria-hidden="true" />
                  </Link>
                );
              })}
            </nav>

            <div className="p-3 border-t border-zinc-100 shrink-0">
              {isAuthenticated ? (
                user?.role !== 'ROLE_CLIENT' ? (
                  <Link
                    to={getDashboardPath()}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 w-full h-11 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-ink text-sm font-semibold"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Go to {getRoleDisplayName(user?.role).toLowerCase()}</span>
                  </Link>
                ) : (
                  <p className="text-xs text-center text-zinc-500 py-1">
                    Tap your avatar icon at the top right for Profile, Training, Nutrition &amp; Account.
                  </p>
                )
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center justify-center h-11 rounded-xl border border-zinc-300 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center justify-center h-11 rounded-xl bg-brand-500 hover:bg-brand-600 text-sm font-semibold text-ink"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};

export default Navbar;