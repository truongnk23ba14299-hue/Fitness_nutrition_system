import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  UserCheck,
  ShieldCheck,
  ArrowLeft,
  Sparkles,
  ArrowRight,
  Users,
} from 'lucide-react';
import { packageService, normalizePackageRecord } from '../../services/packageService';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';

const FALLBACK_PKG_IMG =
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80';

export const PackageDetailPage = () => {
  const { id } = useParams();
  const location = useLocation();

  const [pkg, setPkg] = useState(() => {
    const initialRaw = location.state?.pkg || null;
    return initialRaw ? normalizePackageRecord(initialRaw) : null;
  });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(() => !location.state?.pkg);

  useEffect(() => {
    let active = true;
    setLoading((prev) => prev || String(pkg?.id) !== String(id));

    Promise.all([
      packageService.getPackageById(id),
      packageService.getPackageStatistics(id),
    ])
      .then(([pkgData, statsData]) => {
        if (!active) return;
        if (pkgData) {
          setPkg(normalizePackageRecord({ ...(location.state?.pkg || {}), ...pkgData }));
        }
        setStats(statsData);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, location.key]);

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading && !pkg) return <Spinner size="lg" className="my-20" />;

  if (!pkg) {
    return (
      <div className="max-w-3xl mx-auto py-20 text-center">
        <p className="text-zinc-500 mb-4">Package not found.</p>
        <Link to="/packages">
          <Button variant="secondary">Back to list</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-zinc-50/90 py-8 md:py-14 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <Link
          to="/packages"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200/90 shadow-2xs text-xs font-semibold text-zinc-700 hover:text-brand-700 hover:border-green-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to packages
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="relative rounded-3xl overflow-hidden border-2 border-zinc-200/90 ring-4 ring-white shadow-elevated bg-zinc-900 group">
              <img
                src={pkg.imageUrl || FALLBACK_PKG_IMG}
                alt={pkg.title}
                decoding="async"
                className="w-full h-72 sm:h-96 object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/65 via-transparent to-transparent pointer-events-none" />
              <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500 text-ink text-xs font-extrabold shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                <span>
                  {pkg.durationMonths > 0
                    ? `Membership ${pkg.durationMonths} months`
                    : `${pkg.durationDays || 1}-day pass`}
                </span>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-card overflow-hidden">
              <div className="h-1.5 w-full bg-brand-500 " />
              <div className="p-6 sm:p-7 space-y-4">
                <h3 className="text-base font-extrabold text-zinc-900 border-b border-zinc-100 pb-3">
                  Benefits &amp; service details
                </h3>

                <div className="space-y-3">
                  <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-zinc-50/90 border border-zinc-200/80">
                    <div className="w-9 h-9 rounded-xl bg-green-100 text-green-700 ring-4 ring-brand-500/30 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-zinc-900">Member perks</h4>
                      <p className="text-xs text-zinc-600 leading-relaxed mt-0.5">
                        {pkg.benefits || 'Full access to premium facilities, a personal locker, showers and the sauna.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-zinc-50/90 border border-zinc-200/80">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 ring-4 ring-blue-50 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-zinc-900">Opening hours</h4>
                      <p className="text-xs text-zinc-600 leading-relaxed mt-0.5">
                        {pkg.scheduleDetails || pkg.schedule || 'Unlimited training during club hours.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-zinc-50/90 border border-zinc-200/80">
                    <div className="w-9 h-9 rounded-xl bg-zinc-100 text-zinc-700 ring-4 ring-zinc-50 flex items-center justify-center shrink-0">
                      <UserCheck className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-zinc-900">Trainer support</h4>
                      <p className="text-xs text-zinc-600 leading-relaxed mt-0.5">
                        {pkg.trainerInfo || 'Body assessment and guidance on safe exercise technique.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
              <div className="h-1.5 w-full bg-brand-500 " />
              <div className="p-6 sm:p-8 space-y-6">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-green-50 border border-green-200 text-green-700 text-xs font-extrabold uppercase tracking-wider mb-2.5">
                    Term{' '}
                    {pkg.durationMonths > 0
                      ? `${pkg.durationMonths} months`
                      : `${pkg.durationDays || 1} day${(pkg.durationDays || 1) > 1 ? 's' : ''}`}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 leading-snug">
                    {pkg.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-600 mt-2 leading-relaxed">
                    {pkg.description}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-zinc-50 border border-green-200/80 flex items-baseline justify-between">
                  <div>
                    <span className="text-xs font-bold text-zinc-500 block uppercase tracking-wider">
                      All-inclusive price
                    </span>
                    <span className="text-3xl font-extrabold text-zinc-900">
                      {formatPrice(pkg.price)}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-green-200 text-xs text-brand-700 font-bold">
                    No hidden fees
                  </span>
                </div>

                {/* Real Backend Stats Box (shown when authenticated user gets statistics) */}
                {stats && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 text-center">
                      <span className="text-xl font-extrabold text-zinc-900 flex items-center justify-center gap-1">
                        <Users className="w-4 h-4 text-brand-600" /> {stats.activeStudents ?? 0}
                      </span>
                      <span className="block text-xs font-semibold text-zinc-500 mt-0.5">
                        Active
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-green-50/60 border border-green-200/80 text-center">
                      <span className="text-xl font-extrabold text-zinc-900">
                        {stats.totalEnrollments ?? 0}
                      </span>
                      <span className="block text-xs font-semibold text-zinc-600 mt-0.5">
                        Total sign-ups
                      </span>
                    </div>
                  </div>
                )}

                <div className="pt-1 space-y-3">
                  <Link to={`/client/checkout?packageId=${pkg.id}`} className="block w-full">
                    <Button
                      variant="emerald"
                      size="lg"
                      className="w-full bg-brand-500 font-extrabold shadow-md"
                    >
                      <span>Get this package</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                  <div className="flex items-center justify-center gap-2 text-xs text-zinc-500 font-medium">
                    <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>Apply vouchers &amp; pay with VietQR 24/7</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PackageDetailPage;
