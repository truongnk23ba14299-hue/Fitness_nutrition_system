import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Star, Search, Sparkles } from 'lucide-react';
import { trainerService } from '../../services/trainerService';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';

export const TrainersPage = () => {
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [specialty, setSpecialty] = useState('ALL');
  const [search, setSearch] = useState('');

    const specialties = [
    { id: 'ALL', label: 'All' },
    { id: 'Muscle Gain', label: 'Muscle gain & fat loss' },
    { id: 'Yoga', label: 'Yoga & Pilates' },
    { id: 'Calisthenics', label: 'Fitness & endurance' },
    { id: 'Nutrition', label: 'Sports nutrition' },
  ];

  const loadTrainers = useCallback(async () => {
    setLoading(true);
    try {
      const param = specialty === 'ALL' ? '' : specialty;
      const data = await trainerService.getAllTrainers(param);
      setTrainers(data.filter((t) => t.isActive !== false));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [specialty]);

  useEffect(() => {
    loadTrainers();
  }, [loadTrainers]);

  const filtered = trainers.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(t.fullName || '').toLowerCase().includes(q) ||
      String(t.specialty || '').toLowerCase().includes(q) ||
      String(t.bio || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Hero Header Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-ink text-white p-6 sm:p-10 shadow-elevated">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

          <div className="relative max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white">
              <Sparkles className="w-3.5 h-3.5 text-amber-200" />
              <span>1-ON-1 PERSONAL TRAINERS</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
              Our coaches &amp;{' '}
              <span className="text-amber-200">personal trainers</span>
            </h1>
            <p className="text-white/85 text-sm sm:text-base leading-relaxed">
              Experienced coaches ready to support you, correct every rep and design a personalized training plan.
            </p>
          </div>
        </div>

        {/* Elevated Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/95 shadow-card">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by trainer name or specialty..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-50/80 focus:bg-white text-zinc-900 placeholder-zinc-400 text-sm pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {specialties.map((s) => (
              <button
                key={s.id}
                onClick={() => setSpecialty(s.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  specialty === s.id
                    ? 'bg-brand-500 text-ink shadow-xs'
                    : 'bg-zinc-50 text-zinc-700 border border-zinc-200 hover:border-green-300 hover:bg-green-50/50 hover:text-brand-700'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="py-20 flex justify-center">
            <Spinner size="lg" />
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="py-16 text-center text-sm text-zinc-500">
            No matching trainers found.
          </div>
        )}

        {/* Trainers Grid */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filtered.map((pt) => {
              const rating = Number(pt.rating || 0);
              return (
                <Card key={pt.id} hoverEffect className="overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="relative h-60 overflow-hidden bg-zinc-100">
                      {pt.avatarUrl ? (
                        <img
                          src={pt.avatarUrl}
                          alt={pt.fullName}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top transition-transform duration-500 hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-zinc-100">
                          <Avatar name={pt.fullName} size="xl" />
                        </div>
                      )}
                      <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-white/95 px-2.5 py-0.5 rounded-lg text-xs font-bold text-zinc-800 shadow-xs">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                        <span>{rating.toFixed(1)}</span>
                      </div>
                    </div>

                    <div className="p-5">
                      <h3 className="text-base font-bold text-zinc-900">{pt.fullName}</h3>
                      <p className="text-xs text-brand-700 font-semibold mb-2">
                        {pt.experienceYears} years of experience
                      </p>
                      <p className="text-xs text-zinc-600 font-medium mb-1 line-clamp-1 bg-zinc-100 px-2.5 py-1 rounded-md inline-block">
                        {pt.specialty}
                      </p>
                      <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed mt-2">
                        {pt.bio}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 pt-0">
                    <div className="grid grid-cols-2 gap-2">
                      <Link to={`/trainers/${pt.id}`} className="w-full">
                        <Button variant="secondary" size="sm" className="w-full">
                          Profile
                        </Button>
                      </Link>
                      <Link to={`/client/book-pt?trainerId=${pt.id}`} className="w-full">
                        <Button variant="primary" size="sm" className="w-full">
                          Book
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default TrainersPage;
