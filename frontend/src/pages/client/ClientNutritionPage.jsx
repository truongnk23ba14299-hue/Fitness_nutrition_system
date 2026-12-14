import React, { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, Salad, MessagesSquare } from 'lucide-react';
import { PageSkeleton } from '../../components/common/Skeleton';
import PageHeader from '../../components/common/PageHeader';
import HubTabs from '../../components/common/HubTabs';

const DiaryLogPage = lazy(() => import('./DiaryLogPage'));
const MealLibraryPage = lazy(() => import('./MealLibraryPage'));
const ClientConsultationPage = lazy(() => import('./ClientConsultationPage'));

const TABS = [
  { id: 'diary', label: 'Calorie diary', icon: ClipboardList },
  { id: 'meals', label: 'Meal library', icon: Salad },
  { id: 'consultation', label: 'Ask your trainer', icon: MessagesSquare },
];

export const ClientNutritionPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'diary';

  const handleTabChange = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Nutrition" description="Log your calories, browse healthy meals and chat with your trainer." className="!mb-0" />
      <HubTabs tabs={TABS} value={currentTab} onChange={handleTabChange} label="Nutrition sections" />

      <Suspense fallback={<PageSkeleton />}>
        {currentTab === 'diary' && <DiaryLogPage />}
        {currentTab === 'meals' && <MealLibraryPage />}
        {currentTab === 'consultation' && <ClientConsultationPage />}
      </Suspense>
    </div>
  );
};

export default ClientNutritionPage;