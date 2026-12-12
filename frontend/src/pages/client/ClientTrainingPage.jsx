import React, { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Clock, TrendingUp } from 'lucide-react';
import { PageSkeleton } from '../../components/common/Skeleton';
import PageHeader from '../../components/common/PageHeader';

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
    <div className="space-y-6">
      <PageHeader title="Training" description="Book a trainer, manage your sessions and track your body progress." className="!mb-0" />
      <div className="bg-white rounded-2xl border border-zinc-200/90 p-2 shadow-2xs flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-brand-500 text-ink shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <Suspense fallback={<PageSkeleton />}>
        {currentTab === 'book-pt' && <BookPtPage />}
        {currentTab === 'my-bookings' && <MyBookingsPage />}
        {currentTab === 'progress' && <ProgressTrackingPage />}
      </Suspense>
    </div>
  );
};

export default ClientTrainingPage;