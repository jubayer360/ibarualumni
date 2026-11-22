import React, { memo } from 'react';

// Fixed, low-contrast scenery behind every page: chart-paper grid, two soft
// auroras, a decision tree ("strategy map") and a candlestick tape that drifts
// slowly sideways. Everything is decorative, so it is hidden from assistive tech.

const WIDTH = 1200;
const HEIGHT = 400;
const CANDLES = 72;

// Small seeded generator so the chart is the same on every load.
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

interface Candle {
  x: number;
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
}

function buildSeries(): { candles: Candle[]; trend: string } {
  const rand = seeded(20260);
  const step = WIDTH / CANDLES;
  const candles: Candle[] = [];
  // One full business cycle (expansion, then correction) so the tape loops
  // seamlessly: the last close lands where the first open starts.
  const level = (t: number) =>
    HEIGHT * 0.72 - (0.5 - 0.5 * Math.cos(2 * Math.PI * t)) * HEIGHT * 0.42 - Math.sin(6 * Math.PI * t) * 14;

  let prev = level(0);
  for (let i = 0; i < CANDLES; i++) {
    const t = (i + 1) / CANDLES;
    const target = level(t);
    const noise = (rand() - 0.5) * 22;
    const close = i === CANDLES - 1 ? level(0) : target + noise;
    const open = prev;
    const high = Math.min(open, close) - 4 - rand() * 14;
    const low = Math.max(open, close) + 4 + rand() * 14;
    candles.push({ x: i * step + step / 2, open, close, high, low, volume: 10 + rand() * 34 });
    prev = close;
  }

  // Smooth moving average through the closes.
  const points = candles.map((c, i) => {
    const window = candles.slice(Math.max(0, i - 4), i + 1);
    const avg = window.reduce((sum, w) => sum + (w.open + w.close) / 2, 0) / window.length;
    return `${c.x.toFixed(1)},${avg.toFixed(1)}`;
  });
  return { candles, trend: `M${points.join(' L')}` };
}

const { candles, trend } = buildSeries();
const bodyWidth = (WIDTH / CANDLES) * 0.5;

const Tape: React.FC = () => (
  <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" focusable="false">
    {candles.map((c, i) => {
      const up = c.close <= c.open; // y grows downward
      const color = up ? '#1c9a5c' : '#b91c1c';
      const top = Math.min(c.open, c.close);
      const height = Math.max(2, Math.abs(c.close - c.open));
      return (
        <g key={i} opacity={up ? 0.3 : 0.24}>
          <line x1={c.x} x2={c.x} y1={c.high} y2={c.low} stroke={color} strokeWidth={1} />
          <rect x={c.x - bodyWidth / 2} y={top} width={bodyWidth} height={height} rx={1} fill={color} />
          <rect x={c.x - bodyWidth / 2} y={HEIGHT - c.volume} width={bodyWidth} height={c.volume} fill="#ffffff" opacity={0.18} />
        </g>
      );
    })}
    <path d={trend} fill="none" stroke="#3b82f6" strokeOpacity={0.4} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
  </svg>
);

// A small decision tree: one choice fanning out to scenarios, as in a strategy simulation.
const NODES: Array<[number, number]> = [
  [40, 140],
  [150, 70], [150, 210],
  [260, 35], [260, 105], [260, 175], [260, 245],
];
const EDGES: Array<[number, number]> = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];

const StrategyMap: React.FC = () => (
  <svg className="market-bg__nodes" viewBox="0 0 300 280" focusable="false">
    {EDGES.map(([a, b]) => {
      const [x1, y1] = NODES[a];
      const [x2, y2] = NODES[b];
      const mid = (x1 + x2) / 2;
      return (
        <path
          key={`${a}-${b}`}
          d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
          fill="none"
          stroke="#ffffff"
          strokeOpacity={0.09}
          strokeDasharray="3 5"
        />
      );
    })}
    {NODES.map(([x, y], i) => (
      <circle
        key={i}
        cx={x}
        cy={y}
        r={i === 0 ? 5 : 3.5}
        fill={i === 4 ? '#1c9a5c' : i === 5 ? '#3b82f6' : '#ffffff'}
        fillOpacity={i === 4 || i === 5 ? 0.55 : 0.14}
        className={i === 4 || i === 5 ? 'market-bg__pulse' : undefined}
        style={i === 5 ? { animationDelay: '-2.5s' } : undefined}
      />
    ))}
  </svg>
);

export const MarketBackdrop: React.FC = memo(() => (
  <div className="market-bg" aria-hidden="true">
    <div className="market-bg__aurora market-bg__aurora--green" />
    <div className="market-bg__aurora market-bg__aurora--blue" />
    <div className="market-bg__grid" />
    <StrategyMap />
    <div className="market-bg__tape">
      <Tape />
      <Tape />
    </div>
  </div>
));
MarketBackdrop.displayName = 'MarketBackdrop';
