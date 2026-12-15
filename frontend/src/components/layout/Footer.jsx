import React from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, Phone, MapPin, Clock, Facebook, Instagram, Youtube, MessageCircle } from 'lucide-react';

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

// Mạng xã hội: đang là mock nên href = null → icon chỉ hiển thị (có hover), không bấm được.
// Khi có link thật, điền href vào là icon tự thành link mở tab mới.
const SOCIALS = [
  { label: 'Facebook', icon: Facebook, href: null },
  { label: 'Instagram', icon: Instagram, href: null },
  { label: 'YouTube', icon: Youtube, href: null },
  { label: 'Zalo', icon: MessageCircle, href: null },
];

const socialClass =
  'w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-zinc-300';

// Footer cân đối: giữ đủ nhóm nội dung nhưng khoảng đệm và giãn dòng gọn hơn bản cũ
export const Footer = () => {
  return (
    <footer className="bg-ink text-zinc-400">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-10 pb-6">
        <div className="grid grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-6 lg:gap-x-14 gap-y-8">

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
            <ul className="flex items-center gap-2 pt-1">
              {SOCIALS.map(({ label, icon: Icon, href }) => (
                <li key={label}>
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={label}
                      title={label}
                      className={`${socialClass} hover:bg-brand-500 hover:text-ink hover:border-brand-500 transition-colors`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <span
                      className={`${socialClass} cursor-default hover:bg-brand-500 hover:text-ink hover:border-brand-500 transition-colors`}
                      title={label}
                      aria-label={label}
                      role="img"
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Nhóm liên kết */}
          {COLUMNS.map((col) => (
            <div key={col.title} className="pt-8 border-t border-white/10 lg:pt-0 lg:border-0">
              <h2 className="text-xs font-semibold text-white uppercase tracking-[0.08em] mb-2.5">
                {col.title}
              </h2>
              <ul className="space-y-1 lg:space-y-0.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="hover:text-white transition-colors py-1.5 lg:py-1 inline-block leading-snug">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Liên hệ */}
          <div className="col-span-2 lg:col-span-1 pt-8 border-t border-white/10 lg:pt-0 lg:border-0">
            <h2 className="text-xs font-semibold text-white uppercase tracking-[0.08em] mb-2.5">
              Contact
            </h2>
            <ul className="space-y-3 lg:space-y-2 text-sm leading-relaxed">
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
        <div className="mt-8 pt-5 border-t border-white/10 flex flex-col-reverse items-center gap-2 text-center sm:flex-row sm:justify-between sm:text-left text-xs">
          <p>© 2026 FitLife & Nutrition. All rights reserved.</p>
          <Link to="/about" className="hover:text-white transition-colors py-1">About us</Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
