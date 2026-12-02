import React, { memo, useEffect, useRef } from 'react';

// Fixed scenery behind every page, kept close to invisible:
// - a graphite vignette with a chart-paper grid;
// - faint business sketches in the brand gradient (trend chart, marketing
//   funnel, market-share donut, bar chart, strategy matrix);
// - tiny floating business marks (৳ % ▲ bars…) that drift on their own and
//   shift with scrolling and the mouse, each layer by a different depth.
// Decorative only: hidden from assistive tech and never takes pointer events.

const GRAD = 'market-bg-grad';

// Rising trend with pullbacks, smoothed into a curve.
const SERIES = [300, 286, 292, 262, 250, 258, 226, 204, 212, 176, 150, 158, 124, 108];
const CHART_W = 1440;
const CHART_H = 360;

function smoothPath(values: number[]) {
  const step = CHART_W / (values.length - 1);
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
const AREA = `${LINE} L${CHART_W},${CHART_H} L0,${CHART_H} Z`;

const GradientDefs: React.FC<{ id: string }> = ({ id }) => (
  <defs>
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#34b874" />
      <stop offset="100%" stopColor="#5b9cf8" />
    </linearGradient>
  </defs>
);

// Marketing funnel: four narrowing stages.
const Funnel = () => (
  <svg viewBox="0 0 120 110" focusable="false">
    <GradientDefs id={`${GRAD}-funnel`} />
    {[0, 1, 2, 3].map((i) => {
      const top = i * 26;
      const inset = i * 12;
      const nextInset = (i + 1) * 12;
      return (
        <path
          key={i}
          d={`M${inset},${top} L${120 - inset},${top} L${120 - nextInset},${top + 22} L${nextInset},${top + 22} Z`}
          fill={`url(#${GRAD}-funnel)`}
          fillOpacity={0.35 - i * 0.06}
          stroke={`url(#${GRAD}-funnel)`}
          strokeWidth={0.8}
        />
      );
    })}
  </svg>
);

// Market-share donut.
const Donut = () => {
  const r = 40;
  const c = 2 * Math.PI * r;
  const shares = [0.42, 0.27, 0.18, 0.13];
  let offset = 0;
  return (
    <svg viewBox="0 0 100 100" focusable="false">
      <GradientDefs id={`${GRAD}-donut`} />
      {shares.map((share, i) => {
        const dash = share * c - 2;
        const el = (
          <circle
            key={i}
            cx={50}
            cy={50}
            r={r}
            fill="none"
            stroke={`url(#${GRAD}-donut)`}
            strokeOpacity={0.9 - i * 0.18}
            strokeWidth={9}
            strokeDasharray={`${dash} ${c - dash}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 50 50)"
          />
        );
        offset += share * c;
        return el;
      })}
    </svg>
  );
};

// Bar chart with a rising tendency.
const Bars = () => (
  <svg viewBox="0 0 120 80" focusable="false">
    <GradientDefs id={`${GRAD}-bars`} />
    {[22, 34, 28, 46, 40, 58, 70].map((h, i) => (
      <rect key={i} x={i * 17} y={80 - h} width={11} height={h} rx={1.5} fill={`url(#${GRAD}-bars)`} fillOpacity={0.55} />
    ))}
    <line x1={0} x2={120} y1={79.5} y2={79.5} stroke="#ffffff" strokeOpacity={0.4} strokeWidth={0.6} />
  </svg>
);

// Strategy matrix (growth × share) with a few positioned bubbles.
const Matrix = () => (
  <svg viewBox="0 0 110 110" focusable="false">
    <GradientDefs id={`${GRAD}-matrix`} />
    <rect x={5} y={5} width={100} height={100} fill="none" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.6} />
    <line x1={55} x2={55} y1={5} y2={105} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={0.6} strokeDasharray="2 3" />
    <line x1={5} x2={105} y1={55} y2={55} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={0.6} strokeDasharray="2 3" />
    {[
      [30, 28, 9],
      [78, 34, 6],
      [34, 80, 5],
      [82, 78, 11],
    ].map(([cx, cy, r], i) => (
      <circle key={i} cx={cx} cy={cy} r={r} fill={`url(#${GRAD}-matrix)`} fillOpacity={0.5} />
    ))}
  </svg>
);

// Tiny floating marks; x/y in % of the viewport, depth drives parallax.
type Mark = { x: number; y: number; depth: number; size: number; kind: string; dur: number; delay: number; tone: 'g' | 'b' };
const MARKS: Mark[] = [
  { x: 8, y: 14, depth: 1.4, size: 12, kind: '৳', dur: 14, delay: -2, tone: 'g' },
  { x: 22, y: 38, depth: 0.8, size: 10, kind: '%', dur: 18, delay: -7, tone: 'b' },
  { x: 86, y: 22, depth: 1.8, size: 11, kind: 'up', dur: 16, delay: -4, tone: 'g' },
  { x: 72, y: 48, depth: 1.1, size: 10, kind: 'bars', dur: 20, delay: -11, tone: 'b' },
  { x: 12, y: 66, depth: 1.6, size: 11, kind: '+', dur: 15, delay: -5, tone: 'g' },
  { x: 92, y: 70, depth: 0.9, size: 10, kind: '$', dur: 19, delay: -9, tone: 'b' },
  { x: 46, y: 8, depth: 1.2, size: 9, kind: 'dot', dur: 13, delay: -3, tone: 'g' },
  { x: 58, y: 84, depth: 1.5, size: 10, kind: 'pie', dur: 17, delay: -12, tone: 'g' },
  { x: 34, y: 92, depth: 0.7, size: 9, kind: 'dot', dur: 12, delay: -6, tone: 'b' },
  { x: 64, y: 30, depth: 2, size: 9, kind: 'dot', dur: 16, delay: -1, tone: 'b' },
  { x: 4, y: 44, depth: 1, size: 9, kind: 'dot', dur: 14, delay: -8, tone: 'g' },
  { x: 80, y: 90, depth: 1.3, size: 11, kind: 'up', dur: 18, delay: -10, tone: 'b' },
  { x: 38, y: 58, depth: 0.6, size: 8, kind: 'dot', dur: 15, delay: -4, tone: 'g' },
  { x: 96, y: 40, depth: 1.7, size: 10, kind: '%', dur: 21, delay: -13, tone: 'g' },
];

const MarkGlyph: React.FC<{ kind: string }> = ({ kind }) => {
  if (kind === 'up') {
    return (
      <svg viewBox="0 0 12 12" focusable="false">
        <path d="M1,10 L5,6 L7,8 L11,3" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8,3 L11,3 L11,6" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'bars') {
    return (
      <svg viewBox="0 0 12 12" focusable="false">
        <rect x={1} y={7} width={2.4} height={4} rx={0.6} fill="currentColor" />
        <rect x={4.8} y={4.5} width={2.4} height={6.5} rx={0.6} fill="currentColor" />
        <rect x={8.6} y={2} width={2.4} height={9} rx={0.6} fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'pie') {
    return (
      <svg viewBox="0 0 12 12" focusable="false">
        <circle cx={6} cy={6} r={4.5} fill="none" stroke="currentColor" strokeWidth={1.3} />
        <path d="M6,6 L6,1.5 A4.5,4.5 0 0,1 10.5,6 Z" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'dot') return <span className="market-bg__dot" />;
  return <span className="market-bg__char">{kind}</span>;
};

export const MarketBackdrop: React.FC = memo(() => {
  const rootRef = useRef<HTMLDivElement>(null);

  // Feed scroll position and pointer offset into CSS variables; the layers
  // read them to move by their own depth. One rAF per frame at most.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    let mx = 0;
    let my = 0;
    const apply = () => {
      frame = 0;
      root.style.setProperty('--sy', String(window.scrollY));
      root.style.setProperty('--mx', mx.toFixed(3));
      root.style.setProperty('--my', my.toFixed(3));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      mx = event.clientX / window.innerWidth - 0.5;
      my = event.clientY / window.innerHeight - 0.5;
      schedule();
    };

    apply();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('pointermove', onPointer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={rootRef} className="market-bg" aria-hidden="true">
      <div className="market-bg__grid" />

      {/* Business sketches */}
      <div className="market-bg__viz market-bg__viz--funnel" style={{ '--d': 0.5 } as React.CSSProperties}><Funnel /></div>
      <div className="market-bg__viz market-bg__viz--donut" style={{ '--d': 0.8 } as React.CSSProperties}><Donut /></div>
      <div className="market-bg__viz market-bg__viz--bars" style={{ '--d': 0.6 } as React.CSSProperties}><Bars /></div>
      <div className="market-bg__viz market-bg__viz--matrix" style={{ '--d': 0.7 } as React.CSSProperties}><Matrix /></div>

      <svg className="market-bg__chart" viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={`${GRAD}-line`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#34b874" />
            <stop offset="100%" stopColor="#5b9cf8" />
          </linearGradient>
          <linearGradient id={`${GRAD}-area`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34b874" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#5b9cf8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={AREA} fill={`url(#${GRAD}-area)`} />
        <path
          className="market-bg__line"
          d={LINE}
          pathLength={1}
          fill="none"
          stroke={`url(#${GRAD}-line)`}
          strokeOpacity="0.22"
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Floating marks */}
      {MARKS.map((mark, i) => (
        <span
          key={i}
          className={`market-bg__mark market-bg__mark--${mark.tone}`}
          style={{
            left: `${mark.x}%`,
            top: `${mark.y}%`,
            width: mark.size,
            height: mark.size,
            fontSize: mark.size,
            '--d': mark.depth,
          } as React.CSSProperties}
        >
          <span className="market-bg__float" style={{ animationDuration: `${mark.dur}s`, animationDelay: `${mark.delay}s` }}>
            <MarkGlyph kind={mark.kind} />
          </span>
        </span>
      ))}
    </div>
  );
});
MarketBackdrop.displayName = 'MarketBackdrop';
