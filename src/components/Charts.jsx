import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from 'recharts';
import { BANDS } from '../../shared/assessment.config.js';

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const bandMarks = BANDS.map((b) => b.min).filter((m) => m > 0);

/** Identity colour of each dimension, used consistently across the radar, bars and legend. */
export const DIM_COLORS = {
  intellectual: 'var(--plum)',
  psychological: 'var(--lilac)',
  social: 'var(--orange)',
};

/** Semicircular gauge for the overall 0–100 score. */
export function ScoreGauge({ value, band }) {
  const cx = 120;
  const cy = 118;
  const r = 96;
  const pt = (v, rad = r) => {
    const a = Math.PI * (1 - v / 100);
    return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)];
  };
  const arc = (from, to) => {
    const [x1, y1] = pt(from);
    const [x2, y2] = pt(to);
    return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
  };
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return setShown(value);
    let raf;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 900);
      setShown(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <figure className="gauge" aria-label={`Overall score ${fmt(value)} out of 100, ${band.label}`}>
      <svg viewBox="0 0 240 134" role="img" aria-hidden="true">
        <defs>
          {/* Colour follows the position on the 0–100 scale: plum → lilac → orange */}
          <linearGradient id="gaugeGrad" gradientUnits="userSpaceOnUse" x1={cx - r} y1="0" x2={cx + r} y2="0">
            <stop offset="0%" style={{ stopColor: 'var(--plum)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--lilac)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--orange)' }} />
          </linearGradient>
        </defs>
        <path d={arc(0, 100)} className="gauge__track" />
        {shown > 0.5 && <path d={arc(0, Math.min(shown, 99.99))} className="gauge__value" stroke="url(#gaugeGrad)" />}
        {(() => {
          const [tx, ty] = pt(Math.min(shown, 100));
          return <circle cx={tx} cy={ty} r="6" className="gauge__tip" />;
        })()}
        {bandMarks.map((m) => {
          const [x1, y1] = pt(m, r - 13);
          const [x2, y2] = pt(m, r + 13);
          return <line key={m} x1={x1} y1={y1} x2={x2} y2={y2} className="gauge__mark" />;
        })}
        <text x={cx - r} y={cy + 15} className="gauge__end" textAnchor="middle">0</text>
        <text x={cx + r} y={cy + 15} className="gauge__end" textAnchor="middle">100</text>
      </svg>
      <figcaption className="gauge__readout">
        <span className="gauge__number">{fmt(shown >= value ? value : Math.round(shown))}</span>
        <span className="gauge__band">{band.label}</span>
      </figcaption>
    </figure>
  );
}

/** Horizontal 0–100 bar with faint reading-band marks. */
export function ScoreBar({ value, label, color }) {
  return (
    <div className="bar" role="img" aria-label={`${label}: ${fmt(value)} out of 100`}>
      <div className="bar__track">
        {bandMarks.map((m) => (
          <span key={m} className="bar__mark" style={{ left: `${m}%` }} />
        ))}
        <div className="bar__fill" style={{ width: `${value}%`, ...(color ? { background: color } : {}) }} />
      </div>
    </div>
  );
}

function AxisTick({ x, y, payload, index, data }) {
  const d = data.find((r) => r.axis === payload.value);
  const [first, ...rest] = payload.value.split(' ');
  // First axis sits at the top (startAngle 90°): stack the label above the vertex;
  // the two lower axes get their label centred below the vertex.
  const isTop = index === 0;
  const top = isTop ? -62 : 22;
  return (
    <g transform={`translate(${x},${y + top})`} className="radar__axis">
      <text textAnchor="middle" className="radar__label">
        <tspan x="0" dy="0">{first}</tspan>
        <tspan x="0" dy="1.25em">{rest.join(' ')}</tspan>
      </text>
      <text textAnchor="middle" y="44" className="radar__value">{fmt(d.score)}</text>
    </g>
  );
}

function RadarTooltip({ active, payload }) {
  const item = payload?.find((x) => x.dataKey === 'score');
  if (!active || !item) return null;
  const p = item.payload;
  return (
    <div className="chart-tip">
      <span className="chart-tip__label">
        <i className="swatch" style={{ background: DIM_COLORS[p.id] }} />
        {p.axis}
      </span>
      <span className="chart-tip__value">{fmt(p.score)} / 100</span>
    </div>
  );
}

/** Three-axis radar of the participant's real dimension scores (0–100). */
export function RadarProfile({ dims }) {
  // ring0…ring3 are the fixed scale bands (25/50/75/100) drawn as tinted backgrounds —
  // not participant data. Only `score` comes from the participant's results.
  const data = dims.map((d) => ({ id: d.id, axis: d.label, score: d.score, ring100: 100, ring75: 75, ring50: 50, ring25: 25 }));
  const ColoredDot = ({ cx, cy, payload, big = false }) =>
    cx == null ? null : (
      <circle cx={cx} cy={cy} r={big ? 9 : 7} fill={DIM_COLORS[payload.id]} stroke="#fff" strokeWidth={2.5} />
    );
  return (
    <figure className="radar">
      <div className="radar__canvas">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} cy="53%" outerRadius="72%" margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="radarFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" style={{ stopColor: 'var(--lilac)', stopOpacity: 0.55 }} />
                <stop offset="100%" style={{ stopColor: 'var(--orange)', stopOpacity: 0.45 }} />
              </linearGradient>
            </defs>
            {['ring100', 'ring75', 'ring50', 'ring25'].map((k) => (
              <Radar
                key={k}
                dataKey={k}
                stroke="none"
                fill="var(--lilac)"
                fillOpacity={0.07}
                dot={false}
                activeDot={false}
                isAnimationActive={false}
                legendType="none"
              />
            ))}
            <PolarGrid gridType="polygon" stroke="#fff" strokeWidth={1.5} />
            <PolarRadiusAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              angle={90}
              axisLine={false}
              tick={{ className: 'radar__tick', dx: 10, textAnchor: 'start' }}
              tickFormatter={(v) => (v === 0 ? '' : v)}
            />
            <PolarAngleAxis dataKey="axis" tick={(props) => <AxisTick {...props} data={data} />} />
            <Tooltip content={<RadarTooltip />} cursor={false} />
            <Radar
              dataKey="score"
              stroke="var(--plum)"
              strokeWidth={2.5}
              fill="url(#radarFill)"
              fillOpacity={1}
              dot={<ColoredDot />}
              activeDot={(p) => <ColoredDot {...p} big />}
              isAnimationActive
              animationDuration={700}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        <table>
          <caption>Global Mindset profile, scores from 0 to 100</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.axis}>
                <th scope="row">{d.axis}</th>
                <td>{fmt(d.score)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}

export { fmt };
