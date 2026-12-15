import React from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import MealLibrary from '../../components/nutrition/MealLibrary';

export const MealLibraryPage = () => (
  <div className="space-y-6">
    <div className="mb-1">
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-end gap-5">
        <Link
          to="/client/nutrition?tab=diary"
          className="shrink-0 inline-flex items-center gap-2 text-sm font-bold px-4 py-2.5 rounded-2xl bg-white hover:bg-zinc-50 border border-zinc-200"
        >
          <ClipboardList className="w-4 h-4" /> Calorie diary
        </Link>
      </div>
    </div>

    <MealLibrary />
  </div>
);

export default MealLibraryPage;
