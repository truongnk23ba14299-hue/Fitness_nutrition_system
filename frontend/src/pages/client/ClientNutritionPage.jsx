import React, { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, Salad, MessagesSquare } from 'lucide-react';
import { PageSkeleton } from '../../components/common/Skeleton';
import PageHeader from '../../components/common/PageHeader';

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
      <div className="bg-white rounded-2xl border border-zinc-200/90 p-2 shadow-2xs flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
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
        {currentTab === 'diary' && <DiaryLogPage />}
        {currentTab === 'meals' && <MealLibraryPage />}
        {currentTab === 'consultation' && <ClientConsultationPage />}
      </Suspense>
    </div>
  );
};

export default ClientNutritionPage;