import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import MobileBottomNav from './MobileBottomNav';
import Navbar from './Navbar';
import Footer from './Footer';
import { getPageHeader, getArea } from './navConfig';
import { PageSkeleton } from '../common/Skeleton';

export const PortalLayout = () => {
  const location = useLocation();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const area = getArea(location.pathname);
  const isClientArea = area === 'client';

  const closeMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  const openMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(true);
  }, []);

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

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

  // Client: dùng Navbar + User Dropdown Menu, không dùng Sidebar
  if (isClientArea) {
    return (
      <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-800">
        <Navbar />
        <main id="noi-dung" className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 min-w-0">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
        <Footer />
      </div>
    );
  }

  // Trainer / Staff / Admin: giữ nguyên Sidebar + Topbar + MobileBottomNav
  const headerInfo = getPageHeader(location.pathname);

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      <Sidebar mobileOpen={mobileSidebarOpen} onCloseMobile={closeMobileSidebar} />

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

      <MobileBottomNav onOpenMenu={openMobileSidebar} />
    </div>
  );
};

export default PortalLayout;