import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  ShoppingBag,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  PackageCheck,
  Eye,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';

const FALLBACK_PRODUCT_IMG =
  'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=640&auto=format&fit=crop&q=75';

const getCategoryBadgeStyle = (cat = '') => {
  const upper = cat.toUpperCase();
  if (upper.includes('GEAR') || upper.includes('DỤNG CỤ')) {
    return {
      label: 'Training gear',
      badge: 'bg-sky-600 text-white border-sky-400/40',
      strip: 'from-sky-500 via-blue-500 to-zinc-500',
    };
  }
  if (upper.includes('ACCESSOR') || upper.includes('PHỤ KIỆN')) {
    return {
      label: 'Gym accessories',
      badge: 'bg-ink text-white border-zinc-400/40',
      strip: 'from-zinc-500 via-zinc-500 to-zinc-500',
    };
  }
  return {
    label: 'Supplements',
    badge: 'bg-brand-500 text-ink border-brand-500',
    strip: 'from-brand-500 via-brand-500 to-cyan-500',
  };
};

export const ProductsPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const { addItem } = useCart();
  const { showToast } = useToast();

    const categories = [
    { id: 'ALL', label: 'All products' },
    { id: 'SUPPLEMENTS', label: 'Supplements' },
    { id: 'GEAR', label: 'Training gear' },
    { id: 'ACCESSOR', label: 'Accessories' },
  ];

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await productService.getAllProducts();
      setProducts(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = (e, product) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      showToast('Sign in to add items to your cart.', 'warning');
      navigate('/login');
      return;
    }
    if (user?.role !== 'ROLE_CLIENT' && user?.role !== 'ROLE_ADMIN') {
      showToast('Online ordering is only available for member accounts.', 'warning');
      return;
    }
    addItem(product, 1);
    showToast(`Added "${product.name}" to your cart.`, 'success');
  };

  const formatPrice = (val) => {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);
  };

  const filtered = products.filter((p) => {
    const matchCat =
      category === 'ALL' ||
      (p.category &&
        (p.category.toUpperCase().includes(category) ||
          category.includes(p.category.toUpperCase())));
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.brand && p.brand.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchSearch;
  });

  return (
    <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Hero Header Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-ink text-white p-6 sm:p-10 shadow-elevated">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white">
                <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                <span>FITLIFE OFFICIAL STORE</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
                Supplements &{' '}
                <span className="text-amber-200">fitness accessories</span>
              </h1>
              <p className="text-white/85 text-sm sm:text-base leading-relaxed">
                Officially imported products with verification stamps, to support muscle gain, fat loss and joint protection during heavy training.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-brand-300 shrink-0" />
                <span>100% genuine with verification stamp</span>
              </div>
              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                <Truck className="w-4 h-4 text-sky-300 shrink-0" />
                <span>2-hour express delivery in the city</span>
              </div>
              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                <RotateCcw className="w-4 h-4 text-amber-200 shrink-0" />
                <span>Free returns within 7 days</span>
              </div>
            </div>
          </div>
        </div>

        {/* Elevated Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-zinc-200/95 shadow-card">
          <div className="relative w-full lg:w-96">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by product or brand (Optimum, Mutant...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-50/80 focus:bg-white text-zinc-900 placeholder-zinc-400 text-sm pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
            {categories.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                    active
                      ? 'bg-brand-500 text-ink shadow-xs'
                      : 'bg-zinc-50 text-zinc-700 border border-zinc-200 hover:border-green-300 hover:bg-green-50/50 hover:text-brand-700'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Result Summary */}
        {!loading && (
          <div className="flex items-center justify-between px-1">
            <p className="text-xs sm:text-sm font-medium text-zinc-600">
              Showing <span className="font-extrabold text-zinc-900">{filtered.length}</span> genuine products
            </p>
            {(category !== 'ALL' || search.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setCategory('ALL');
                  setSearch('');
                }}
                className="text-xs font-semibold text-brand-700 hover:text-brand-700 underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="py-20 flex justify-center">
            <Spinner size="lg" />
          </div>
        )}

        {/* Empty State */}
        {!loading && filtered.length === 0 && (
          <div className="bg-white rounded-3xl border border-zinc-200/90 shadow-card p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-600 flex items-center justify-center mx-auto">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900">No matching products</h3>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Try another search term or switch the category to &ldquo;All products&rdquo;.
            </p>
            <Button
              variant="emerald"
              size="sm"
              onClick={() => {
                setCategory('ALL');
                setSearch('');
              }}
            >
              View the whole shop
            </Button>
          </div>
        )}

        {/* Products Grid: Full-bleed Framed Images & Elevated Product Cards */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filtered.map((prod) => {
              const catStyle = getCategoryBadgeStyle(prod.category);
              const inStock = prod.inStock !== false;
              return (
                <div
                  key={prod.id}
                  className="group bg-white rounded-2xl border border-zinc-200/95 ring-1 ring-zinc-900/[0.03] shadow-card hover:shadow-elevated hover:border-brand-500 hover:-translate-y-1 transition-[transform,box-shadow,border-color] duration-200 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Top Category Accent Line */}
                    <div className={`h-1 w-full bg-gradient-to-r ${catStyle.strip}`} />

                    {/* Full-bleed Edge-to-Edge Product Image */}
                    <Link
                      to={`/products/${prod.id}`}
                      className="block relative h-52 w-full overflow-hidden bg-zinc-900 border-b border-zinc-200/80"
                    >
                      <img
                        src={prod.imageUrl || FALLBACK_PRODUCT_IMG}
                        alt={prod.name}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = FALLBACK_PRODUCT_IMG;
                        }}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />

                      {/* Subtle bottom vignette so image borders and badges pop */}
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/65 via-zinc-950/10 to-transparent pointer-events-none" />

                      {/* Top-Left Category Pill */}
                      <span
                        className={`absolute top-3 left-3 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wide border shadow-xs ${catStyle.badge}`}
                      >
                        {catStyle.label}
                      </span>

                      {/* Top-Right Stock Badge */}
                      <span
                        className={`absolute top-3 right-3 px-2 py-0.5 rounded-full text-xs font-bold shadow-xs ${
                          inStock
                            ? 'bg-white/95 text-brand-700 border border-green-200'
                            : 'bg-rose-600 text-white border border-rose-400'
                        }`}
                      >
                        {inStock ? '● In stock' : 'Out of stock'}
                      </span>

                      {/* Bottom-Left Brand Pill */}
                      {prod.brand && (
                        <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-white/95 text-zinc-900 text-xs font-extrabold uppercase tracking-wider shadow-xs">
                          {prod.brand}
                        </span>
                      )}
                    </Link>

                    {/* Card Body */}
                    <div className="p-4 space-y-2.5">
                      <Link to={`/products/${prod.id}`} className="block">
                        <h3 className="text-sm font-bold text-zinc-900 group-hover:text-brand-700 transition-colors line-clamp-2 min-h-[2.5rem] leading-snug">
                          {prod.name}
                        </h3>
                      </Link>

                      {prod.description && (
                        <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed min-h-[2rem]">
                          {prod.description}
                        </p>
                      )}

                      {/* Highlighted Price & Weight Box */}
                      <div className="pt-1">
                        <div className="px-3 py-2 rounded-xl bg-green-50/70 border border-green-200/70 flex items-center justify-between gap-2">
                          <span className="text-base font-extrabold text-zinc-900">
                            {formatPrice(prod.price)}
                          </span>
                          {prod.weightKg ? (
                            <span className="text-xs font-semibold text-zinc-600 bg-white px-2 py-0.5 rounded-md border border-zinc-200/80 shrink-0">
                              {prod.weightKg} kg
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                              <PackageCheck className="w-3.5 h-3.5" /> Genuine
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Buttons */}
                  <div className="px-4 pb-4 pt-1">
                    <div className="grid grid-cols-2 gap-2.5">
                      <Link
                        to={`/products/${prod.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-50 hover:bg-zinc-100 text-zinc-700 hover:text-zinc-900 border border-zinc-200/90 text-xs font-semibold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span>Details</span>
                      </Link>
                      <button
                        type="button"
                        disabled={!inStock}
                        onClick={(e) => handleAddToCart(e, prod)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-brand-500 disabled:opacity-50 disabled:cursor-not-allowed text-ink text-xs font-bold shadow-xs active:scale-[0.98] transition-[transform,background] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                        <span>Add to cart</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
};

export default ProductsPage;
