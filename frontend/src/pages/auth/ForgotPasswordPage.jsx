import React from 'react';
import { Link } from 'react-router-dom';
import {
  Dumbbell,
  ArrowLeft,
  ShieldCheck,
  MapPin,
  IdCard,
  KeyRound,
  Phone,
  Mail,
  Clock,
} from 'lucide-react';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';

export const ForgotPasswordPage = () => {
  const steps = [
    {
      icon: MapPin,
      title: '1. Visit the FitLife front desk in person',
      desc: '188 Nguyen Hue, Ben Nghe Ward, District 1, Ho Chi Minh City (open 05:30 - 22:00 every day).',
      badge: 'bg-green-100 text-green-700',
    },
    {
      icon: IdCard,
      title: '2. Show proof of identity',
      desc: 'Bring your national ID (original or VNeID) and your registered phone number or email so staff can match your account.',
      badge: 'bg-sky-100 text-sky-700',
    },
    {
      icon: KeyRound,
      title: '3. Get a new password at the desk',
      desc: 'Once verified, the front desk issues a new password on the spot. Change it to your own after you sign in.',
      badge: 'bg-amber-100 text-amber-700',
    },
  ];

  return (
    <div className="min-h-[85vh] bg-white flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center">
        <Link to="/" className="inline-flex items-center gap-2.5 mb-3 group select-none">
          <div className="w-11 h-11 rounded-2xl bg-brand-500 flex items-center justify-center text-ink shadow-md ring-1 ring-brand-500/30 group-hover:scale-105 transition-all">
            <Dumbbell className="w-6 h-6 stroke-[2.4]" />
          </div>
          <span className="text-2xl font-extrabold text-zinc-900 tracking-tight">
            Fit<span className="text-brand-700">Life</span>
            <span className="text-green-700 font-extrabold">.</span>
          </span>
        </Link>
        <h2 className="text-2xl font-extrabold text-zinc-900 tracking-tight">
          Identity check &amp; password reset
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-zinc-500">
          We verify you in person at the gym to keep member accounts safe
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-lg">
        <Card className="p-6 sm:p-8 space-y-5 border-zinc-200 shadow-elevated">
          <div className="p-4 rounded-2xl bg-green-50 border border-green-200 text-green-950 text-xs flex items-start gap-3 leading-relaxed">
            <ShieldCheck className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm text-brand-700">
                Visit the gym to verify your identity &amp; reset your password
              </p>
              <p className="text-brand-700 mt-1">
                To prevent account takeover of packages and PT bookings, FitLife verifies the account owner and resets passwords in person at the front desk.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 flex items-start gap-3"
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${step.badge}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5 text-xs">
                    <p className="font-bold text-zinc-900">{step.title}</p>
                    <p className="text-zinc-600 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-2 text-xs text-zinc-700">
            <p className="font-bold text-zinc-900">Contact the front desk first if you need help:</p>
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <span>
                Front desk hotline: <strong>1900 8899 / 0988 111 222</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <span>
                Support email: <strong>support@fitlifegym.vn</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <span>
                Desk hours: <strong>05:30 - 22:00 daily</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <Link to="/contact" className="block">
              <Button variant="emerald" className="w-full">
                See gym address
              </Button>
            </Link>
            <Link to="/login" className="block">
              <Button variant="secondary" className="w-full">
                <ArrowLeft className="w-4 h-4" /> Back to sign in
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
