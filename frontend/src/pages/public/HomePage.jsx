import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Star,
  Check,
  ChevronDown,
  QrCode,
  Salad,
  CalendarCheck,
  LineChart,
  PlayCircle,
  Dumbbell,
  NotebookPen,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { packageService } from '../../services/packageService';
import { trainerService } from '../../services/trainerService';
import { productService } from '../../services/productService';
import { equipmentService } from '../../services/equipmentService';
import { Skeleton } from '../../components/common/Skeleton';
import ExerciseDetailModal from '../../components/common/ExerciseDetailModal';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=1600&auto=format&fit=crop&q=75';
const CTA_IMAGE = 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=1400&auto=format&fit=crop&q=70';

const formatPrice = (val) => new Intl.NumberFormat('en-GB').format(Number(val) || 0);
const formatPriceShort = (val) => {
  const n = Number(val) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('en-GB', { maximumFractionDigits: 2 })}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
};

const PILLARS = [
  { icon: QrCode, title: 'Check in with a QR code', text: 'Your member code is already in your account. Show it at the desk and you’re in.' },
  { icon: CalendarCheck, title: 'Book a PT online', text: 'Choose a trainer and an open slot, and get confirmation right in the app.' },
  { icon: Salad, title: 'Meals matched to your goal', text: 'Your trainer sets your meals and macros; you log calories every day.' },
  { icon: LineChart, title: 'Track your progress', text: 'Weight, BMI and measurements are charted over time.' },
];

// Lối tắt cho Client đã đăng nhập (thay cho các mục giới thiệu dành cho khách vãng lai)
const CLIENT_SHORTCUTS = [
  { icon: CalendarCheck, to: '/client/my-bookings', title: 'My PT sessions', text: 'See upcoming sessions or book a new one.' },
  { icon: Dumbbell, to: '/client/workout-plan', title: 'Workout plan', text: 'Today’s exercises from your trainer.' },
  { icon: Salad, to: '/client/nutrition-plan', title: 'Meal plan', text: 'Your meals and daily macro targets.' },
  { icon: NotebookPen, to: '/client/diary', title: 'Food diary', text: 'Log what you ate and track calories.' },
  { icon: LineChart, to: '/client/progress', title: 'Progress', text: 'Weight, BMI and measurements over time.' },
  { icon: Ticket, to: '/client/my-packages', title: 'My packages', text: 'Check your package status and renew.' },
];

const FAQS = [
  {
    q: 'Do new members get training guidance?',
    a: 'Yes. New members get a body assessment and one session with a trainer to learn the equipment and safe technique.',
  },
  {
    q: 'Do packages include a locker and the sauna?',
    a: 'Yes. Members get a personal locker, hot showers, the sauna and free drinking water while training.',
  },
  {
    q: 'Can I freeze my package for travel or illness?',
    a: 'Yes. Packages of 6 months or more can be frozen for 30 to 90 days depending on the term, free of charge.',
  },
  {
    q: 'Is there a meal plan and daily calorie tracking?',
    a: 'PT and long-term packages include a BMR/TDEE calculation and a meal plan for muscle gain or fat loss. You log your meals in the Diary.',
  },
];

const SectionHeading = ({ title, linkTo, linkLabel, description }) => (
  <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-6 sm:mb-8">
    <div>
      <h2 className="heading-display text-4xl sm:text-5xl text-zinc-900">{title}</h2>
      {description && <p className="mt-2 text-zinc-600 max-w-xl">{description}</p>}
    </div>
    {linkTo && (
      <Link to={linkTo} className="group inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800 min-h-[44px]">
        {linkLabel}
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    )}
  </div>
);

export const HomePage = () => {
  const { user, isAuthenticated } = useAuth();
  const isClient = isAuthenticated && user?.role === 'ROLE_CLIENT';

  const [packages, setPackages] = useState(null);
  const [trainers, setTrainers] = useState(null);
  const [products, setProducts] = useState(null);
  const [equipments, setEquipments] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);
  const [selectedEquipment, setSelectedEquipment] = useState(null);

  useEffect(() => {
    Promise.allSettled([
      packageService.getAllPackages(),
      trainerService.getAllTrainers(),
      productService.getAllProducts(),
      equipmentService.getAllEquipments(),
    ]).then(([pkgRes, trRes, prodRes, eqRes]) => {
      setPackages(pkgRes.status === 'fulfilled' ? pkgRes.value.filter((p) => p.isActive !== false) : []);
      setTrainers(trRes.status === 'fulfilled' ? trRes.value.filter((t) => t.isActive !== false) : []);
      setProducts(prodRes.status === 'fulfilled' ? prodRes.value.filter((p) => p.isActive !== false) : []);
      setEquipments(eqRes.status === 'fulfilled' ? eqRes.value.filter((e) => e.isActive !== false) : []);
    });
  }, []);

  const shownPackages = useMemo(() => (packages || []).slice(0, 3), [packages]);
  const featuredId = useMemo(() => {
    const six = shownPackages.find((p) => p.durationMonths === 6);
    return (six || shownPackages[1] || shownPackages[0])?.id;
  }, [shownPackages]);

  const cheapestMonthly = useMemo(() => {
    const list = (packages || []).filter(
      (p) => Number(p.price) > 0 && Number(p.durationMonths) > 0 && !/daily|trial|day\s*pass/i.test(p.title || '')
    );
    if (!list.length) return null;
    return Math.min(...list.map((p) => Number(p.price) / Number(p.durationMonths)));
  }, [packages]);

  return (
    <div className="bg-white text-zinc-900">
      {/* 1. HERO (Luôn hiện) — nền tối, ảnh tràn mép phải hoà vào nền */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="absolute inset-0 lg:left-auto lg:w-[58%] overflow-hidden" aria-hidden="true">
          <img
            src={HERO_IMAGE}
            alt=""
            className="w-full h-full object-cover object-center motion-safe:animate-slow-zoom will-change-transform"
            fetchpriority="high"
          />
          {/* Mobile: phủ tối toàn ảnh để chữ đọc được; desktop: hoà mép trái vào nền + phủ tối nhẹ toàn ảnh (ảnh nền sáng) */}
          <div className="absolute inset-0 bg-ink/70 lg:bg-transparent lg:bg-gradient-to-r lg:from-ink lg:from-5% lg:via-ink/60 lg:via-40% lg:to-ink/25" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-ink to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-center py-20 sm:py-24 lg:py-28 min-h-[calc(100svh-5rem)] lg:min-h-[calc(100vh-5rem-104px)]">
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-500">Gym · District 1, HCMC</p>
            <h1 className="heading-display mt-4 text-[56px] sm:text-7xl xl:text-[88px] text-white">
              Train right.
              <br />
              Eat right.
              <br />
              <span className="text-brand-500">See results.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-zinc-300 max-w-md leading-relaxed">
              Your package, PT schedule, meal plan and body progress — all in one account. Open 05:30–22:00 every day.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link
                to="/packages"
                className="group inline-flex items-center justify-center gap-2 h-12 px-6 rounded-[10px] bg-brand-500 hover:bg-brand-600 text-ink font-semibold transition-colors active:scale-[0.98]"
              >
                Choose a package
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                to="/trainers"
                className="inline-flex items-center justify-center h-12 px-6 rounded-[10px] border border-white/30 hover:bg-white/10 text-white font-semibold transition-colors"
              >
                Meet the trainers
              </Link>
            </div>

            {cheapestMonthly !== null && (
              <div className="mt-10 inline-flex items-center gap-4 rounded-xl bg-white/10 border border-white/15 backdrop-blur px-4 py-3">
                <div className="w-10 h-10 rounded-full bg-brand-500 text-ink flex items-center justify-center shrink-0">
                  <CalendarCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs text-zinc-300">Packages from</p>
                  <p className="font-display font-bold text-2xl leading-none mt-0.5 text-white">
                    {formatPrice(Math.round(cheapestMonthly / 1000) * 1000)}₫
                    <span className="text-sm font-semibold text-zinc-400"> / month</span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. DẢI THÔNG TIN (Luôn hiện) */}
      <section aria-label="Quick facts" className="bg-ink text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/10">
          {[
            { value: '05:30', label: 'opening time, every morning' },
            { value: trainers === null ? '–' : String(trainers.length), label: 'trainers taking new clients' },
            { value: packages === null ? '–' : String(packages.length), label: 'packages on sale' },
            { value: 'QR', label: 'check-in at the desk in seconds' },
          ].map((s) => (
            <div key={s.label} className="bg-ink px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              <p className="font-display font-bold text-4xl sm:text-5xl leading-none text-brand-500">{s.value}</p>
              <p className="mt-2 text-sm text-zinc-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Lối tắt CHỈ hiện với Client đã đăng nhập (nền trắng, tách dải thông tin khỏi footer) */}
      {isClient && (
        <section className="py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeading
              title={`Welcome back, ${(user?.fullName || 'member').split(' ').pop()}`}
              description="Jump straight to what you need today."
              linkTo="/client/dashboard"
              linkLabel="Open my dashboard"
            />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CLIENT_SHORTCUTS.map(({ icon: Icon, to, title, text }) => (
                <Link
                  key={to}
                  to={to}
                  className="group flex items-start gap-4 rounded-xl border border-zinc-200 p-6 hover:border-zinc-300 hover:shadow-elevated transition-[border-color,box-shadow]"
                >
                  <div className="w-11 h-11 rounded-[10px] bg-ink text-brand-500 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-zinc-900 group-hover:text-brand-700">{title}</h3>
                    <p className="mt-1 text-sm text-zinc-600 leading-relaxed">{text}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 mt-1 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Các mục bên dưới CHỈ hiện với khách vãng lai (ẩn với Client đã đăng nhập) */}
      {!isClient && (
        <>
          {/* 3. GÓI TẬP */}
          <section className="bg-zinc-50 py-16 sm:py-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeading
                title="Packages"
                description="Every package includes all equipment, a locker and the sauna. Longer packages add PT sessions and a meal plan."
                linkTo="/packages"
                linkLabel="Compare all packages"
              />
              {packages === null ? (
                <div className="grid md:grid-cols-3 gap-4">
                  {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
                </div>
              ) : shownPackages.length === 0 ? (
                <p className="text-zinc-600">Prices are being updated. Call the front desk for a quote.</p>
              ) : (
                <div className="grid md:grid-cols-3 gap-4 pt-3">
                  {shownPackages.map((pkg) => {
                    const featured = pkg.id === featuredId;
                    return (
                      <article
                        key={pkg.id}
                        className={`relative flex flex-col bg-white rounded-xl p-6 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-elevated ${
                          featured ? 'border-2 border-brand-500' : 'border border-zinc-200'
                        }`}
                      >
                        {featured && (
                          <span className="absolute -top-3 left-6 px-2.5 py-1 rounded-full bg-brand-500 text-ink text-xs font-bold uppercase tracking-wide">
                            Most popular
                          </span>
                        )}
                        <h3 className="text-base font-semibold text-zinc-900">{pkg.title}</h3>
                        <p className="text-sm text-zinc-500 mt-0.5">{pkg.durationMonths} months</p>
                        <p className="mt-4 font-display font-bold text-5xl leading-none tabular-nums">
                          {formatPriceShort(pkg.price)}
                          <span className="ml-1 text-base font-semibold text-zinc-500">₫</span>
                        </p>
                        <ul className="mt-5 space-y-2.5 text-sm text-zinc-700 flex-1">
                          {[pkg.benefits || 'All equipment, locker and sauna', pkg.scheduleDetails || 'Train 05:30–22:00 every day'].map((line) => (
                            <li key={line} className="flex gap-2.5">
                              <Check className="w-4 h-4 text-brand-600 mt-0.5 shrink-0" aria-hidden="true" />
                              <span className="line-clamp-2">{line}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-6 grid grid-cols-2 gap-2">
                          <Link
                            to={`/packages/${pkg.id}`}
                            className="inline-flex items-center justify-center h-11 rounded-[10px] border border-zinc-300 hover:bg-zinc-50 text-sm font-semibold"
                          >
                            Details
                          </Link>
                          <Link
                            to={`/client/checkout?packageId=${pkg.id}`}
                            className={`inline-flex items-center justify-center h-11 rounded-[10px] text-sm font-semibold transition-colors ${
                              featured ? 'bg-brand-500 hover:bg-brand-600 text-ink' : 'bg-ink hover:bg-ink-700 text-white'
                            }`}
                          >
                            Sign up
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* 4. TRONG ỨNG DỤNG */}
          <section className="py-16 sm:py-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeading title="One account, your whole journey" description="What you get as soon as you become a member." />
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {PILLARS.map(({ icon: Icon, title, text }) => (
                  <div key={title} className="rounded-xl border border-zinc-200 p-6">
                    <div className="w-11 h-11 rounded-[10px] bg-ink text-brand-500 flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 text-base font-semibold">{title}</h3>
                    <p className="mt-2 text-sm text-zinc-600 leading-relaxed">{text}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 5. HUẤN LUYỆN VIÊN */}
          {(trainers === null || trainers.length > 0) && (
            <section className="bg-zinc-50 py-16 sm:py-20">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <SectionHeading title="Trainer" linkTo="/trainers" linkLabel="See all trainers" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {trainers === null
                    ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[3/4] rounded-xl" />)
                    : trainers.slice(0, 4).map((pt) => (
                        <Link key={pt.id} to={`/trainers/${pt.id}`} className="group block">
                          <div className="aspect-[3/4] rounded-xl overflow-hidden bg-zinc-200">
                            {pt.avatarUrl ? (
                              <img
                                src={pt.avatarUrl}
                                alt={pt.fullName}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center heading-display text-5xl text-zinc-500">
                                {(pt.fullName || '?').split(' ').pop()?.[0]}
                              </div>
                            )}
                          </div>
                          <div className="mt-3 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="font-semibold text-zinc-900 truncate group-hover:text-brand-700">{pt.fullName}</h3>
                              <p className="text-sm text-zinc-600 truncate">{pt.specialty || 'Strength training'}</p>
                              {pt.experienceYears ? (
                                <p className="text-xs text-zinc-500 mt-0.5">{pt.experienceYears} years of experience</p>
                              ) : null}
                            </div>
                            {pt.rating ? (
                              <span className="inline-flex items-center gap-1 text-sm font-semibold shrink-0">
                                <Star className="w-4 h-4 fill-brand-500 text-brand-500" aria-hidden="true" />
                                {Number(pt.rating).toFixed(1)}
                              </span>
                            ) : null}
                          </div>
                        </Link>
                      ))}
                </div>
              </div>
            </section>
          )}

          {/* 6. CỬA HÀNG */}
          {(products === null || products.length > 0) && (
            <section className="py-16 sm:py-20">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <SectionHeading title="Shop" description="Supplements and accessories, picked up at the desk or delivered." linkTo="/products" linkLabel="Visit the shop" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {products === null
                    ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-square rounded-xl" />)
                    : products.slice(0, 4).map((p) => (
                        <Link key={p.id} to={`/products/${p.id}`} className="group block rounded-xl border border-zinc-200 overflow-hidden hover:border-zinc-300 transition-colors">
                          <div className="aspect-square bg-zinc-50 overflow-hidden">
                            {p.imageUrl && (
                              <img
                                src={p.imageUrl}
                                alt={p.name}
                                loading="lazy"
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            )}
                          </div>
                          <div className="p-4">
                            {p.brand && <p className="text-xs text-zinc-500 truncate">{p.brand}</p>}
                            <h3 className="text-sm font-semibold text-zinc-900 line-clamp-2 min-h-[2.5rem] mt-0.5">{p.name}</h3>
                            <p className="mt-2 font-display font-bold text-2xl leading-none">{formatPrice(p.price)}₫</p>
                          </div>
                        </Link>
                      ))}
                </div>
              </div>
            </section>
          )}

          {/* 7. THIẾT BỊ */}
          {equipments && equipments.length > 0 && (
            <section className="bg-zinc-50 py-16 sm:py-20">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <SectionHeading title="Equipment" description="Every machine comes with a video showing proper technique." linkTo="/equipments" linkLabel="Browse equipment" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {equipments.slice(0, 4).map((eq) => (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => setSelectedEquipment(eq)}
                      className="group text-left rounded-xl bg-white border border-zinc-200 overflow-hidden hover:border-zinc-300 transition-colors cursor-pointer"
                    >
                      <div className="relative aspect-[4/3] bg-zinc-100 overflow-hidden">
                        {eq.imageUrl && (
                          <img src={eq.imageUrl} alt={eq.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                        )}
                        <span className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-white/95 text-ink flex items-center justify-center">
                          <PlayCircle className="w-5 h-5" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-semibold text-zinc-900 line-clamp-1">{eq.name}</h3>
                        {eq.targetMuscle && <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{eq.targetMuscle}</p>}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 8. HỎI ĐÁP */}
          <section className="py-16 sm:py-20">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
              <h2 className="heading-display text-4xl sm:text-5xl text-zinc-900 mb-8">Frequently asked questions</h2>
              <div className="divide-y divide-zinc-200 border-y border-zinc-200">
                {FAQS.map((item, idx) => {
                  const open = openFaq === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(open ? null : idx)}
                        aria-expanded={open}
                        className="w-full flex items-center justify-between gap-4 py-5 text-left font-semibold text-zinc-900 hover:text-brand-700 cursor-pointer"
                      >
                        {item.q}
                        <ChevronDown className={`w-5 h-5 shrink-0 transition-transform ${open ? 'rotate-180 text-brand-600' : 'text-zinc-400'}`} aria-hidden="true" />
                      </button>
                      {open && <p className="pb-5 -mt-1 text-zinc-600 leading-relaxed">{item.a}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 9. KÊU GỌI */}
          <section className="relative bg-ink text-white overflow-hidden">
            <img src={CTA_IMAGE} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-30" />
            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
              <h2 className="heading-display text-5xl sm:text-7xl max-w-3xl">
                Your first workout <span className="text-brand-700">starts today.</span>
              </h2>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-[10px] bg-brand-500 hover:bg-brand-600 text-ink font-semibold transition-colors"
                >
                  Create a member account
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/packages"
                  className="inline-flex items-center justify-center h-12 px-6 rounded-[10px] border border-white/30 hover:bg-white/10 font-semibold transition-colors"
                >
                  Book a gym tour
                </Link>
              </div>
            </div>
          </section>
        </>
      )}

      {selectedEquipment && (
        <ExerciseDetailModal isOpen={!!selectedEquipment} onClose={() => setSelectedEquipment(null)} item={selectedEquipment} />
      )}
    </div>
  );
};

export default HomePage;