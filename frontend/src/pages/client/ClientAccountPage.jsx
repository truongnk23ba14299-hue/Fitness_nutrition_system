import React, { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Package, ShoppingBag, CreditCard, KeyRound } from 'lucide-react';
import { PageSkeleton } from '../../components/common/Skeleton';
import PageHeader from '../../components/common/PageHeader';
import HubTabs from '../../components/common/HubTabs';

const MyPackagesPage = lazy(() => import('./MyPackagesPage'));
const MyOrdersPage = lazy(() => import('./MyOrdersPage'));
const PaymentHistoryPage = lazy(() => import('./PaymentHistoryPage'));
const ChangePasswordPage = lazy(() => import('./ChangePasswordPage'));

const TABS = [
  { id: 'packages', label: 'Packages & QR code', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'payments', label: 'Payment history', icon: CreditCard },
  { id: 'password', label: 'Change password', icon: KeyRound },
];

export const ClientAccountPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'packages';

  const handleTabChange = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader title="Account" description="Your packages, check-in QR code, orders, payments and password." className="!mb-0" />
      <HubTabs tabs={TABS} value={currentTab} onChange={handleTabChange} label="Account sections" />

      <Suspense fallback={<PageSkeleton />}>
        {currentTab === 'packages' && <MyPackagesPage />}
        {currentTab === 'orders' && <MyOrdersPage />}
        {currentTab === 'payments' && <PaymentHistoryPage />}
        {currentTab === 'password' && <ChangePasswordPage />}
      </Suspense>
    </div>
  );
};

export default ClientAccountPage;