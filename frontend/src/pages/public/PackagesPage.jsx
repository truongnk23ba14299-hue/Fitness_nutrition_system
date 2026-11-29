import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Search, Check, Sparkles } from 'lucide-react';
import { packageService } from '../../services/packageService';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Spinner from '../../components/common/Spinner';

export const PackagesPage = () => {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterDuration, setFilterDuration] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');

  useEffect(() => {
    loadPackages();
  }, []);

  const loadPackages = async () => {
    setLoading(true);
    try {
      const data = await packageService.getAllPackages();
      setPackages(data.filter((p) => p.isActive !== false));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (val) => {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val);
  };

  const getPackageGradient = (pkg, index) => {
    const duration = pkg.durationMonths;
    if (duration >= 12 || (pkg.title || '').toLowerCase().includes('vip')) {
      return {
        gradient: 'from-ink to-ink-700 text-white',
        badge: 'VIP',
      };
    }
    if (duration === 6 || index === 1) {
      return {
        gradient: 'from-brand-500 to-brand-500 text-ink',
        badge: 'Best seller',
      };
    }
    if (duration === 3 || index === 2) {
      return {
        gradient: 'from-ink to-ink-700 text-white',
        badge: 'Popular',
      };
    }
    return {
      gradient: 'from-zinc-100 to-zinc-100 text-zinc-900',
      badge: 'Basic',
    };
  };

  const filteredPackages = packages.filter((pkg) => {
    const q = searchKeyword.toLowerCase();
    const matchSearch =
      String(pkg.title || '').toLowerCase().includes(q) ||
      String(pkg.description || '').toLowerCase().includes(q);

    if (filterDuration === '1') return matchSearch && pkg.durationMonths === 1;
    if (filterDuration === '6') return matchSearch && pkg.durationMonths === 6;
    if (filterDuration === '12') return matchSearch && pkg.durationMonths === 12;
    return matchSearch;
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
              <span>TRANSPARENT PRICING</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
              Gym packages &{' '}
              <span className="text-amber-200">member perks</span>
            </h1>
            <p className="text-white/85 text-sm sm:text-base leading-relaxed">
              Choose a package that fits your schedule, with published prices and full access to premium facilities.
            </p>
          </div>
        </div>

        {/* Elevated Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/95 shadow-card">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search packages..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-full bg-zinc-50/80 focus:bg-white text-zinc-900 placeholder-zinc-400 text-sm pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: 'ALL', label: 'All packages' },
              { id: '1', label: '1 month / day' },
              { id: '6', label: '6 months' },
              { id: '12', label: '12 months' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterDuration(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  filterDuration === tab.id
                    ? 'bg-brand-500 text-ink shadow-xs'
                    : 'bg-zinc-50 text-zinc-700 border border-zinc-200 hover:border-green-300 hover:bg-green-50/50 hover:text-brand-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div className="py-20 flex justify-center">
            <Spinner size="lg" />
          </div>
        )}

        {/* Packages Grid: Vibrant F8-Style Cards */}
        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPackages.map((pkg, idx) => {
              const style = getPackageGradient(pkg, idx);
              return (
                <Card key={pkg.id} hoverEffect className="overflow-hidden flex flex-col justify-between border-zinc-200/90 shadow-2xs">
                  <div>
                    {/* Vibrant Gradient Header */}
                    <div className={`p-4 bg-gradient-to-r ${style.gradient} flex items-center justify-between shadow-xs`}>
                      <span className="text-xs font-bold tracking-wider uppercase">
                        {style.badge}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-black/10 text-current text-xs font-semibold">
                        {pkg.durationMonths} months
                      </span>
                    </div>

                    <div className="relative h-44 overflow-hidden bg-zinc-100">
                      <img
                        src={pkg.imageUrl}
                        alt={pkg.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                    </div>

                    <div className="p-5">
                      <h3 className="text-lg font-bold text-zinc-900 mb-1.5">
                        {pkg.title}
                      </h3>
                      <p className="text-xs text-zinc-500 line-clamp-2 mb-4 leading-relaxed">
                        {pkg.description}
                      </p>

                      <div className="text-2xl font-extrabold text-zinc-900 mb-4">
                        {formatPrice(pkg.price)}
                      </div>

                      <div className="border-t border-zinc-100 pt-3.5 space-y-2">
                        <div className="flex items-start gap-2 text-xs text-zinc-600">
                          <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                          <span><strong>Benefits:</strong> {pkg.benefits || 'Full gym access, locker and sauna.'}</span>
                        </div>
                        <div className="flex items-start gap-2 text-xs text-zinc-600">
                          <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                          <span><strong>Time:</strong> {pkg.scheduleDetails || '05:30 to 22:00 every day'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 pt-0">
                    <div className="grid grid-cols-2 gap-2">
                      <Link to={`/packages/${pkg.id}`} state={{ pkg }} className="w-full">
                        <Button variant="secondary" size="sm" className="w-full">
                          Details
                        </Button>
                      </Link>
                      <Link to={`/client/checkout?packageId=${pkg.id}`} className="w-full">
                        <Button variant="primary" size="sm" className="w-full">
                          Sign up
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* Feature Comparison Table */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-zinc-200/95 shadow-card mt-10">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-zinc-900">
              Compare package benefits
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              What each membership term includes
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500 uppercase text-xs font-semibold">
                  <th className="py-2.5 px-3">Benefits</th>
                  <th className="py-2.5 px-3 text-center">1-month package</th>
                  <th className="py-2.5 px-3 text-center">6-month package</th>
                  <th className="py-2.5 px-3 text-center font-bold text-zinc-900">12-month package</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 text-zinc-700">
                <tr>
                  <td className="py-3 px-3 font-medium">Unlimited training hours</td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-medium">Locker & drinking water</td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-medium">Dry sauna</td>
                  <td className="py-3 px-3 text-center text-zinc-500">—</td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                  <td className="py-3 px-3 text-center"><Check className="w-4 h-4 text-brand-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-3 font-medium">Orientation session with a PT</td>
                  <td className="py-3 px-3 text-center text-zinc-600">1 session</td>
                  <td className="py-3 px-3 text-center text-zinc-600">3 sessions</td>
                  <td className="py-3 px-3 text-center font-semibold text-zinc-900">6 sessions</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
};

export default PackagesPage;
