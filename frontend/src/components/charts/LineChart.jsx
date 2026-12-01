import React, { useId, useMemo, useState } from 'react';
import { formatNumberVi, niceScale } from './chartFormat';
import { useElementWidth } from './useElementWidth';

/**
 * Biểu đồ đường SVG thuần, co giãn theo khung chứa.
 *
 * Props:
 * - data: mảng object, mỗi phần tử là một điểm trên trục X (đã sắp xếp theo thời gian)
 * - xKey: khóa lấy nhãn trục X
 * - series: [{ key, label, color, axis?: 'left' | 'right', format?: (v) => string, unit?: string, area?: boolean }]
 * - height: chiều cao (px), mặc định 260
 * - xFormat: (value, item) => nhãn trục X
 * - tooltipLabel: (item) => tiêu đề tooltip (mặc định dùng xFormat)
 * - leftFormat / rightFormat: định dạng nhãn trục Y
 * - emptyText: nội dung hiển thị khi chưa có dữ liệu
 */
export const LineChart = ({
  data = [],
  xKey = 'x',
  series = [],
  height = 260,
  xFormat = (v) => String(v ?? ''),
  tooltipLabel,
  leftFormat = (v) => formatNumberVi(v, 1),
  rightFormat = (v) => formatNumberVi(v, 1),
  emptyText = 'No data to chart yet',
  showLegend = true,
  className = '',
}) => {
  const [containerRef, width] = useElementWidth();
  const [hoverIndex, setHoverIndex] = useState(null);
  const gradientBase = `lc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const hasRight = series.some((s) => s.axis === 'right');
  const padding = { top: 18, right: hasRight ? 52 : 18, bottom: 34, left: 52 };
  const innerW = Math.max(10, width - padding.left - padding.right);
  const innerH = Math.max(10, height - padding.top - padding.bottom);

  const isValid = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

  const hasData = data.length > 0 && series.some((s) => data.some((d) => isValid(d[s.key])));

  const scales = useMemo(() => {
    const build = (axis) => {
      const values = [];
      series
        .filter((s) => (s.axis || 'left') === axis)
        .forEach((s) => data.forEach((d) => isValid(d[s.key]) && values.push(Number(d[s.key]))));
      if (values.length === 0) return null;
      const min = Math.min(...values);
      const max = Math.max(...values);
      const pad = (max - min) * 0.12;
      return niceScale(min - pad, max + pad, 5);
    };
    return { left: build('left'), right: build('right') };
  }, [data, series]);

  const xAt = (i) => (data.length <= 1 ? padding.left + innerW / 2 : padding.left + (i / (data.length - 1)) * innerW);
  const yAt = (value, axis = 'left') => {
    const sc = scales[axis] || scales.left || scales.right;
    if (!sc) return padding.top + innerH;
    return padding.top + innerH - ((Number(value) - sc.min) / (sc.max - sc.min || 1)) * innerH;
  };

  // Giảm bớt nhãn trục X khi dữ liệu dày
  const maxLabels = Math.max(2, Math.floor(innerW / 64));
  const labelEvery = Math.max(1, Math.ceil(data.length / maxLabels));

  const buildPath = (s) => {
    let d = '';
    let penDown = false;
    data.forEach((item, i) => {
      const v = item[s.key];
      if (!isValid(v)) {
        penDown = false;
        return;
      }
      d += `${penDown ? 'L' : 'M'}${xAt(i).toFixed(1)},${yAt(v, s.axis || 'left').toFixed(1)} `;
      penDown = true;
    });
    return d.trim();
  };

  const buildArea = (s) => {
    const pts = data
      .map((item, i) => (isValid(item[s.key]) ? [xAt(i), yAt(item[s.key], s.axis || 'left')] : null))
      .filter(Boolean);
    if (pts.length < 2) return '';
    const baseY = padding.top + innerH;
    return `M${pts[0][0]},${baseY} ${pts.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} L${pts[pts.length - 1][0]},${baseY} Z`;
  };

  const gridScale = scales.left || scales.right;
  const gridAxis = scales.left ? 'left' : 'right';
  const hovered = hoverIndex !== null ? data[hoverIndex] : null;
  const colWidth = data.length <= 1 ? innerW : innerW / (data.length - 1);

  const formatSeriesValue = (s, v) => {
    if (!isValid(v)) return '—';
    if (s.format) return s.format(Number(v));
    return `${formatNumberVi(v, 1)}${s.unit ? ` ${s.unit}` : ''}`;
  };

  return (
    <div className={`w-full ${className}`}>
      {showLegend && series.length > 1 && hasData && (
        <div className="flex flex-wrap items-center gap-4 mb-3 text-xs font-semibold text-zinc-600">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
              {hasRight && <span className="text-zinc-500 font-normal">({(s.axis || 'left') === 'left' ? 'left axis' : 'right axis'})</span>}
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
              <defs>
                {series.map((s, si) => (
                  <linearGradient key={s.key} id={`${gradientBase}-${si}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity="0.25" />
                    <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                  </linearGradient>
                ))}
              </defs>

              {/* Lưới ngang + nhãn trục trái */}
              {gridScale &&
                gridScale.ticks.map((t) => {
                  const y = yAt(t, gridAxis);
                  return (
                    <g key={`gl-${t}`}>
                      <line x1={padding.left} x2={padding.left + innerW} y1={y} y2={y} stroke="#e4e4e7" strokeDasharray="4 4" />
                      {scales.left && (
                        <text x={padding.left - 8} y={y} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="#a1a1aa">
                          {leftFormat(t)}
                        </text>
                      )}
                    </g>
                  );
                })}

              {/* Nhãn trục phải (dùng cùng số vạch với lưới bằng cách nội suy) */}
              {scales.right &&
                (scales.left
                  ? scales.left.ticks.map((t, i, arr) => {
                      const ratio = (t - scales.left.min) / (scales.left.max - scales.left.min || 1);
                      const rv = scales.right.min + ratio * (scales.right.max - scales.right.min);
                      return (
                        <text key={`rt-${i}-${arr.length}`} x={padding.left + innerW + 8} y={yAt(t, 'left')} textAnchor="start" dominantBaseline="middle" fontSize="11" fill="#a1a1aa">
                          {rightFormat(rv)}
                        </text>
                      );
                    })
                  : scales.right.ticks.map((t) => (
                      <text key={`rt-${t}`} x={padding.left + innerW + 8} y={yAt(t, 'right')} textAnchor="start" dominantBaseline="middle" fontSize="11" fill="#a1a1aa">
                        {rightFormat(t)}
                      </text>
                    )))}

              {/* Trục X */}
              <line x1={padding.left} x2={padding.left + innerW} y1={padding.top + innerH} y2={padding.top + innerH} stroke="#d4d4d8" />
              {data.map((item, i) => {
                const isLast = i === data.length - 1;
                const show = i % labelEvery === 0 || (isLast && i % labelEvery >= labelEvery / 2);
                if (!show) return null;
                return (
                  <text key={`xl-${i}`} x={xAt(i)} y={padding.top + innerH + 20} textAnchor="middle" fontSize="11" fill="#71717a">
                    {xFormat(item[xKey], item)}
                  </text>
                );
              })}

              {/* Vùng tô + đường */}
              {series.map((s, si) =>
                s.area ? <path key={`a-${s.key}`} d={buildArea(s)} fill={`url(#${gradientBase}-${si})`} /> : null
              )}
              {series.map((s) => (
                <path key={`p-${s.key}`} d={buildPath(s)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '6 5' : undefined} />
              ))}

              {/* Đường dóng khi hover */}
              {hovered && (
                <line x1={xAt(hoverIndex)} x2={xAt(hoverIndex)} y1={padding.top} y2={padding.top + innerH} stroke="#a1a1aa" strokeDasharray="3 3" />
              )}

              {/* Điểm dữ liệu */}
              {series.map((s) =>
                data.map((item, i) =>
                  isValid(item[s.key]) ? (
                    <circle
                      key={`c-${s.key}-${i}`}
                      cx={xAt(i)}
                      cy={yAt(item[s.key], s.axis || 'left')}
                      r={hoverIndex === i ? 5.5 : 3.5}
                      fill="#fff"
                      stroke={s.color}
                      strokeWidth="2.5"
                    />
                  ) : null
                )
              )}

              {/* Vùng bắt sự kiện hover/chạm */}
              {data.map((_, i) => (
                <rect
                  key={`h-${i}`}
                  x={Math.max(padding.left - 10, xAt(i) - colWidth / 2)}
                  y={padding.top}
                  width={data.length <= 1 ? innerW : colWidth}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIndex(i)}
                  onMouseMove={() => hoverIndex !== i && setHoverIndex(i)}
                  onClick={() => setHoverIndex(i)}
                />
              ))}
            </svg>

            {hovered && (
              <div
                className="pointer-events-none absolute z-10 min-w-[140px] rounded-xl bg-zinc-900 text-white text-xs shadow-xl px-3 py-2 space-y-1"
                style={{
                  left: `${(xAt(hoverIndex) / width) * 100}%`,
                  top: 4,
                  transform: `translateX(${xAt(hoverIndex) > width * 0.7 ? '-105%' : xAt(hoverIndex) < width * 0.3 ? '5%' : '-50%'})`,
                }}
              >
                <div className="font-bold text-zinc-200">
                  {tooltipLabel ? tooltipLabel(hovered) : xFormat(hovered[xKey], hovered)}
                </div>
                {series.map((s) => (
                  <div key={s.key} className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-zinc-500">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.label}
                    </span>
                    <span className="font-bold">{formatSeriesValue(s, hovered[s.key])}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default LineChart;
