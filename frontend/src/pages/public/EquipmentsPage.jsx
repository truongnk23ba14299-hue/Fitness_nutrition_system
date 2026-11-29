import React, { useState, useEffect } from 'react';
import { Search, Info, Sparkles } from 'lucide-react';
import { equipmentService } from '../../services/equipmentService';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import ExerciseDetailModal from '../../components/common/ExerciseDetailModal';
import { VideoBadge } from '../../components/common/ExerciseVideo';

export const EquipmentsPage = () => {
  const [equipments, setEquipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMuscle, setSelectedMuscle] = useState('ALL');
  const [search, setSearch] = useState('');
  const [activeModalItem, setActiveModalItem] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  const muscleList = [
    { id: 'ALL', label: 'All' },
    { id: 'Ngực', label: 'Chest' },
    { id: 'Đùi', label: 'Thighs & glutes' },
    { id: 'Toàn thân', label: 'Back & full body' },
    { id: 'Cardio', label: 'Cardio & running' },
  ];

  useEffect(() => {
    loadData();
  }, [selectedMuscle]);

  const loadData = async () => {
    setLoading(true);
    try {
      const param = selectedMuscle === 'ALL' ? '' : selectedMuscle;
      const data = await equipmentService.getAllEquipments(param);
      setEquipments(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDetail = async (eq) => {
    setActiveModalItem(eq);
    if (!eq.workoutGuide) {
      setModalLoading(true);
      try {
        const detail = await equipmentService.getEquipmentById(eq.id);
        if (detail && detail.workoutGuide) {
          setActiveModalItem((prev) => ({ ...prev, ...detail }));
        }
      } catch (err) {
        console.error("Error fetching equipment detail:", err);
      } finally {
        setModalLoading(false);
      }
    }
  };

  const keyword = search.toLowerCase();
  const filtered = equipments.filter((eq) =>
    (eq.name || '').toLowerCase().includes(keyword) ||
    (eq.brand || '').toLowerCase().includes(keyword) ||
    (eq.targetMuscle || '').toLowerCase().includes(keyword)
  );

  return (
    <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Hero Header Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-ink text-white p-6 sm:p-10 shadow-elevated">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

          <div className="relative max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white">
              <Sparkles className="w-3.5 h-3.5 text-amber-200" />
              <span>FACILITIES & EXERCISE GUIDES</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
              Equipment library &{' '}
              <span className="text-amber-200">proper form</span>
            </h1>
            <p className="text-white/85 text-sm sm:text-base leading-relaxed">
              Learn correct posture, feel the right muscles working and avoid joint injuries on modern machines.
            </p>
          </div>
        </div>

        {/* Elevated Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/95 shadow-card">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by machine, brand, muscle group..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-50/80 focus:bg-white text-zinc-900 placeholder-zinc-400 text-sm pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {muscleList.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMuscle(m.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  selectedMuscle === m.id
                    ? 'bg-brand-500 text-ink shadow-xs'
                    : 'bg-zinc-50 text-zinc-700 border border-zinc-200 hover:border-green-300 hover:bg-green-50/50 hover:text-brand-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="py-20 flex justify-center">
            <Spinner size="lg" />
          </div>
        )}

        {/* Equipments Grid */}
        {!loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filtered.map((eq) => (
              <Card
                key={eq.id}
                hoverEffect
                onClick={() => handleOpenDetail(eq)}
                className="overflow-hidden flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="relative h-44 overflow-hidden bg-zinc-100">
                    <img
                      src={eq.imageUrl}
                      alt={eq.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                    <VideoBadge url={eq.videoUrl} className="absolute top-2 left-2" />
                  </div>

                  <div className="p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-brand-700">{eq.brand}</span>
                      <Badge size="sm">{eq.targetMuscle?.split('(')[0]}</Badge>
                    </div>

                    <h3 className="text-sm font-semibold text-zinc-900 line-clamp-1 mb-1">
                      {eq.name}
                    </h3>
                    <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                      {eq.workoutGuide}
                    </p>
                  </div>
                </div>

                <div className="p-4 pt-0">
                  <Button variant="secondary" size="sm" className="w-full">
                    <Info className="w-3.5 h-3.5 mr-1 text-zinc-500" /> Exercise guide
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Modal: Equipment Detail & Workout Guide with Video Player & Step-by-Step */}
        {activeModalItem && (
          <ExerciseDetailModal
            isOpen={!!activeModalItem}
            onClose={() => setActiveModalItem(null)}
            item={activeModalItem}
            loading={modalLoading}
          />
        )}

      </div>
    </div>
  );
};

export default EquipmentsPage;
