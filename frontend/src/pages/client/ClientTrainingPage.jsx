import React, { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Clock, TrendingUp } from 'lucide-react';
import { PageSkeleton } from '../../components/common/Skeleton';
import PageHeader from '../../components/common/PageHeader';
import HubTabs from '../../components/common/HubTabs';

const BookPtPage = lazy(() => import('./BookPtPage'));
const MyBookingsPage = lazy(() => import('./MyBookingsPage'));
const ProgressTrackingPage = lazy(() => import('./ProgressTrackingPage'));

const TABS = [
  { id: 'book-pt', label: 'Book PT', icon: Calendar },
  { id: 'my-bookings', label: 'My bookings', icon: Clock },
  { id: 'progress', label: 'Body progress', icon: TrendingUp },
];

export const ClientTrainingPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'book-pt';

  const handleTabChange = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader title="Training" description="Book a trainer, manage your sessions and track your body progress." className="!mb-0" />
      <HubTabs tabs={TABS} value={currentTab} onChange={handleTabChange} label="Training sections" />

      <Suspense fallback={<PageSkeleton />}>
        {currentTab === 'book-pt' && <BookPtPage />}
        {currentTab === 'my-bookings' && <MyBookingsPage />}
        {currentTab === 'progress' && <ProgressTrackingPage />}
      </Suspense>
    </div>
  );
};

export default ClientTrainingPage;