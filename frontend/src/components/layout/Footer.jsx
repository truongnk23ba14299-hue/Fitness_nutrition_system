import React from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, Phone, MapPin, Clock } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="bg-ink text-zinc-400 pt-12 pb-8 sm:pt-16 sm:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Footer Links Grid */}
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-5 gap-8 sm:gap-10 mb-10">
          
          {/* Brand Info */}
          <div className="col-span-2 lg:col-span-2 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5 group select-none">
              <div className="w-9 h-9 rounded-[10px] bg-brand-500 flex items-center justify-center text-ink">
                <Dumbbell className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
              </div>
              <span className="heading-display text-2xl text-white">FitLife</span>
            </Link>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-sm">
              A gym with personal trainers and tailored meal plans. Your package, PT schedule and progress live in one account.
            </p>
          </div>

          {/* Dịch vụ tập luyện */}
          <div>
            <h2 className="text-xs font-semibold text-white uppercase tracking-[0.08em] mb-3">
              Services
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link to="/packages" className="hover:text-white transition-colors py-2 inline-block">
                  Gym packages
                </Link>
              </li>
              <li>
                <Link to="/trainers" className="hover:text-white transition-colors py-2 inline-block">
                  1-on-1 personal training
                </Link>
              </li>
              <li>
                <Link to="/equipments" className="hover:text-white transition-colors py-2 inline-block">
                  Equipment & exercises
                </Link>
              </li>
            </ul>
          </div>

          {/* Dinh dưỡng & Sản phẩm */}
          <div>
            <h2 className="text-xs font-semibold text-white uppercase tracking-[0.08em] mb-3">
              Shop
            </h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link to="/products" className="hover:text-white transition-colors py-2 inline-block">
                  Supplements
                </Link>
              </li>
              <li>
                <Link to="/products" className="hover:text-white transition-colors py-2 inline-block">
                  Training accessories
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-white transition-colors py-2 inline-block">
                  Your cart
                </Link>
              </li>
            </ul>
          </div>

          {/* Thông tin liên hệ */}
          <div className="col-span-2 lg:col-span-1">
            <h2 className="text-xs font-semibold text-white uppercase tracking-[0.08em] mb-3">
              Contact
            </h2>
            <ul className="space-y-3 text-sm text-zinc-400 leading-relaxed">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
                <span>188 Nguyen Hue, District 1, Ho Chi Minh City</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-brand-500 shrink-0" />
                <span>Hotline: 1900 8899 / 0988 111 222</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-brand-500 shrink-0" />
                <span>05:30–22:00, Monday to Sunday</span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar: Copyright */}
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400 text-center sm:text-left">
          <p>© 2026 FitLife & Nutrition. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link to="/about" className="hover:text-white transition-colors py-2">About us</Link>
            <Link to="/contact" className="hover:text-white transition-colors py-2">Contact</Link>
          </div>
        </div>

      </div>
    </footer>
  );
};

export default Footer;
