import React, { memo } from 'react';

// Fixed, monochrome "chart paper" behind every page: a fine grid with
// heavier major lines, and one thin grey trend line with a faint area fill
// along the bottom, like the plot area of a financial chart. No colour and
// no looping motion, so it stays out of the way of the content.

const WIDTH = 1440;
const HEIGHT = 360;

// Gently rising series with a couple of pullbacks, smoothed into a curve.
const SERIES = [300, 286, 292, 262, 250, 258, 226, 204, 212, 176, 150, 158, 124, 108];

function smoothPath(values: number[]) {
  const step = WIDTH / (values.length - 1);
  const pts = values.map((y, i) => [i * step, y] as const);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  return d;
}

const LINE = smoothPath(SERIES);
const AREA = `${LINE} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`;

export const MarketBackdrop: React.FC = memo(() => (
  <div className="market-bg" aria-hidden="true">
    <div className="market-bg__grid" />
    <svg className="market-bg__chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient id="market-bg-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.045" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={WIDTH} y1="200" y2="200" stroke="#ffffff" strokeOpacity="0.05" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
      <path d={AREA} fill="url(#market-bg-area)" />
      <path className="market-bg__line" d={LINE} pathLength={1} fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
    </svg>
  </div>
));
MarketBackdrop.displayName = 'MarketBackdrop';
