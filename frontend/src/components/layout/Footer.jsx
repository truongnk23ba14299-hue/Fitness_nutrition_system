import React from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, Phone, MapPin, Clock } from 'lucide-react';

const COLUMNS = [
  {
    title: 'Services',
    links: [
      { to: '/packages', label: 'Gym packages' },
      { to: '/trainers', label: '1-on-1 personal training' },
      { to: '/equipments', label: 'Equipment & exercises' },
    ],
  },
  {
    title: 'Shop',
    links: [
      { to: '/products', label: 'Supplements & accessories' },
      { to: '/cart', label: 'Your cart' },
    ],
  },
];

// Footer cân đối: giữ đủ nhóm nội dung nhưng khoảng đệm và giãn dòng gọn hơn bản cũ
export const Footer = () => {
  return (
    <footer className="bg-ink text-zinc-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-6">
        <div className="grid grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-8 lg:gap-x-14 gap-y-7">

          {/* Thương hiệu */}
          <div className="col-span-2 lg:col-span-1 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5 select-none">
              <div className="w-9 h-9 rounded-[10px] bg-brand-500 flex items-center justify-center text-ink">
                <Dumbbell className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
              </div>
              <span className="heading-display text-2xl text-white">FitLife</span>
            </Link>
            <p className="text-sm leading-relaxed max-w-sm">
              A gym with personal trainers and tailored meal plans. Your package, PT schedule and progress live in one account.
            </p>
          </div>

          {/* Nhóm liên kết */}
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="text-xs font-semibold text-white uppercase tracking-[0.08em] mb-2.5">
                {col.title}
              </h2>
              <ul className="space-y-0.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="hover:text-white transition-colors py-1 inline-block">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Liên hệ */}
          <div className="col-span-2 lg:col-span-1">
            <h2 className="text-xs font-semibold text-white uppercase tracking-[0.08em] mb-2.5">
              Contact
            </h2>
            <ul className="space-y-2 text-sm leading-relaxed">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-brand-500 shrink-0 mt-1" aria-hidden="true" />
                <span>188 Nguyen Hue, District 1, Ho Chi Minh City</span>
              </li>
              <li className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-brand-500 shrink-0 mt-1" aria-hidden="true" />
                <span>Hotline: 1900 8899 / 0988 111 222</span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-brand-500 shrink-0 mt-1" aria-hidden="true" />
                <span>05:30–22:00, Monday to Sunday</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Dải bản quyền */}
        <div className="mt-8 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
          <p>© 2026 FitLife & Nutrition. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link to="/about" className="hover:text-white transition-colors">About us</Link>
            <Link to="/contact" className="hover:text-white transition-colors">Contact</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
