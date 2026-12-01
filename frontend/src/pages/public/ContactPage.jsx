import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  CheckCircle2,
  Sparkles,
  Award,
  MessageSquare,
  Building2,
  Navigation,
  Car,
  ArrowRight,
  ExternalLink,
  Copy,
  MessageCircle,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';

// Cập nhật link Zalo & Messenger thật của phòng tập tại đây
const ZALO_PHONE = '0988111222';
const ZALO_DISPLAY = '0988 111 222';
const ZALO_URL = `https://zalo.me/${ZALO_PHONE}`;
const MESSENGER_HANDLE = 'fitlifegym.vn';
const MESSENGER_URL = `https://m.me/${MESSENGER_HANDLE}`;

export const ContactPage = () => {
  const { showToast } = useToast();

  const handleCopy = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`Copied ${label}: ${value}`, 'success');
    } catch {
      showToast('Could not access clipboard.', 'warning');
    }
  };

  const contactItems = [
    {
      icon: MapPin,
      label: 'Club address',
      value: '188 Nguyen Hue, Ben Nghe Ward, District 1, Ho Chi Minh City',
      iconWrap: 'bg-green-100 text-green-700 ring-4 ring-brand-500/30',
      highlight: false,
    },
    {
      icon: Phone,
      label: 'Free advice hotline',
      value: '1900 8899 / 0988 111 222',
      href: 'tel:19008899',
      iconWrap: 'bg-blue-100 text-blue-700 ring-4 ring-blue-50',
      highlight: true,
    },
    {
      icon: Mail,
      label: 'Email',
      value: 'support@fitlifegym.vn',
      href: 'mailto:support@fitlifegym.vn',
      iconWrap: 'bg-zinc-100 text-zinc-700 ring-4 ring-zinc-50',
      highlight: false,
    },
    {
      icon: Clock,
      label: 'Opening hours',
      value: '05:30 - 22:00 (Monday to Sunday & public holidays)',
      iconWrap: 'bg-amber-100 text-amber-700 ring-4 ring-amber-50',
      highlight: false,
    },
  ];

  return (
    <div className="bg-zinc-50/90 py-8 md:py-12 min-h-screen border-b border-zinc-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Hero Header Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-ink text-white p-7 sm:p-10 shadow-elevated">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white">
                <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                <span>CONTACT &amp; MEMBER SUPPORT</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
                Message us directly on{' '}
                <span className="text-amber-200">Zalo or Messenger</span>
              </h1>
              <p className="text-white/85 text-sm sm:text-base leading-relaxed">
                Reach our front desk team immediately for package pricing, 1-on-1 PT schedules, and free gym tours — no waiting for callbacks.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                <CheckCircle2 className="w-4 h-4 text-brand-300 shrink-0" />
                <span>Instant two-way chat support</span>
              </div>
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                <Award className="w-4 h-4 text-amber-200 shrink-0" />
                <span>1 free InBody 770 scan at the desk</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Information & Direct Messaging Channels */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
              <div className="h-1.5 w-full bg-brand-500" />
              <div className="p-6 sm:p-7 space-y-5">
                <div className="flex items-center gap-3 border-b border-zinc-100 pb-4">
                  <div className="w-10 h-10 rounded-xl bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-zinc-900">Head office</h3>
                    <p className="text-xs text-zinc-500">FitLife Flagship gym</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {contactItems.map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={idx}
                        className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 hover:border-green-300 transition-colors"
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.iconWrap}`}>
                          <Icon className="w-4 h-4 stroke-[2.2]" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                            {item.label}
                          </h4>
                          {item.href ? (
                            <a
                              href={item.href}
                              className={`block text-xs sm:text-sm leading-relaxed mt-0.5 hover:underline ${
                                item.highlight ? 'text-zinc-900 font-extrabold' : 'text-zinc-800 font-semibold'
                              }`}
                            >
                              {item.value}
                            </a>
                          ) : (
                            <p className="text-xs sm:text-sm leading-relaxed mt-0.5 text-zinc-800 font-semibold">
                              {item.value}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="relative rounded-3xl overflow-hidden bg-ink text-white p-6 shadow-card">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-300/20 border border-amber-200/30 text-amber-200 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-sm font-extrabold text-white">Walk-in visitor perks</h4>
                  <p className="text-xs text-white/85 leading-relaxed">
                    Visit us at 188 Nguyen Hue for a muscle/fat analysis <strong className="text-amber-200">InBody 770</strong> and try our international-standard training floor for free.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Direct Zalo & Messenger Support */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
              <div className="h-1.5 w-full bg-ink" />
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-3.5 border-b border-zinc-100 pb-4">
                  <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 ring-4 ring-blue-50 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold text-zinc-900">Chat directly with FitLife</h3>
                    <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                      Choose Zalo or Facebook Messenger below so our advisors can reply to you directly in real time.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Zalo Card */}
                  <div className="p-5 rounded-2xl bg-sky-50/70 border border-sky-200 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-600 text-white text-xs font-extrabold">
                          <MessageCircle className="w-3.5 h-3.5" /> Zalo Official
                        </span>
                        <span className="text-[11px] font-bold text-sky-800">05:30 – 22:00</span>
                      </div>
                      <h4 className="text-base font-extrabold text-zinc-900">Tư vấn qua Zalo</h4>
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        Nhắn tin trực tiếp để hỏi giá gói tập, đặt lịch tập thử hoặc hỗ trợ check-in / giữ gói.
                      </p>
                      <p className="text-sm font-extrabold text-sky-900 pt-1">
                        Zalo: {ZALO_DISPLAY}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={ZALO_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors"
                      >
                        Mở Zalo chat <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy(ZALO_PHONE, 'Zalo phone')}
                        className="h-10 px-3 rounded-xl bg-white border border-sky-200 text-sky-800 hover:bg-sky-100/60 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Copy Zalo number"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </button>
                    </div>
                  </div>

                  {/* Messenger Card */}
                  <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-600 text-white text-xs font-extrabold">
                          <MessageSquare className="w-3.5 h-3.5" /> Messenger
                        </span>
                        <span className="text-[11px] font-bold text-indigo-800">Phản hồi nhanh</span>
                      </div>
                      <h4 className="text-base font-extrabold text-zinc-900">Facebook Messenger</h4>
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        Nhắn trực tiếp tới Fanpage FitLife Gym để được PT tư vấn lộ trình và giải đáp thắc mắc.
                      </p>
                      <p className="text-sm font-extrabold text-indigo-900 pt-1">
                        @{MESSENGER_HANDLE}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={MESSENGER_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                      >
                        Mở Messenger <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy(`@${MESSENGER_HANDLE}`, 'Messenger page')}
                        className="h-10 px-3 rounded-xl bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-100/60 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Copy Messenger handle"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </button>
                    </div>
                  </div>
                </div>

                {/* Hotline & Email fallback */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-100">
                  <a
                    href="tel:19008899"
                    className="p-4 rounded-2xl bg-green-50 border border-green-200 hover:bg-green-100/70 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center gap-2 text-zinc-900 font-extrabold text-sm">
                      <Phone className="w-4 h-4" /> Call the hotline: 1900 8899
                    </div>
                    <p className="text-xs text-brand-700">Advisors available 05:30 - 22:00 daily.</p>
                  </a>

                  <a
                    href="mailto:support@fitlifegym.vn"
                    className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 hover:bg-zinc-100/70 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center gap-2 text-zinc-900 font-extrabold text-sm">
                      <Mail className="w-4 h-4" /> support@fitlifegym.vn
                    </div>
                    <p className="text-xs text-zinc-600">Corporate memberships &amp; freeze requests.</p>
                  </a>
                </div>

                <div className="pt-2 flex flex-wrap gap-3">
                  <Link to="/packages">
                    <Button variant="primary">
                      See package prices <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                  <Link to="/trainers">
                    <Button variant="secondary">Meet our trainers</Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Google Maps Section */}
        <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
          <div className="h-1.5 w-full bg-brand-500" />
          <div className="p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">
                  Central District 1 location
                </span>
                <h3 className="text-xl font-extrabold text-zinc-900 mt-0.5">
                  Directions to FitLife Flagship Club
                </h3>
                <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                  188 Nguyen Hue, Ben Nghe Ward, District 1, Ho Chi Minh City
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-700">
                  <Car className="w-3.5 h-3.5 text-brand-600" /> Free basement parking for members
                </span>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=188+Nguyen+Hue,+Ben+Nghe,+Quan+1,+Ho+Chi+Minh"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-500 text-ink text-xs font-bold shadow-xs transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Open in Google Maps</span>
                </a>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-zinc-200 shadow-inner bg-zinc-100 h-80 sm:h-96">
              <iframe
                title="Map of FitLife at 188 Nguyen Hue"
                src="https://www.google.com/maps?q=188+Nguy%E1%BB%85n+Hu%E1%BB%87,+Qu%E1%BA%ADn+1,+H%E1%BB%93+Ch%C3%AD+Minh&output=embed"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactPage;