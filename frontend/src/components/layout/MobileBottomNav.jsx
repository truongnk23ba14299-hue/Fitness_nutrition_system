import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Menu, QrCode } from 'lucide-react';
import { BOTTOM_TABS, getArea } from './navConfig';
import MemberQrSheet from '../common/MemberQrSheet';

const tabClass = (isActive) =>
  `flex flex-col items-center justify-center gap-1 min-h-[48px] text-xs transition-colors ${
    isActive ? 'text-brand-700 font-semibold' : 'text-zinc-500 hover:text-zinc-900'
  }`;

export const MobileBottomNav = ({ onOpenMenu }) => {
  const location = useLocation();
  const [qrOpen, setQrOpen] = useState(false);
  const tabs = BOTTOM_TABS[getArea(location.pathname)];

  return (
    <>
      <nav
        aria-label="Quick navigation"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white border-t border-zinc-200 pb-[env(safe-area-inset-bottom)] select-none"
      >
        <div className="grid grid-cols-5 items-end h-16 px-1">
          {tabs.map((tab) => {
            if (tab.qr) {
              return (
                <div key="qr" className="flex flex-col items-center justify-end pb-1.5">
                  <button
                    type="button"
                    onClick={() => setQrOpen(true)}
                    aria-label="Open check-in code"
                    className="-mt-6 w-14 h-14 rounded-2xl bg-ink text-brand-500 flex items-center justify-center shadow-elevated active:scale-95 transition-transform cursor-pointer"
                  >
                    <QrCode className="w-6 h-6" aria-hidden="true" />
                  </button>
                </div>
              );
            }
            const Icon = tab.icon;
            return (
              <NavLink key={tab.path} to={tab.path} className={({ isActive }) => tabClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} aria-hidden="true" />
                    <span className="leading-none truncate max-w-full px-0.5">{tab.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}

          {onOpenMenu && (
          <button type="button" onClick={onOpenMenu} className={`${tabClass(false)} cursor-pointer`}>
            <Menu className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
            <span className="leading-none">Menu</span>
          </button>
        )}
        </div>
      </nav>
      <MemberQrSheet isOpen={qrOpen} onClose={() => setQrOpen(false)} />
    </>
  );
};

export default React.memo(MobileBottomNav);
