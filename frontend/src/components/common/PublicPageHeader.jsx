
export const PublicPageHeader = ({
  eyebrow,
  title,
  description,
  highlights = [],
  image,
  badge,
  className = '',
}) => (
  <header
    className={`relative overflow-hidden rounded-3xl bg-white border border-zinc-200/80 shadow-card grid ${
      image ? 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]' : ''
    } ${className}`}
  >
    {/* Vệt cam mờ trang trí góc trên trái */}
    <div
      className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-brand-500/10 blur-3xl"
      aria-hidden="true"
    />

    <div className="relative p-6 sm:p-10 lg:py-12">
      {eyebrow && (
        <p className="text-xs font-semibold tracking-[0.12em] uppercase text-brand-700">{eyebrow}</p>
      )}
      <h1 className="heading-display mt-3 text-4xl sm:text-5xl lg:text-6xl text-zinc-900">{title}</h1>
      <div className="mt-4 h-1 w-12 rounded-full bg-brand-500" aria-hidden="true" />
      {description && (
        <p className="mt-4 text-base text-zinc-600 leading-relaxed max-w-xl">{description}</p>
      )}

      {highlights.length > 0 && (
        <ul className="mt-7 grid gap-3 sm:grid-cols-3">
          {highlights.map(({ icon: Icon, label, sub }) => (
            <li key={label} className="flex items-start gap-3">
              <span className="w-9 h-9 shrink-0 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
                <Icon className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-zinc-900 leading-tight">{label}</span>
                {sub && <span className="block text-xs text-zinc-500 mt-0.5">{sub}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>

    {image && (
      <div className="relative order-first lg:order-none h-44 sm:h-56 lg:h-auto min-h-full">
        <img src={image} alt="" className="absolute inset-0 w-full h-full object-cover" loading="eager" />
        {/* Mép hoà vào nền trắng: dưới trên mobile, trái trên desktop */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-white via-white/10 to-transparent lg:bg-gradient-to-r lg:from-white lg:via-white/20 lg:to-transparent"
          aria-hidden="true"
        />
        {badge && (
          <div className="hidden sm:flex absolute bottom-5 right-5 items-center gap-3 rounded-2xl bg-ink/90 backdrop-blur px-4 py-3 shadow-elevated">
            <span className="heading-display text-3xl text-brand-500 leading-none">{badge.value}</span>
            <span className="text-xs text-zinc-300 leading-snug max-w-[9rem]">{badge.label}</span>
          </div>
        )}
      </div>
    )}
  </header>
);

export default PublicPageHeader;
