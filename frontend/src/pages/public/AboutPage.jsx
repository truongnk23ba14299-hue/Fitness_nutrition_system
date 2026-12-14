import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Award, Heart, Target, Check, ArrowRight } from 'lucide-react';
import PublicPageHeader from '../../components/common/PublicPageHeader';
import { trainerService } from '../../services/trainerService';
import { packageService } from '../../services/packageService';
import { equipmentService } from '../../services/equipmentService';

// Thông số lấy trực tiếp từ dữ liệu hệ thống (không bịa); lỗi/đang tải thì hiện "—"
const useAboutStats = () => {
  const [stats, setStats] = useState({ trainers: null, rating: null, packages: null, equipments: null });

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      trainerService.getAllTrainers(),
      packageService.getAllPackages(),
      equipmentService.getAllEquipments(),
    ]).then(([t, p, e]) => {
      if (!active) return;
      const trainers = t.status === 'fulfilled' ? t.value.filter((x) => x.isActive !== false) : null;
      const rated = trainers ? trainers.map((x) => Number(x.rating)).filter((r) => r > 0) : [];
      setStats({
        trainers: trainers ? trainers.length : null,
        rating: rated.length ? (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1) : null,
        packages: p.status === 'fulfilled' ? p.value.filter((x) => x.isActive !== false).length : null,
        equipments: e.status === 'fulfilled' ? e.value.filter((x) => x.isActive !== false).length : null,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  return [
    { value: stats.trainers, label: 'Personal trainers' },
    { value: stats.rating && `${stats.rating}/5`, label: 'Average trainer rating' },
    { value: stats.packages, label: 'Membership packages' },
    { value: stats.equipments, label: 'Machines & exercises' },
  ];
};

const highlights = [
  'Book 1-on-1 sessions with a personal trainer online',
  'Personal meal plans and a daily calorie diary',
  'Track weight and body measurements over time',
  'Membership packages and supplements in one account',
];

const coreValues = [
  {
    icon: Target,
    title: 'Clear goals',
    desc: 'A concrete plan with tracked body measurements for each goal: muscle gain, fat loss or better endurance.',
  },
  {
    icon: Award,
    title: 'Professional standards',
    desc: 'Our trainers hold respected international certifications and know movement anatomy and injury prevention.',
  },
  {
    icon: Heart,
    title: 'Attentive & caring',
    desc: 'Trainers watch every rep, correct your form and answer your nutrition questions quickly.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent & trusted',
    desc: 'Package prices are published, with no pushy sales, no hidden fees and flexible freezes.',
  },
];

export const AboutPage = () => {
  const stats = useAboutStats();

  return (
  <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 md:space-y-20">
      <PublicPageHeader
        eyebrow="About FitLife"
        title={<>Fitness & nutrition <span className="text-brand-600">built on science</span></>}
        description="Fitness isn’t just about building muscle — it’s about a positive, energetic lifestyle and lasting confidence every day."
        image="https://images.unsplash.com/photo-1434682881908-b43d0467b798?w=1200&auto=format&fit=crop&q=75"
      />

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-8 gap-x-6 text-center">
        {stats.map(({ value, label }) => (
          <div key={label}>
            <p className="heading-display text-4xl sm:text-5xl text-zinc-900">{value ?? '—'}</p>
            <p className="mt-1 text-sm text-zinc-500">{label}</p>
          </div>
        ))}
      </div>

      {/* Story */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center" aria-labelledby="our-mission">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-700">Our mission</p>
          <h2 id="our-mission" className="mt-2 text-3xl font-extrabold text-zinc-900 leading-tight">
            Helping Vietnamese people get fitter
          </h2>
          <div className="mt-5 space-y-4 text-base text-zinc-600 leading-relaxed max-w-prose">
            <p>
              FitLife combines <strong className="text-zinc-900">science-based training</strong> with{' '}
              <strong className="text-zinc-900">in-depth nutrition</strong>. More than a gym, it’s a complete
              health-care environment.
            </p>
            <p>
              Trainers build each member’s workout plan and daily meal plan around the right calories and
              macros, and members log meals and progress in the same account.
            </p>
          </div>

          <ul className="mt-6 space-y-3">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-base text-zinc-800">
                <Check className="w-5 h-5 mt-0.5 shrink-0 text-brand-600" strokeWidth={2.5} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <Link
            to="/packages"
            className="mt-8 inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-brand-500 hover:bg-brand-600 text-ink text-sm font-bold transition-colors"
          >
            See membership packages <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <img
          src="https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=900&auto=format&fit=crop&q=80"
          alt="Inside the FitLife gym"
          loading="lazy"
          decoding="async"
          className="w-full h-80 sm:h-[28rem] object-cover rounded-3xl"
        />
      </section>

      {/* Core values */}
      <section aria-labelledby="core-values">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-700">What we stand for</p>
          <h2 id="core-values" className="mt-2 text-3xl font-extrabold text-zinc-900">Our core values</h2>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {coreValues.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-7">
              <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-bold text-zinc-900">{title}</h3>
              <p className="mt-2 text-base text-zinc-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  </div>
  );
};

export default AboutPage;
