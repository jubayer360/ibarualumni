import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Plus, Minus, RotateCcw, ArrowRight } from 'lucide-react';
import { geoCentroid, geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { CountryMarkerData } from '../../services/analytics-service';

interface GlobalFootprintWorldMapProps {
  countries: CountryMarkerData[];
  onSelectCountry: (countryName: string) => void;
  onExploreAll?: () => void;
  /** People the map covers (approved profiles) and everyone the directory lists. */
  coverage?: { located: number; directoryTotal: number };
}

type CountryFeature = Feature<Geometry, { name: string }>;

// The map is drawn once in this coordinate space and the view zooms within it.
const MAP_WIDTH = 1000;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;

// Natural Earth outlines (world-atlas, 1:110m), loaded on demand so the page bundle stays small.
let worldPromise: Promise<CountryFeature[]> | null = null;
function loadWorld(): Promise<CountryFeature[]> {
  if (!worldPromise) {
    worldPromise = import('world-atlas/countries-110m.json').then(mod => {
      const topology = (mod.default ?? mod) as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
      const collection = feature(topology, topology.objects.countries) as FeatureCollection<Geometry, { name: string }>;
      return collection.features.filter(f => f.properties?.name !== 'Antarctica');
    });
  }
  return worldPromise;
}

const tierFor = (count: number, max: number) => {
  const ratio = max > 0 ? count / max : 0;
  if (ratio > 0.66) return { dot: 'w-3.5 h-3.5 bg-cyan-400 border-white shadow-[0_0_14px_rgba(34,211,238,0.95)]', glow: true };
  if (ratio > 0.33) return { dot: 'w-3 h-3 bg-sky-500 border-white/80 shadow-[0_0_10px_rgba(14,165,233,0.8)]', glow: false };
  if (ratio > 0.1) return { dot: 'w-2.5 h-2.5 bg-brand-500 border-brand-200/70', glow: false };
  return { dot: 'w-2 h-2 bg-brand-700 border-brand-300/60', glow: false };
};

export const GlobalFootprintWorldMap: React.FC<GlobalFootprintWorldMapProps> = ({
  countries,
  onSelectCountry,
  onExploreAll,
  coverage
}) => {
  const [world, setWorld] = useState<CountryFeature[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [view, setView] = useState({ k: 1, cx: MAP_WIDTH / 2, cy: 0 });
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    let alive = true;
    loadWorld()
      .then(features => alive && setWorld(features))
      .catch(() => alive && setLoadFailed(true));
    return () => { alive = false; };
  }, []);

  // Equal Earth projection fitted to the map width; the height follows from the shape of the land.
  const map = useMemo(() => {
    if (!world) return null;
    const collection: FeatureCollection = { type: 'FeatureCollection', features: world };
    const projection = geoEqualEarth().fitWidth(MAP_WIDTH, collection);
    const path = geoPath(projection);
    const [[, y0], [, y1]] = path.bounds(collection);
    const pad = 6;
    projection.translate([projection.translate()[0], projection.translate()[1] - y0 + pad]);
    const height = Math.ceil(y1 - y0 + pad * 2);
    return {
      projection,
      height,
      shapes: world.map(f => ({ name: f.properties.name, d: path(f) || '', feature: f })),
      graticule: path(geoGraticule10()) || ''
    };
  }, [world]);

  const mapHeight = map?.height ?? 470;

  // Start (and reset) centred on the whole world.
  useEffect(() => {
    if (map) setView({ k: 1, cx: MAP_WIDTH / 2, cy: map.height / 2 });
  }, [map]);

  const clampView = (k: number, cx: number, cy: number) => {
    const halfW = MAP_WIDTH / (2 * k);
    const halfH = mapHeight / (2 * k);
    return {
      k,
      cx: Math.min(MAP_WIDTH - halfW, Math.max(halfW, cx)),
      cy: Math.min(mapHeight - halfH, Math.max(halfH, cy))
    };
  };

  const vw = MAP_WIDTH / view.k;
  const vh = mapHeight / view.k;
  const vx = view.cx - vw / 2;
  const vy = view.cy - vh / 2;

  const highlighted = useMemo(() => new Set(countries.map(c => (c.mapName || c.name).toLowerCase())), [countries]);
  const maxCount = Math.max(1, ...countries.map(c => c.alumniCount));

  // Project each country to the map; fall back to the outline's centre when no city is known.
  const markers = useMemo(() => {
    if (!map) return [];
    return countries.flatMap(c => {
      let lonLat = c.coordinates;
      if (!lonLat) {
        const shape = map.shapes.find(s => s.name.toLowerCase() === (c.mapName || c.name).toLowerCase());
        if (shape) lonLat = geoCentroid(shape.feature) as [number, number];
      }
      const point = lonLat ? map.projection(lonLat) : null;
      return point ? [{ country: c, x: point[0], y: point[1] }] : [];
    });
  }, [map, countries]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (view.k <= 1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = stageRef.current;
    if (!d || d.id !== e.pointerId || !el) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) {
      d.moved = true;
      el.setPointerCapture(e.pointerId);
    }
    const unitsPerPx = vw / el.clientWidth;
    setView(clampView(view.k, d.cx - dx * unitsPerPx, d.cy - dy * unitsPerPx));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
      suppressClick.current = true;
      window.setTimeout(() => { suppressClick.current = false; }, 0);
    }
    drag.current = null;
  };

  const select = (name: string) => {
    if (suppressClick.current) return;
    onSelectCountry(name);
  };

  // The callout follows the hovered country, otherwise the one with the most alumni.
  const visibleMarkers = markers.map(m => ({
    ...m,
    left: ((m.x - vx) / vw) * 100,
    top: ((m.y - vy) / vh) * 100
  })).filter(m => m.left >= -2 && m.left <= 102 && m.top >= -2 && m.top <= 102);
  const active = visibleMarkers.find(m => m.country.code === hoveredCode) || visibleMarkers[0];

  const zoomTo = (k: number, cx = view.cx, cy = view.cy) => setView(clampView(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k)), cx, cy));
  // From the full world view, zoom in on the country in the callout so it stays in sight.
  const handleZoomIn = () => (view.k === 1 && active ? zoomTo(view.k * 1.6, active.x, active.y) : zoomTo(view.k * 1.6));
  const handleZoomOut = () => zoomTo(view.k / 1.6);
  const handleResetZoom = () => setView({ k: 1, cx: MAP_WIDTH / 2, cy: mapHeight / 2 });

  const notLocated = coverage ? Math.max(0, coverage.directoryTotal - coverage.located) : 0;

  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-4 sm:p-6 mb-7 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] relative overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4 relative z-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--teal">
            <MapPin className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Global IBA footprint
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Countries where IBA alumni are currently based.
            </p>
          </div>
        </div>

        {onExploreAll && (
          <button
            onClick={onExploreAll}
            className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-brand-600 hover:border-transparent flex items-center justify-center transition-all cursor-pointer shadow-xs flex-shrink-0"
            title="Explore global directory"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Map stage: same shape as the map, so nothing is cropped at any width */}
      <div
        ref={stageRef}
        className={`relative w-full rounded-xl overflow-hidden bg-[#0A0B0D] border border-slate-800/80 shadow-inner select-none ${
          view.k > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
        style={{ aspectRatio: `${MAP_WIDTH} / ${mapHeight}`, touchAction: view.k > 1 ? 'none' : 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {map ? (
          <svg
            viewBox={`${vx} ${vy} ${vw} ${vh}`}
            className="absolute inset-0 w-full h-full"
            preserveAspectRatio="none"
            role="img"
            aria-label="World map of countries where IBA alumni are based"
          >
            <path d={map.graticule} fill="none" stroke="#1E2228" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
            <g>
              {map.shapes.map(s => {
                const hasAlumni = highlighted.has(s.name.toLowerCase());
                return (
                  <path
                    key={s.name}
                    d={s.d}
                    fill={hasAlumni ? 'rgba(34, 211, 238, 0.16)' : '#1A1D22'}
                    stroke={hasAlumni ? 'rgba(34, 211, 238, 0.55)' : '#2C313A'}
                    strokeWidth={hasAlumni ? 0.9 : 0.5}
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                  />
                );
              })}
            </g>
          </svg>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
            {loadFailed ? 'The map could not load. Refresh to try again.' : 'Loading map…'}
          </div>
        )}

        {/* Country nodes */}
        {visibleMarkers.map(m => {
          const tier = tierFor(m.country.alumniCount, maxCount);
          const isActive = active?.country.code === m.country.code;
          return (
            <button
              key={m.country.code}
              type="button"
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 p-2 cursor-pointer"
              style={{ left: `${m.left}%`, top: `${m.top}%` }}
              onPointerEnter={e => e.pointerType === 'mouse' && setHoveredCode(m.country.code)}
              onPointerLeave={e => e.pointerType === 'mouse' && setHoveredCode(null)}
              onFocus={() => setHoveredCode(m.country.code)}
              onBlur={() => setHoveredCode(null)}
              onClick={() => select(m.country.name)}
              aria-label={`${m.country.name}: ${m.country.alumniCount} alumni. Open the directory.`}
            >
              <span className="relative flex items-center justify-center">
                {tier.glow && (
                  <>
                    <span className="absolute w-10 h-10 rounded-full bg-cyan-400/15 animate-ping pointer-events-none" />
                    <span className="absolute w-6 h-6 rounded-full bg-cyan-400/30 pointer-events-none" />
                  </>
                )}
                <span className={`block rounded-full border transition-transform ${tier.dot} ${isActive ? 'scale-125' : ''}`} />
              </span>
            </button>
          );
        })}

        {/* Callout card for the active country */}
        {active && (
          <button
            type="button"
            onClick={() => select(active.country.name)}
            className="absolute z-20 text-left bg-[#0F0F11]/92 border border-cyan-400/60 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-[0_0_20px_rgba(34,211,238,0.22)] backdrop-blur-md cursor-pointer hover:border-cyan-300 transition-colors"
            style={{
              left: `${active.left}%`,
              top: `${active.top}%`,
              transform: `translate(${active.left > 55 ? 'calc(-100% - 14px)' : '14px'}, ${active.top > 55 ? 'calc(-100% - 6px)' : '6px'})`
            }}
          >
            <span className="block text-[11px] font-bold text-white tracking-tight whitespace-nowrap">{active.country.name}</span>
            <span className="block text-[12px] font-black text-cyan-400 font-mono leading-tight mt-0.5 whitespace-nowrap">
              {active.country.alumniCount.toLocaleString()} alumni
            </span>
            <span className="block text-[9.5px] text-slate-400 font-mono leading-tight mt-0.5 whitespace-nowrap">
              {active.country.percentage}% of mapped alumni
            </span>
          </button>
        )}
      </div>

      {/* Controls and legend sit under the map so they never cover it on a phone */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mt-3">
        <div className="flex items-center bg-[#0F0F11]/90 border border-slate-800 rounded-xl p-1 gap-1 shadow-lg">
          <button
            onClick={handleZoomIn}
            disabled={view.k >= MAX_ZOOM}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
            title="Zoom in"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleZoomOut}
            disabled={view.k <= MIN_ZOOM}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
            title="Zoom out"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleResetZoom}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Reset world view"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-[#0F0F11]/90 border border-slate-800 rounded-xl px-3 py-1.5 text-[11px] text-slate-400 flex items-center gap-2 shadow-lg">
          <span>Fewer alumni</span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-brand-700" />
            <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />
            <span className="w-3 h-3 rounded-full bg-sky-500" />
            <span className="w-3.5 h-3.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
          </span>
          <span>More alumni</span>
        </div>
      </div>

      <div className="pt-3 mt-3 border-t border-slate-800/80 text-center space-y-1">
        <p className="text-[11px] text-slate-400">
          Tap a country node or its card to open that country's alumni directory.
          {view.k > 1 ? ' Drag to move around the map.' : ''}
        </p>
        {coverage && coverage.located > 0 && (
          <p className="text-[11px] text-slate-500">
            Based on {coverage.located.toLocaleString()} alumni with a profile
            {notLocated > 0 ? `. ${notLocated.toLocaleString()} more in the directory have no location yet.` : '.'}
          </p>
        )}
      </div>
    </div>
  );
};
