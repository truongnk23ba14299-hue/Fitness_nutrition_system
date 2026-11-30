import React, { useEffect, useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { Dumbbell, LogOut, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { paymentService } from '../../services/paymentService';
import Avatar from '../common/Avatar';
import { NAV_BY_ROLE, ROLE_LABEL } from './navConfig';

const Logo = ({ compact = false }) => (
  <span className="flex items-center gap-2">
    <span className="w-8 h-8 rounded-lg bg-brand-500 text-ink flex items-center justify-center shrink-0">
      <Dumbbell className="w-[18px] h-[18px]" strokeWidth={2.4} aria-hidden="true" />
    </span>
    {!compact && <span className="heading-display text-xl text-white">FitLife</span>}
  </span>
);

export const Sidebar = ({ mobileOpen = false, onCloseMobile }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [reconciliationCount, setReconciliationCount] = useState(0);

  const role = user?.role || 'ROLE_CLIENT';
  const sections = NAV_BY_ROLE[role] || NAV_BY_ROLE.ROLE_CLIENT;
  const badges = { reconciliation: reconciliationCount };

  // Admin: số giao dịch cần đối soát hiển thị cạnh mục "Đối soát"
  useEffect(() => {
    if (role !== 'ROLE_ADMIN') {
      setReconciliationCount(0);
      return undefined;
    }
    let active = true;
    const loadSummary = () => {
      paymentService
        .getBankTransactionsSummary()
        .then((res) => {
          if (active) setReconciliationCount(Number(res?.needsAction) || 0);
        })
        .catch(() => {});
    };
    loadSummary();
    window.addEventListener('focus', loadSummary);
    return () => {
      active = false;
      window.removeEventListener('focus', loadSummary);
    };
  }, [role]);

  const handleLogout = () => {
    onCloseMobile?.();
    logout();
    navigate('/login');
  };

  const renderBody = (isDrawer) => {
    const isCollapsed = !isDrawer && collapsed;

    return (
      <>
        <div className="h-16 shrink-0 flex items-center justify-between px-4 border-b border-white/5">
          <Link to="/" onClick={() => isDrawer && onCloseMobile?.()} aria-label="FitLife – back to home" className={isCollapsed ? 'mx-auto' : ''}>
            <Logo compact={isCollapsed} />
          </Link>
          {isDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="w-10 h-10 rounded-[10px] text-zinc-400 hover:text-white hover:bg-ink-700 flex items-center justify-center cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="hidden lg:flex w-10 h-10 rounded-[10px] text-zinc-400 hover:text-white hover:bg-ink-700 items-center justify-center cursor-pointer"
                aria-label="Collapse menu"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        <nav aria-label="Menu portal" className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-3 py-3">
          {isCollapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="w-full h-10 mb-2 rounded-[10px] text-zinc-400 hover:text-white hover:bg-ink-700 flex items-center justify-center cursor-pointer"
              aria-label="Expand menu"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {sections.map((section) => (
            <div key={section.group} className="mb-3 last:mb-0">
              {!isCollapsed && (
                <p className="px-3 pt-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                  {section.group}
                </p>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const count = item.badgeKey ? badges[item.badgeKey] : 0;
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        onClick={() => isDrawer && onCloseMobile?.()}
                        title={isCollapsed ? item.label : undefined}
                        aria-label={isCollapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `relative flex items-center gap-3 min-h-[44px] lg:min-h-[40px] rounded-[10px] text-sm transition-colors ${
                            isCollapsed ? 'justify-center px-0' : 'px-3'
                          } ${
                            isActive
                              ? 'bg-ink-700 text-white font-semibold before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-brand-500'
                              : 'text-zinc-300 hover:text-white hover:bg-white/5'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-brand-700' : ''}`} aria-hidden="true" />
                            {!isCollapsed && <span className="truncate flex-1">{item.label}</span>}
                            {count > 0 && (
                              <span
                                className={`min-w-[20px] h-5 px-1.5 rounded-full bg-brand-500 text-ink text-xs font-bold leading-5 text-center ${
                                  isCollapsed ? 'absolute top-1 right-1 min-w-[16px] h-4 leading-4 text-[11px] px-1' : ''
                                }`}
                              >
                                {count > 99 ? '99+' : count}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/5">
          {isCollapsed ? (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="w-full h-10 flex items-center justify-center rounded-[10px] text-zinc-400 hover:text-white hover:bg-ink-700 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <div className="flex items-center gap-2.5 rounded-[10px] p-2">
              <Avatar name={user?.fullName} role={user?.role} size="md" src={user?.avatarUrl} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{user?.fullName || 'Member'}</p>
                <p className="text-xs text-zinc-400 truncate">{ROLE_LABEL[role] || 'Member'}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="w-10 h-10 shrink-0 flex items-center justify-center rounded-[10px] text-zinc-400 hover:text-white hover:bg-ink-700 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <>
      {/* Desktop (>= lg): giữ khoảng trống trong flex layout & cố định sidebar sát mép viewport */}
      <div
        aria-hidden="true"
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      />
      <aside
        className={`bg-ink hidden lg:flex flex-col transition-[width] duration-200 z-30 shrink-0 select-none fixed inset-y-0 left-0 h-[100dvh] ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderBody(false)}
      </aside>

      {/* Ngăn kéo trên điện thoại / máy tính bảng (< lg) */}
      <div
        onClick={onCloseMobile}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-ink/60 transition-opacity duration-200 lg:hidden ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />
      <aside
        aria-label="Navigation menu"
        aria-hidden={!mobileOpen}
        inert={mobileOpen ? undefined : ''}
        className={`fixed inset-y-0 left-0 z-50 w-[85vw] max-w-[300px] h-[100dvh] bg-ink shadow-2xl flex flex-col transition-transform duration-200 ease-out lg:hidden select-none ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderBody(true)}
      </aside>
    </>
  );
};

export default React.memo(Sidebar);
