import React, { useState } from 'react';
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
  Send,
  ArrowRight,
} from 'lucide-react';
import { leadService } from '../../services/leadService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';

const TOPICS = [
  'Membership advice',
  'Book a 1-on-1 PT session',
  'InBody & nutrition check',
  'Corporate plans / membership freeze',
  'Other',
];

export const ContactPage = () => {
  const { showToast } = useToast();
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    topic: TOPICS[0],
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedLead, setSubmittedLead] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullName = formData.fullName.trim();
    const phone = formData.phone.trim();
    const message = formData.message.trim();
    if (!fullName || !phone || !message) {
      showToast('Fill in your name, phone number and message.', 'warning');
      return;
    }
    if (!/^(0|\+84)[0-9]{8,10}$/.test(phone.replace(/[\s.-]/g, ''))) {
      showToast('Phone number isn’t in a Vietnamese format (e.g. 0912345678).', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await leadService.createLead({
        fullName,
        phone: phone.replace(/[\s.-]/g, ''),
        email: formData.email.trim() || null,
        topic: formData.topic,
        message,
      });
      setSubmittedLead(res);
      showToast(res?.responseMessage || 'Your request was sent.', 'success');
      setFormData({
        fullName: '',
        phone: '',
        email: '',
        topic: TOPICS[0],
        message: '',
      });
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t send your request. Try again.'), 'error');
    } finally {
      setSubmitting(false);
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
                We’re ready{' '}
                <span className="text-amber-200">to help you</span>
              </h1>
              <p className="text-white/85 text-sm sm:text-base leading-relaxed">
                Visit FitLife in person or reach us by hotline/email for package advice and a free trial session.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                <CheckCircle2 className="w-4 h-4 text-brand-300 shrink-0" />
                <span>Help with packages &amp; PT bookings</span>
              </div>
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white">
                <Award className="w-4 h-4 text-amber-200 shrink-0" />
                <span>1 free InBody 770 scan at the desk</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Information & Direct Support Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
              <div className="h-1.5 w-full bg-brand-500 " />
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

          {/* Right Column: Consultation Form + Direct Channels */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-zinc-200/95 shadow-elevated overflow-hidden">
              <div className="h-1.5 w-full bg-ink" />
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-3.5 border-b border-zinc-100 pb-4">
                  <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 ring-4 ring-blue-50 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold text-zinc-900">Request a consultation</h3>
                    <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                      Leave your details below — the FitLife front desk &amp; advisors will contact you soon.
                    </p>
                  </div>
                </div>

                {submittedLead ? (
                  <div className="p-5 rounded-2xl bg-green-50 border border-green-200 space-y-3">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-6 h-6 text-brand-600 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs sm:text-sm text-brand-700">
                        <p className="font-extrabold text-zinc-900">
                          Received consultation request #{submittedLead.id}
                        </p>
                        <p className="text-brand-700 leading-relaxed">
                          {submittedLead.responseMessage ||
                            'Request sent! Our customer care team will contact you within 24 hours.'}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="emerald"
                      size="sm"
                      onClick={() => setSubmittedLead(null)}
                    >
                      Send another request
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <Input
                        label="Full name *"
                        placeholder="Jane Nguyen"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        required
                      />
                      <Input
                        label="Phone number *"
                        type="tel"
                        placeholder="0912 345 678"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <Input
                        label="Email (optional)"
                        type="email"
                        placeholder="email@fitlife.vn"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                          Topic
                        </label>
                        <select
                          value={formData.topic}
                          onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                          className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 px-3.5 py-2.5 outline-none focus:border-brand-500"
                        >
                          {TOPICS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                        What would you like to ask? *
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Your training goal, when you’re free, or questions about packages..."
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                        className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500"
                        required
                      />
                    </div>

                    <Button type="submit" variant="emerald" isLoading={submitting} className="w-full sm:w-auto">
                      <Send className="w-4 h-4" /> Send request
                    </Button>
                  </form>
                )}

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
                    className="p-4 rounded-2xl bg-sky-50 border border-sky-200 hover:bg-sky-100/70 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center gap-2 text-sky-800 font-extrabold text-sm">
                      <Mail className="w-4 h-4" /> support@fitlifegym.vn
                    </div>
                    <p className="text-xs text-sky-700">Get corporate pricing &amp; membership freezes.</p>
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
          <div className="h-1.5 w-full bg-brand-500 " />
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
