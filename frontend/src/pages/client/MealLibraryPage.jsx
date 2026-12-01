import React from 'react';
import { Link } from 'react-router-dom';
import { Salad, Sparkles, ClipboardList } from 'lucide-react';
import MealLibrary from '../../components/nutrition/MealLibrary';

export const MealLibraryPage = () => (
  <div className="max-w-6xl mx-auto space-y-6">
    <div className="mb-1">
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-lime-50 text-lime-700 border border-lime-200 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-lime-700" />
            <span>Eat Clean • Calo &amp; Macros</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight flex items-center gap-3">
            <Salad className="w-8 h-8 text-lime-700" /> Meal library
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
            Look up calories, protein, carbs and fat for healthy meals to balance your plate around your goal.
          </p>
        </div>
        <Link
          to="/client/diary"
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
