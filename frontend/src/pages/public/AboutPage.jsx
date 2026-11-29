import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Award,
  Heart,
  Target,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Dumbbell,
} from 'lucide-react';

export const AboutPage = () => {
  const coreValues = [
    {
      step: '01',
      icon: Target,
      title: 'Clear goals',
      desc: 'A concrete plan measured with InBody for each goal: muscle gain, fat loss or better endurance.',
      strip: 'from-brand-500 to-brand-500',
      iconWrap: 'bg-green-100 text-green-700 ring-4 ring-brand-500/30',
      stepBadge: 'bg-green-50 text-green-700 border-green-200',
      hoverBorder: 'hover:border-brand-500',
    },
    {
      step: '02',
      icon: Award,
      title: 'Professional standards',
      desc: 'Our trainers hold respected international certifications and know movement anatomy and injury prevention.',
      strip: 'from-blue-500 to-zinc-600',
      iconWrap: 'bg-blue-100 text-blue-700 ring-4 ring-blue-50',
      stepBadge: 'bg-blue-50 text-blue-700 border-blue-200',
      hoverBorder: 'hover:border-blue-400',
    },
    {
      step: '03',
      icon: Heart,
      title: 'Attentive & caring',
      desc: 'Trainers watch every rep, correct your form and answer your nutrition questions quickly.',
      strip: 'from-rose-500 to-orange-500',
      iconWrap: 'bg-rose-100 text-rose-700 ring-4 ring-rose-50',
      stepBadge: 'bg-rose-50 text-rose-700 border-rose-200',
      hoverBorder: 'hover:border-rose-400',
    },
    {
      step: '04',
      icon: ShieldCheck,
      title: 'Transparent & trusted',
      desc: 'Package prices are published, with no pushy sales, no hidden fees and flexible freezes.',
      strip: 'from-zinc-500 to-zinc-600',
      iconWrap: 'bg-zinc-100 text-zinc-700 ring-4 ring-zinc-50',
      stepBadge: 'bg-zinc-50 text-zinc-700 border-zinc-200',
      hoverBorder: 'hover:border-zinc-400',
    },
  ];

  const highlights = [
    '100% of equipment imported from world-leading brands',
    'A modern gym with fresh-air ventilation and a premium sauna',
    'A digital app for bookings, calorie tracking and body progress',
    'Close support and fully transparent pricing',
  ];

  return (
    <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* Hero Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-ink text-white p-7 sm:p-10 lg:p-12 shadow-elevated">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl space-y-3.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white">
                <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                <span>THE FITLIFE STORY</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
                A fitness &{' '}
                <span className="text-amber-200">nutrition ecosystem built on science</span>
              </h1>
              <p className="text-white/85 text-sm sm:text-base leading-relaxed">
                We believe fitness isn’t just about building muscle — it’s about a positive, energetic lifestyle and lasting confidence every day.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:w-80 shrink-0">
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/20 text-center">
                <div className="text-2xl font-extrabold text-white">10K+</div>
                <div className="text-xs text-white/75 font-semibold mt-0.5">Members trust us</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/20 text-center">
                <div className="text-2xl font-extrabold text-brand-300">50+</div>
                <div className="text-xs text-white/75 font-semibold mt-0.5">Certified trainers</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/20 text-center">
                <div className="text-2xl font-extrabold text-amber-200">2.500m²</div>
                <div className="text-xs text-white/75 font-semibold mt-0.5">Training space</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/20 text-center">
                <div className="text-2xl font-extrabold text-sky-200">4.9/5</div>
                <div className="text-xs text-white/75 font-semibold mt-0.5">Satisfaction score</div>
              </div>
            </div>
          </div>
        </div>

        {/* Elevated Story Showcase Card */}
        <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
          <div className="h-1.5 w-full bg-brand-500 " />

          <div className="p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-4 text-zinc-600 leading-relaxed text-sm">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 text-green-700 border border-green-200 text-xs font-bold uppercase tracking-wider">
                <Dumbbell className="w-3.5 h-3.5" /> Mission & vision
              </span>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 leading-snug">
                Our mission: helping Vietnamese people get fitter
              </h2>

              <p>
                Founded to help Vietnamese people grow stronger, FitLife combines{' '}
                <strong className="text-zinc-900">science-based training</strong> and{' '}
                <strong className="text-zinc-900">in-depth nutrition</strong>. More than just a gym, we’ve built a complete health-care environment.
              </p>
              <p>
                Every new member gets a BMI and InBody 770 analysis, and our trainers and nutritionists personalize their workouts and daily meal plans with the right calories and macros.
              </p>

              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {highlights.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 hover:border-green-300 hover:bg-green-50/40 transition-colors"
                  >
                    <div className="w-6 h-6 rounded-lg bg-green-100 text-green-700 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <span className="text-xs sm:text-[13px] text-zinc-800 font-semibold leading-snug">
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden border-2 border-zinc-200/90 ring-4 ring-zinc-100 shadow-card group">
                <img
                  src="https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=800&auto=format&fit=crop&q=80"
                  alt="Inside the FitLife gym"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-80 sm:h-96 object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/70 via-zinc-950/10 to-transparent pointer-events-none" />
                <div className="absolute bottom-4 left-4 right-4 p-3.5 rounded-xl bg-white/95 border border-white shadow-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-zinc-900">International-standard space</div>
                    <div className="text-xs text-brand-700 font-semibold">
                      Technogym • LifeFitness • Sauna & InBody 770
                    </div>
                  </div>
                  <Link
                    to="/packages"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-ink text-xs font-bold shrink-0 transition-colors"
                  >
                    <span>Experience</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Core Values */}
        <div className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-1.5">
            <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">
              Our service promise
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900">
              4 core values at FitLife
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500">
              The principles that help thousands of members reach their goals safely and sustainably.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {coreValues.map((val, idx) => {
              const Icon = val.icon;
              return (
                <div
                  key={idx}
                  className={`bg-white rounded-2xl border border-zinc-200/95 ring-1 ring-zinc-900/[0.03] shadow-card hover:shadow-elevated hover:-translate-y-1 transition-[transform,box-shadow,border-color] duration-200 overflow-hidden flex flex-col ${val.hoverBorder}`}
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r ${val.strip}`} />
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${val.iconWrap}`}>
                        <Icon className="w-5 h-5 stroke-[2.2]" />
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${val.stepBadge}`}>
                        {val.step}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-zinc-900 mb-2">{val.title}</h3>
                    <p className="text-xs sm:text-[13px] text-zinc-600 leading-relaxed">{val.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};

export default AboutPage;
