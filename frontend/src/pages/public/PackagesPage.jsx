import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Check } from 'lucide-react';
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

  const getPackageBadge = (pkg) => {
    if (pkg.durationMonths >= 12 || (pkg.title || '').toLowerCase().includes('vip')) return 'VIP';
    if (pkg.durationMonths === 6) return 'Best seller';
    return null;
  };

  const formatDuration = (pkg) => {
    if (pkg.durationMonths > 0) return `${pkg.durationMonths} month${pkg.durationMonths > 1 ? 's' : ''}`;
    const days = pkg.durationDays || 1;
    return `${days} day${days > 1 ? 's' : ''}`;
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
        
        <header className="text-center space-y-2">
          <h1 className="heading-display text-3xl sm:text-4xl text-zinc-900">
            Gym <span className="text-brand-600">packages</span>
          </h1>
          <p className="text-sm text-zinc-600">Open daily 05:30–22:00. Pick the term that suits you.</p>
        </header>

        {/* Elevated Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search packages..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-full bg-white text-zinc-900 placeholder-zinc-400 text-sm pl-10 pr-3.5 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 transition-colors"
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

        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredPackages.map((pkg) => {
              const badge = getPackageBadge(pkg);
              return (
                <Card key={pkg.id} hoverEffect className="overflow-hidden flex flex-col border-zinc-200/90">
                  <div className="relative h-44 overflow-hidden bg-zinc-100">
                    <img
                      src={pkg.imageUrl}
                      alt={pkg.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                    {badge && (
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-brand-500 text-ink text-xs font-bold">
                        {badge}
                      </span>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col gap-5">
                    <div className="space-y-3">
                      <h3 className="text-lg font-bold text-zinc-900">{pkg.title}</h3>
                      <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-2xl font-extrabold text-zinc-900">{formatPrice(pkg.price)}</span>
                        <span className="text-sm text-zinc-500">/ {formatDuration(pkg)}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-auto">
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
        <details className="bg-white rounded-2xl p-5 border border-zinc-200/90">
          <summary className="cursor-pointer text-sm font-bold text-zinc-900">Compare package benefits</summary>

          <div className="overflow-x-auto mt-4">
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
        </details>

      </div>
    </div>
  );
};

export default PackagesPage;
