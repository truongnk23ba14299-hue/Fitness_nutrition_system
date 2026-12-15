import React, { useMemo, useState } from 'react';
import { formatCompactVND, formatVND, niceScale } from './chartFormat';
import { useElementWidth } from './useElementWidth';

/**
 * Plain SVG bar chart that scales to its container.
 *
 * Props:
 * - data: array of objects, each one a bar / bar group
 * - xKey: key for the X-axis label
 * - series: [{ key, label, color }]
 * - stacked: true → stacked bars; false → grouped side-by-side bars
 * - height: height (px), default 260
 * - yFormat: formatter for the Y axis + bar labels (default: compact VND "4.7M")
 * - valueFormat: tooltip value formatter (default: full VND)
 * - highlightIndex: index of the highlighted bar (e.g. current month)
 * - showValues: show the total above each bar
 * - emptyText: content shown when there is no data (or all values are 0)
 */
export const BarChart = ({
  data = [],
  xKey = 'x',
  series = [],
  stacked = false,
  height = 260,
  xFormat = (v) => String(v ?? ''),
  tooltipLabel,
  yFormat = formatCompactVND,
  valueFormat = formatVND,
  highlightIndex = null,
  showValues = true,
  showLegend = true,
  showTotalInTooltip,
  emptyText = 'No data to chart yet',
  className = '',
}) => {
  const [containerRef, width] = useElementWidth();
  const [hoverIndex, setHoverIndex] = useState(null);

  const padding = { top: showValues ? 26 : 16, right: 12, bottom: 34, left: 56 };
  const innerW = Math.max(10, width - padding.left - padding.right);
  const innerH = Math.max(10, height - padding.top - padding.bottom);

  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const totals = data.map((d) => series.reduce((s, sr) => s + num(d[sr.key]), 0));
  const hasData = data.length > 0 && totals.some((t) => t > 0);

  const scale = useMemo(() => {
    const maxVal = stacked
      ? Math.max(0, ...totals)
      : Math.max(0, ...data.flatMap((d) => series.map((s) => num(d[s.key]))));
    return niceScale(0, maxVal > 0 ? maxVal : 1, 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, series, stacked]);

  const yAt = (v) => padding.top + innerH - (v / (scale.max || 1)) * innerH;
  const band = data.length ? innerW / data.length : innerW;
  const groupW = Math.min(band * 0.62, stacked || series.length <= 1 ? 46 : 26 * series.length);
  const barW = stacked || series.length <= 1 ? groupW : groupW / series.length;
  const bandX = (i) => padding.left + i * band;

  const maxLabels = Math.max(2, Math.floor(innerW / 48));
  const labelEvery = Math.max(1, Math.ceil(data.length / maxLabels));
  const multi = series.length > 1;
  const withTotal = showTotalInTooltip ?? multi;
  const hovered = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className={`w-full ${className}`}>
      {showLegend && multi && (
        <div className="flex flex-wrap items-center gap-4 mb-3 text-xs font-semibold text-zinc-600">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}

      <div ref={containerRef} className="relative w-full" style={{ height }}>
        {!hasData ? (
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 text-sm text-zinc-500 font-medium px-4 text-center">
            {emptyText}
          </div>
        ) : (
          <>
            <svg
              width="100%"
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              className="block select-none"
              role="img"
              aria-label={series.map((s) => s.label).join(', ')}
              onMouseLeave={() => setHoverIndex(null)}
            >
              {/* Horizontal grid + Y axis */}
              {scale.ticks.map((t) => (
                <g key={`g-${t}`}>
                  <line x1={padding.left} x2={padding.left + innerW} y1={yAt(t)} y2={yAt(t)} stroke="#e4e4e7" strokeDasharray={t === 0 ? undefined : '4 4'} />
                  <text x={padding.left - 8} y={yAt(t)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="#a1a1aa">
                    {yFormat(t)}
                  </text>
                </g>
              ))}

              {data.map((item, i) => {
                const cx = bandX(i) + band / 2;
                const isHover = hoverIndex === i;
                const isHighlight = highlightIndex === i;
                let stackBase = 0;
                return (
                  <g key={`b-${i}`}>
                    {isHover && <rect x={bandX(i) + 2} y={padding.top} width={band - 4} height={innerH} rx="8" fill="#f4f4f5" />}
                    {series.map((s, si) => {
                      const v = num(item[s.key]);
                      let x;
                      let y;
                      let h;
                      if (stacked) {
                        x = cx - barW / 2;
                        y = yAt(stackBase + v);
                        h = yAt(stackBase) - y;
                        stackBase += v;
                      } else {
                        x = cx - groupW / 2 + si * barW;
                        y = yAt(v);
                        h = yAt(0) - y;
                      }
                      if (h <= 0) return null;
                      const isTop = stacked ? series.slice(si + 1).every((s2) => num(item[s2.key]) <= 0) : true;
                      const radius = isTop ? Math.min(6, barW / 2, h) : 0;
                      const fill = s.color;
                      const opacity = highlightIndex === null || isHighlight || isHover ? 1 : 0.55;
                      // Round the top corners of the bar
                      const d = `M${x},${y + h} L${x},${y + radius} Q${x},${y} ${x + radius},${y} L${x + barW - radius},${y} Q${x + barW},${y} ${x + barW},${y + radius} L${x + barW},${y + h} Z`;
                      return <path key={s.key} d={d} fill={fill} fillOpacity={opacity} />;
                    })}
                    {showValues && totals[i] > 0 && (
                      <text
                        x={cx}
                        y={yAt(stacked || !multi ? totals[i] : Math.max(...series.map((s) => num(item[s.key])))) - 7}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill={isHighlight || isHover ? '#F97316' : '#52525b'}
                      >
                        {yFormat(totals[i])}
                      </text>
                    )}
                    {(i % labelEvery === 0 || isHighlight) && (
                      <text x={cx} y={padding.top + innerH + 20} textAnchor="middle" fontSize="11" fontWeight={isHighlight ? '700' : '500'} fill={isHighlight ? '#F97316' : '#71717a'}>
                        {xFormat(item[xKey], item)}
                      </text>
                    )}
                    <rect
                      x={bandX(i)}
                      y={padding.top}
                      width={band}
                      height={innerH}
                      fill="transparent"
                      onMouseEnter={() => setHoverIndex(i)}
                      onClick={() => setHoverIndex(i)}
                    />
                  </g>
                );
              })}
            </svg>

            {hovered && (
              <div
                className="pointer-events-none absolute z-10 min-w-[170px] rounded-xl bg-zinc-900 text-white text-xs shadow-xl px-3 py-2 space-y-1"
                style={{
                  left: `${((bandX(hoverIndex) + band / 2) / width) * 100}%`,
                  top: 4,
                  transform: `translateX(${hoverIndex / Math.max(1, data.length - 1) > 0.65 ? '-105%' : hoverIndex / Math.max(1, data.length - 1) < 0.35 ? '5%' : '-50%'})`,
                }}
              >
                <div className="font-bold text-zinc-200">
                  {tooltipLabel ? tooltipLabel(hovered) : xFormat(hovered[xKey], hovered)}
                </div>
                {series.map((s) => (
                  <div key={s.key} className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-zinc-500">
                      <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: s.color }} />
                      {s.label}
                    </span>
                    <span className="font-bold">{valueFormat(num(hovered[s.key]))}</span>
                  </div>
                ))}
                {withTotal && (
                  <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-1 mt-1">
                    <span className="text-zinc-500">Total</span>
                    <span className="font-extrabold text-brand-300">{valueFormat(totals[hoverIndex])}</span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default BarChart;
