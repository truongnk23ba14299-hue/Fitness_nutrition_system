import React from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, QrCode, Salad, CalendarCheck2 } from 'lucide-react';

/**
 * Khung chung cho /login và /register: panel thương hiệu nền tối bên trái (ẩn trên điện thoại),
 * form một cột bên phải.
 */
export const AuthShell = ({
  activeTab = 'login',
  title,
  subtitle,
  redirectParam = '',
  children,
}) => {
  const loginPath = redirectParam ? `/login?redirect=${encodeURIComponent(redirectParam)}` : '/login';
  const registerPath = redirectParam
    ? `/register?redirect=${encodeURIComponent(redirectParam)}`
    : '/register';

  const highlights = [
    { icon: QrCode, text: 'Your check-in QR code, always in your account' },
    { icon: Salad, text: 'Meal plans and calories matched to your goal' },
    { icon: CalendarCheck2, text: 'Book PT sessions and see your schedule on your phone' },
  ];

  const tabClass = (active) =>
    `h-10 flex items-center justify-center rounded-lg text-sm transition-colors select-none ${
      active ? 'bg-white text-zinc-900 font-semibold shadow-2xs border border-zinc-200' : 'text-zinc-600 hover:text-zinc-900 font-medium'
    }`;

  return (
    <div className="min-h-[calc(100vh-4.5rem)] bg-zinc-50 py-6 sm:py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-white border border-zinc-200 shadow-card">
        {/* Panel thương hiệu */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 bg-ink text-white">
          <Link to="/" className="inline-flex items-center gap-2.5 select-none w-fit">
            <span className="w-9 h-9 rounded-[10px] bg-brand-500 flex items-center justify-center text-ink">
              <Dumbbell className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
            </span>
            <span className="heading-display text-2xl">FitLife</span>
          </Link>

          <div>
            <p className="heading-display text-5xl xl:text-6xl">
              Today’s
              <br />
              workout
              <br />
              <span className="text-brand-700">is waiting.</span>
            </p>
            <ul className="mt-8 space-y-4">
              {highlights.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-sm text-zinc-300">
                  <Icon className="w-5 h-5 text-brand-500 shrink-0" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-zinc-400">Open 05:30–22:00 daily · District 1, HCMC</p>
        </div>

        {/* Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto">
            <div className="lg:hidden mb-6">
              <Link to="/" className="inline-flex items-center gap-2.5 select-none">
                <span className="w-9 h-9 rounded-[10px] bg-brand-500 flex items-center justify-center text-ink">
                  <Dumbbell className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
                </span>
                <span className="heading-display text-2xl text-ink">FitLife</span>
              </Link>
            </div>

            <nav aria-label="Sign in or create an account" className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-zinc-100 mb-6">
              <Link to={loginPath} aria-current={activeTab === 'login' ? 'page' : undefined} className={tabClass(activeTab === 'login')}>
                Sign in
              </Link>
              <Link to={registerPath} aria-current={activeTab === 'register' ? 'page' : undefined} className={tabClass(activeTab === 'register')}>
                Create account
              </Link>
            </nav>

            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-zinc-900 tracking-tight">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-zinc-600">{subtitle}</p>}
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthShell;
