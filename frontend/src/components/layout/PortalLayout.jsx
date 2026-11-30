import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import MobileBottomNav from './MobileBottomNav';
import { getPageHeader } from './navConfig';
import { PageSkeleton } from '../common/Skeleton';

export const PortalLayout = () => {
  const location = useLocation();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const closeMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  const openMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(true);
  }, []);

  // Tự động đóng menu ngăn kéo khi đổi trang
  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  // Khóa cuộn nền & hỗ trợ phím Escape khi mở ngăn kéo trên điện thoại
  useEffect(() => {
    if (!mobileSidebarOpen) return undefined;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileSidebarOpen]);

  const headerInfo = getPageHeader(location.pathname);

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      {/* Sidebar (Sticky on lg+, Slide-over Drawer on <lg) */}
      <Sidebar mobileOpen={mobileSidebarOpen} onCloseMobile={closeMobileSidebar} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full">
        <Topbar
          title={headerInfo.title}
          subtitle={headerInfo.subtitle}
          onOpenMobileMenu={openMobileSidebar}
        />
        <main id="noi-dung" className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-7 pb-28 lg:pb-8 min-w-0">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (<lg) */}
      <MobileBottomNav onOpenMenu={openMobileSidebar} />
    </div>
  );
};

export default PortalLayout;
