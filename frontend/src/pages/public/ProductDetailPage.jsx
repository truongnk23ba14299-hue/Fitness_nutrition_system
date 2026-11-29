import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  ArrowLeft,
  ShieldCheck,
  Truck,
  RotateCcw,
  Plus,
  Minus,
  PackageCheck,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';

const FALLBACK_DETAIL_IMG =
  'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=800&auto=format&fit=crop&q=80';

export const ProductDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const { addItem } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    setLoading(true);
    productService
      .getProductById(id)
      .then((data) => setProduct(data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAddToCart = () => {
    if (!product) return;
    if (!isAuthenticated) {
      showToast('Sign in to add items to your cart.', 'warning');
      navigate('/login');
      return;
    }
    if (user?.role !== 'ROLE_CLIENT' && user?.role !== 'ROLE_ADMIN') {
      showToast('Online ordering is only available for member accounts.', 'warning');
      return;
    }
    addItem(product, quantity);
    showToast(`Added ${quantity} added to your cart.`, 'success');
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (!isAuthenticated) {
      showToast('Sign in to buy.', 'warning');
      navigate('/login');
      return;
    }
    if (user?.role !== 'ROLE_CLIENT' && user?.role !== 'ROLE_ADMIN') {
      showToast('Online ordering is only available for member accounts.', 'warning');
      return;
    }
    addItem(product, quantity);
    navigate('/cart');
  };

  const formatPrice = (val) => {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);
  };

  if (loading) return <Spinner size="lg" className="my-20" />;

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto py-20 text-center">
        <p className="text-zinc-500 mb-4">Product not found.</p>
        <Link to="/products">
          <Button variant="secondary">Back to the shop</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-zinc-50/90 py-8 md:py-14 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        
        {/* Back Link */}
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200/90 shadow-2xs text-xs font-semibold text-zinc-700 hover:text-brand-700 hover:border-green-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to products
        </Link>

        {/* Product Details Card */}
        <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            
            {/* Left Column: Full-bleed Framed Image */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border-2 border-zinc-200/90 ring-4 ring-zinc-100 bg-zinc-900 h-[360px] sm:h-[440px] shadow-card group">
                <img
                  src={product.imageUrl || FALLBACK_DETAIL_IMG}
                  alt={product.name}
                  decoding="async"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = FALLBACK_DETAIL_IMG;
                  }}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/50 via-transparent to-transparent pointer-events-none" />
                {product.brand && (
                  <span className="absolute bottom-4 left-4 px-3 py-1.5 rounded-xl bg-white/95 text-zinc-900 text-xs font-extrabold uppercase tracking-wider shadow-xs">
                    Brand: {product.brand}
                  </span>
                )}
              </div>
            </div>

            {/* Right Column: Information & Actions */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <Badge size="sm" variant="success">{product.category}</Badge>
                  {product.inStock !== false ? (
                    <span className="inline-flex items-center gap-1 text-xs text-green-700 font-bold bg-green-50 px-2.5 py-1 rounded-full border border-green-200">
                      <PackageCheck className="w-3.5 h-3.5" /> In stock
                    </span>
                  ) : (
                    <span className="text-xs text-rose-700 font-bold bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                      Temporarily out of stock
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 leading-snug">
                  {product.name}
                </h1>

                <div className="mt-4 p-4 rounded-2xl bg-zinc-50 border border-green-200/80 flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-zinc-900">
                      {formatPrice(product.price)}
                    </span>
                    <span className="text-xs font-medium text-zinc-500">/ Genuine product</span>
                  </div>
                  {product.weightKg && (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-green-200 text-xs font-bold text-zinc-700">
                      Weight: {product.weightKg} kg
                    </span>
                  )}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2 border-t border-zinc-100 pt-4">
                <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider">
                  Description & benefits
                </h3>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  {product.description}
                </p>
              </div>

              {/* Quantity Selector */}
              <div className="flex items-center gap-4 pt-1">
                <span className="text-xs font-bold text-zinc-700 uppercase tracking-wider">Quantity:</span>
                <div className="flex items-center border border-zinc-200 rounded-xl bg-zinc-50 shadow-2xs overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="p-2.5 text-zinc-600 hover:bg-white transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-12 text-center text-sm font-extrabold text-zinc-900 bg-white py-2 border-x border-zinc-200">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(quantity + 1)}
                    className="p-2.5 text-zinc-600 hover:bg-white transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={handleAddToCart}
                  disabled={product.inStock === false}
                  className="w-full border-green-200 text-green-800 bg-green-50/60 hover:bg-green-100/70 font-bold"
                >
                  <ShoppingBag className="w-4 h-4" /> Add to cart
                </Button>
                <Button
                  variant="emerald"
                  size="lg"
                  onClick={handleBuyNow}
                  disabled={product.inStock === false}
                  className="w-full bg-brand-500 font-bold shadow-md"
                >
                  Mua ngay
                </Button>
              </div>

              {/* Value Guarantees */}
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-zinc-100 text-center">
                <div className="p-3 bg-green-50/60 rounded-xl border border-green-200/70">
                  <ShieldCheck className="w-4 h-4 text-brand-600 mx-auto mb-1" />
                  <span className="block text-xs font-bold text-zinc-800">100% genuine</span>
                </div>
                <div className="p-3 bg-sky-50/60 rounded-xl border border-sky-200/70">
                  <Truck className="w-4 h-4 text-sky-600 mx-auto mb-1" />
                  <span className="block text-xs font-bold text-zinc-800">2-hour delivery</span>
                </div>
                <div className="p-3 bg-zinc-50/60 rounded-xl border border-zinc-200/70">
                  <RotateCcw className="w-4 h-4 text-zinc-600 mx-auto mb-1" />
                  <span className="block text-xs font-bold text-zinc-800">7-day returns</span>
                </div>
              </div>

            </div>

          </div>
        </div>

      </div>
    </div>
  );
};

export default ProductDetailPage;
