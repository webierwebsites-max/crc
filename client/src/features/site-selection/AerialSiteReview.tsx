import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Search,
  MapPin,
  Globe,
  ExternalLink,
  AlertTriangle,
  Crosshair,
  GitCommit,
  Route,
  Undo2,
  RotateCcw,
  Radar,
  ArrowRight,
  Lock,
  Unlock,
  Layers,
} from 'lucide-react';
import { QUICK_CORRIDORS, type QuickCorridor } from './siteSelectionData';
import { useCms } from '../../context/CmsContext';
import {
  type Pt,
  type DetectedRailLine,
  TILE_SIZE,
  projectMercator,
  unprojectMercator,
  ringFt,
  pathFt,
  pointToPathFt,
  geocodeLocation,
  detectNearbyRailroads,
  findNearestDetectedTrack,
  nf,
} from './trackMath';

export interface AerialSiteHandoff {
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceFt: number | null;
  detectedBearingDeg: number | null;
  detectedRailName: string | null;
  routeFt: number | null;
}

interface AerialSiteReviewProps {
  onSendToPlanner: (site: AerialSiteHandoff) => void;
  externalFocusSite?: { name: string; address: string; lat: number; lng: number } | null;
}

const TILE_SOURCES = {
  sat: {
    url: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',
    fallbackUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    max: 19,
    label: 'USGS / ESRI IMAGERY',
  },
  topo: {
    url: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}',
    fallbackUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    max: 16,
    label: 'USGS TOPOGRAPHIC',
  },
};

export const AerialSiteReview: React.FC<AerialSiteReviewProps> = ({ onSendToPlanner, externalFocusSite }) => {
  const { cms } = useCms();
  const quickCorridors = cms.siteSelection?.quickCorridors && cms.siteSelection.quickCorridors.length > 0
    ? cms.siteSelection.quickCorridors
    : QUICK_CORRIDORS;
  const defaultCorridor = quickCorridors[0];

  const [query, setQuery] = useState<string>(defaultCorridor.address);
  const [matchedAddr, setMatchedAddr] = useState<string>(defaultCorridor.address);
  const [statusText, setStatusText] = useState<string>(`LOADED: ${defaultCorridor.label.toUpperCase()}`);
  const [statusTone, setStatusTone] = useState<'idle' | 'ok' | 'err'>('ok');
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const [center, setCenter] = useState<Pt>([defaultCorridor.lng, defaultCorridor.lat]);
  const [zoom, setZoom] = useState<number>(16);
  const [viewMode, setViewMode] = useState<'interactive' | 'google'>('interactive');
  const [baseLayer, setBaseLayer] = useState<'sat' | 'topo'>('sat');
  const [showBuffers, setShowBuffers] = useState<boolean>(true);
  const [showDetectedRail, setShowDetectedRail] = useState<boolean>(true);
  const [useFallbackTiles, setUseFallbackTiles] = useState<boolean>(false);

  const [activeTool, setActiveTool] = useState<'site' | 'rail' | 'route' | null>('site');
  const [touchDrawLocked, setTouchDrawLocked] = useState<boolean>(false);
  const [sitePin, setSitePin] = useState<Pt | null>([defaultCorridor.lng, defaultCorridor.lat]);
  const [tracedRail, setTracedRail] = useState<Pt[]>([]);
  const [drawnRoute, setDrawnRoute] = useState<Pt[]>([]);

  const [detectedLines, setDetectedLines] = useState<DetectedRailLine[]>([]);
  const [detectingRail, setDetectingRail] = useState<boolean>(false);
  const [railDetectionNote, setRailDetectionNote] = useState<string>('');

  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 800, h: 490 });
  const dragStateRef = useRef<{ startPt: Pt; moved: number; isDown: boolean }>({
    startPt: [0, 0],
    moved: 0,
    isDown: false,
  });

  useEffect(() => {
    const updateBox = () => {
      if (mapHostRef.current) {
        setBoxSize({
          w: mapHostRef.current.clientWidth || 800,
          h: mapHostRef.current.clientHeight || 490,
        });
      }
    };
    updateBox();
    window.addEventListener('resize', updateBox);
    return () => window.removeEventListener('resize', updateBox);
  }, [viewMode]);

  const runRailAutoDetect = useCallback(async (lng: number, lat: number) => {
    setDetectingRail(true);
    setRailDetectionNote('Scanning nearby railroad corridors...');
    const lines = await detectNearbyRailroads(lng, lat, 1600);
    setDetectedLines(lines);
    setDetectingRail(false);
    if (lines.length > 0) {
      const nearest = findNearestDetectedTrack([lng, lat], lines);
      if (nearest) {
        setRailDetectionNote(
          `Detected ${lines.length} rail segment${lines.length > 1 ? 's' : ''} (${nearest.line.operator || nearest.line.name}) — ~${nf(
            nearest.distanceFt
          )} ft from pin, ${nearest.bearingDeg}° bearing`
        );
      } else {
        setRailDetectionNote(`Detected ${lines.length} rail segment${lines.length > 1 ? 's' : ''} within 1 mile.`);
      }
    } else {
      setRailDetectionNote('No mapped track geometry returned within 1 mile. Use "Trace Track" or adjust mainline bearing manually.');
    }
  }, []);

  useEffect(() => {
    runRailAutoDetect(defaultCorridor.lng, defaultCorridor.lat);
  }, [defaultCorridor.lat, defaultCorridor.lng, runRailAutoDetect]);

  useEffect(() => {
    if (!externalFocusSite) return;
    setQuery(externalFocusSite.address);
    setMatchedAddr(`${externalFocusSite.name} — ${externalFocusSite.address}`);
    setCenter([externalFocusSite.lng, externalFocusSite.lat]);
    setSitePin([externalFocusSite.lng, externalFocusSite.lat]);
    setZoom(16);
    setTracedRail([]);
    setDrawnRoute([]);
    setStatusText(`FOCUSED ON ${externalFocusSite.name.toUpperCase()}`);
    setStatusTone('ok');
    runRailAutoDetect(externalFocusSite.lng, externalFocusSite.lat);
  }, [externalFocusSite, runRailAutoDetect]);

  const effectiveZoom = Math.min(zoom, TILE_SOURCES[baseLayer].max);
  const toScreen = useCallback(
    (lonlat: Pt): Pt => {
      const c = projectMercator(center[0], center[1], effectiveZoom);
      const p = projectMercator(lonlat[0], lonlat[1], effectiveZoom);
      return [p[0] - c[0] + boxSize.w / 2, p[1] - c[1] + boxSize.h / 2];
    },
    [center, effectiveZoom, boxSize]
  );

  const toLngLat = useCallback(
    (px: number, py: number): Pt => {
      const c = projectMercator(center[0], center[1], effectiveZoom);
      return unprojectMercator(c[0] + px - boxSize.w / 2, c[1] + py - boxSize.h / 2, effectiveZoom);
    },
    [center, effectiveZoom, boxSize]
  );

  const tiles = React.useMemo(() => {
    const src = TILE_SOURCES[baseLayer];
    const z = effectiveZoom;
    const c = projectMercator(center[0], center[1], z);
    const left = c[0] - boxSize.w / 2;
    const top = c[1] - boxSize.h / 2;
    const x0 = Math.floor(left / TILE_SIZE);
    const x1 = Math.floor((left + boxSize.w) / TILE_SIZE);
    const y0 = Math.floor(top / TILE_SIZE);
    const y1 = Math.floor((top + boxSize.h) / TILE_SIZE);
    const nmax = Math.pow(2, z);
    const list: { key: string; left: number; top: number; url: string }[] = [];
    const template = useFallbackTiles ? src.fallbackUrl : src.url;

    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        if (y < 0 || y >= nmax) continue;
        const tx = ((x % nmax) + nmax) % nmax;
        list.push({
          key: `${baseLayer}-${useFallbackTiles ? 'fb' : 'usgs'}-${z}-${tx}-${y}`,
          left: x * TILE_SIZE - left,
          top: y * TILE_SIZE - top,
          url: template.replace('{z}', String(z)).replace('{y}', String(y)).replace('{x}', String(tx)),
        });
      }
    }
    return list;
  }, [baseLayer, effectiveZoom, center, boxSize, useFallbackTiles]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setStatusText('ENTER AN ADDRESS, CITY/STATE, OR GPS COORDINATES');
      setStatusTone('err');
      return;
    }
    setIsSearching(true);
    setStatusText('GEOCODING PROPERTY LOCATION...');
    setStatusTone('idle');

    const result = await geocodeLocation(query);
    setIsSearching(false);

    if (!result) {
      setStatusText('NO EXACT MATCH — TRY A STREET ADDRESS, CITY + STATE, OR LAT/LNG');
      setStatusTone('err');
      return;
    }

    setCenter([result.lng, result.lat]);
    setSitePin([result.lng, result.lat]);
    setZoom(17);
    setTracedRail([]);
    setDrawnRoute([]);
    setMatchedAddr(result.matchedAddress);
    setStatusText(`MATCHED (${result.source.toUpperCase()}): ${result.matchedAddress.toUpperCase()}`);
    setStatusTone('ok');
    runRailAutoDetect(result.lng, result.lat);
  };

  const handleSelectCorridor = (cor: QuickCorridor) => {
    setQuery(cor.address);
    setMatchedAddr(cor.address);
    setCenter([cor.lng, cor.lat]);
    setSitePin([cor.lng, cor.lat]);
    setZoom(16);
    setTracedRail([]);
    setDrawnRoute([]);
    setStatusText(`CORRIDOR SELECTED: ${cor.label.toUpperCase()}`);
    setStatusTone('ok');
    runRailAutoDetect(cor.lng, cor.lat);
  };

  const getRelPt = (clientX: number, clientY: number): Pt => {
    const rect = mapHostRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [clientX - rect.left, clientY - rect.top];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      startPt: getRelPt(e.clientX, e.clientY),
      moved: 0,
      isDown: true,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.isDown) return;
    if (e.pointerType === 'touch' && !touchDrawLocked) return;
    const p = getRelPt(e.clientX, e.clientY);
    const dx = p[0] - dragStateRef.current.startPt[0];
    const dy = p[1] - dragStateRef.current.startPt[1];
    dragStateRef.current.moved += Math.abs(dx) + Math.abs(dy);
    const c = projectMercator(center[0], center[1], effectiveZoom);
    const nextCenter = unprojectMercator(c[0] - dx, c[1] - dy, effectiveZoom);
    setCenter(nextCenter);
    dragStateRef.current.startPt = p;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.isDown) return;
    const wasDrag = dragStateRef.current.moved > 6;
    dragStateRef.current.isDown = false;
    if (wasDrag || !activeTool) return;

    const p = getRelPt(e.clientX, e.clientY);
    const ll = toLngLat(p[0], p[1]);
    if (activeTool === 'site') setSitePin(ll);
    else if (activeTool === 'rail') setTracedRail((prev) => [...prev, ll]);
    else if (activeTool === 'route') setDrawnRoute((prev) => [...prev, ll]);
  };

  const handleUndo = () => {
    if (activeTool === 'route' && drawnRoute.length > 0) setDrawnRoute((prev) => prev.slice(0, -1));
    else if (activeTool === 'rail' && tracedRail.length > 0) setTracedRail((prev) => prev.slice(0, -1));
    else if (drawnRoute.length > 0) setDrawnRoute((prev) => prev.slice(0, -1));
    else if (tracedRail.length > 0) setTracedRail((prev) => prev.slice(0, -1));
    else setSitePin(null);
  };

  const activePoint = sitePin || center;
  const detectedNearest = detectedLines.length > 0 ? findNearestDetectedTrack(activePoint, detectedLines) : null;
  const tracedDistFt = sitePin && tracedRail.length > 1 ? pointToPathFt(sitePin, tracedRail) : null;
  const tracedRailLengthFt = tracedRail.length > 1 ? pathFt(tracedRail) : null;
  const drawnRouteFt = drawnRoute.length > 1 ? pathFt(drawnRoute) : null;
  const effectiveDistFt = tracedDistFt ?? detectedNearest?.distanceFt ?? null;

  const handleTransfer = () => {
    onSendToPlanner({
      name: matchedAddr.split(',')[0] || 'Selected Industrial Site',
      address: matchedAddr,
      lat: activePoint[1],
      lng: activePoint[0],
      distanceFt: effectiveDistFt != null ? Math.round(effectiveDistFt) : null,
      detectedBearingDeg: detectedNearest ? detectedNearest.bearingDeg : null,
      detectedRailName: detectedNearest ? detectedNearest.line.operator || detectedNearest.line.name : null,
      routeFt: drawnRouteFt != null ? Math.round(drawnRouteFt) : null,
    });
  };

  return (
    <div id="aerial-site-review">
      {/* Search & Quick Corridor Card */}
      <div className="ss-card" style={{ padding: '1.35rem', marginBottom: '1.25rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <span className="eyebrow" style={{ marginBottom: '0.35rem' }}>
              {cms.siteSelection?.stepsCopy?.step1Eyebrow || 'Step 1 • Aerial Facility & Track Identification'}
            </span>
            <h2 style={{ fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)', margin: 0 }}>
              {cms.siteSelection?.stepsCopy?.step1Title || 'Identify Your Facility & Measure Track Proximity'}
            </h2>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setViewMode('interactive')}
              className={`ss-pl-tool-btn ${viewMode === 'interactive' ? 'active' : ''}`}
            >
              <Layers size={15} />
              Interactive Trace &amp; Auto-Detect
            </button>
            <button
              type="button"
              onClick={() => setViewMode('google')}
              className={`ss-pl-tool-btn ${viewMode === 'google' ? 'active' : ''}`}
            >
              <Globe size={15} />
              Google Maps Satellite
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} className="ss-search-bar" style={{ marginBottom: '0.85rem' }}>
          <div className="ss-search-input-wrap">
            <Search size={18} className="ss-search-icon" />
            <input
              type="text"
              className="ss-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter street address, city/state, industrial park, or GPS (e.g. 35.8801, -78.7880)"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={isSearching} style={{ whiteSpace: 'nowrap' }}>
            <MapPin size={16} />
            {isSearching ? 'Locating...' : 'Run Site Review'}
          </button>
        </form>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
              Quick Corridors:
            </span>
            {quickCorridors.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => handleSelectCorridor(c)}
                style={{
                  padding: '0.34rem 0.7rem',
                  borderRadius: '5px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  border: matchedAddr === c.address ? '1.5px solid var(--color-red)' : '1px solid #CBD5E1',
                  backgroundColor: matchedAddr === c.address ? 'var(--color-red-light)' : '#F8FAFC',
                  color: matchedAddr === c.address ? 'var(--color-red)' : '#334155',
                  cursor: 'pointer',
                }}
              >
                {c.label}
              </button>
            ))}
          </div>

          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.72rem',
              color: statusTone === 'err' ? 'var(--color-red)' : statusTone === 'ok' ? 'var(--color-emerald)' : '#64748B',
              fontWeight: 600,
            }}
          >
            {statusText}
          </span>
        </div>
      </div>

      {/* Main Split Map + Review Panel */}
      <div className="ss-aerial-grid">
        {/* LEFT: Clean Toolbar + Map Viewport */}
        <div className="ss-aerial-map-wrapper">
          {viewMode === 'interactive' && (
            <div className="ss-aerial-toolbar">
              <div className="ss-aerial-tool-group">
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'site' ? 'active' : ''}`}
                  onClick={() => setActiveTool(activeTool === 'site' ? null : 'site')}
                >
                  <Crosshair size={13} />
                  Mark Facility
                </button>
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'rail' ? 'active' : ''}`}
                  onClick={() => setActiveTool(activeTool === 'rail' ? null : 'rail')}
                >
                  <GitCommit size={13} />
                  Trace Track
                </button>
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'route' ? 'active' : ''}`}
                  onClick={() => setActiveTool(activeTool === 'route' ? null : 'route')}
                >
                  <Route size={13} />
                  Draw Spur
                </button>
              </div>

              <div className="ss-aerial-tool-group">
                <button type="button" className="ss-map-tool-btn" onClick={handleUndo}>
                  <Undo2 size={13} />
                  Undo
                </button>
                <button
                  type="button"
                  className="ss-map-tool-btn"
                  onClick={() => {
                    setTracedRail([]);
                    setDrawnRoute([]);
                  }}
                >
                  <RotateCcw size={13} />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setTouchDrawLocked(!touchDrawLocked)}
                  className={`ss-map-tool-btn ${touchDrawLocked ? 'active' : ''}`}
                  title="Toggle mobile pan/draw lock"
                >
                  {touchDrawLocked ? <Lock size={12} /> : <Unlock size={12} />}
                  {touchDrawLocked ? 'Pan Lock: ON' : 'Touch Pan'}
                </button>
              </div>
            </div>
          )}

          <div className="ss-aerial-map-col">
            {viewMode === 'interactive' ? (
              <>
                <div
                  ref={mapHostRef}
                  className={`ss-aerial-tiles ${activeTool ? 'drawing' : ''}`}
                  style={{ touchAction: touchDrawLocked ? 'none' : 'pan-y' }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                >
                  {tiles.map((t) => (
                    <img
                      key={t.key}
                      src={t.url}
                      alt=""
                      draggable={false}
                      style={{ left: `${t.left}px`, top: `${t.top}px` }}
                      onError={(e) => {
                        if (!useFallbackTiles) setUseFallbackTiles(true);
                        else (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                      }}
                    />
                  ))}

                  {/* SVG Overlays */}
                  <svg className="ss-aerial-svg-overlay" viewBox={`0 0 ${boxSize.w} ${boxSize.h}`} width={boxSize.w} height={boxSize.h}>
                    {sitePin &&
                      showBuffers &&
                      (
                        [
                          [500, '#64748B'],
                          [300, '#AA2E1F'],
                          [100, '#D97706'],
                          [50, '#059669'],
                        ] as [number, string][]
                      ).map(([ft, col]) => {
                        const ring = ringFt(sitePin, ft);
                        const d = 'M' + ring.map((q) => toScreen(q).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z';
                        const lp = toScreen(ring[18]);
                        return (
                          <g key={ft}>
                            <path
                              d={d}
                              fill={col}
                              fillOpacity={0.08}
                              stroke={col}
                              strokeWidth={1.6}
                              strokeDasharray="5 4"
                              strokeOpacity={0.9}
                            />
                            <text x={lp[0] + 4} y={lp[1] - 4} fill="#FFFFFF" stroke="#0A0A09" strokeWidth="2.5" paintOrder="stroke" fontFamily="IBM Plex Mono, monospace" fontSize="10" fontWeight="700">
                              {ft} FT
                            </text>
                          </g>
                        );
                      })}

                    {showDetectedRail &&
                      detectedLines.map((line) => {
                        const d = 'M' + line.coords.map((q) => toScreen(q).map((v) => v.toFixed(1)).join(',')).join('L');
                        return (
                          <g key={line.id}>
                            <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={5} strokeOpacity={0.85} />
                            <path d={d} fill="none" stroke="#D97706" strokeWidth={2.8} strokeDasharray="6 3" />
                          </g>
                        );
                      })}

                    {tracedRail.length > 1 && (
                      <>
                        <path
                          d={'M' + tracedRail.map((q) => toScreen(q).map((v) => v.toFixed(1)).join(',')).join('L')}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth={5.5}
                          strokeOpacity={0.85}
                        />
                        <path
                          d={'M' + tracedRail.map((q) => toScreen(q).map((v) => v.toFixed(1)).join(',')).join('L')}
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth={3}
                        />
                      </>
                    )}
                    {tracedRail.map((q, idx) => {
                      const p = toScreen(q);
                      return <circle key={`r-${idx}`} cx={p[0]} cy={p[1]} r={4.5} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={1.8} />;
                    })}

                    {drawnRoute.length > 1 && (
                      <>
                        <path
                          d={'M' + drawnRoute.map((q) => toScreen(q).map((v) => v.toFixed(1)).join(',')).join('L')}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth={6}
                          strokeOpacity={0.85}
                        />
                        <path
                          d={'M' + drawnRoute.map((q) => toScreen(q).map((v) => v.toFixed(1)).join(',')).join('L')}
                          fill="none"
                          stroke="#AA2E1F"
                          strokeWidth={3.5}
                          strokeDasharray="9 5"
                        />
                      </>
                    )}
                    {drawnRoute.map((q, idx) => {
                      const p = toScreen(q);
                      return <circle key={`rt-${idx}`} cx={p[0]} cy={p[1]} r={4.5} fill="#AA2E1F" stroke="#FFFFFF" strokeWidth={1.8} />;
                    })}

                    {sitePin &&
                      (() => {
                        const p = toScreen(sitePin);
                        return (
                          <g>
                            <circle cx={p[0]} cy={p[1]} r={11} fill="none" stroke="#FFFFFF" strokeWidth={4.5} />
                            <circle cx={p[0]} cy={p[1]} r={11} fill="none" stroke="#AA2E1F" strokeWidth={2.5} />
                            <circle cx={p[0]} cy={p[1]} r={4} fill="#AA2E1F" />
                          </g>
                        );
                      })()}
                  </svg>
                </div>

                {/* Bright Frosted Layer Selector */}
                <div className="ss-map-overlay-card">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', cursor: 'pointer', fontWeight: 600 }}>
                    <input type="radio" name="mapLayer" checked={baseLayer === 'sat'} onChange={() => setBaseLayer('sat')} style={{ accentColor: 'var(--color-red)' }} />
                    SATELLITE
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', cursor: 'pointer', fontWeight: 600 }}>
                    <input type="radio" name="mapLayer" checked={baseLayer === 'topo'} onChange={() => setBaseLayer('topo')} style={{ accentColor: 'var(--color-red)' }} />
                    TOPOGRAPHIC
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', cursor: 'pointer', fontWeight: 600 }}>
                    <input type="checkbox" checked={showDetectedRail} onChange={(e) => setShowDetectedRail(e.target.checked)} style={{ accentColor: '#D97706' }} />
                    AUTO RAIL
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', cursor: 'pointer', fontWeight: 600 }}>
                    <input type="checkbox" checked={showBuffers} onChange={(e) => setShowBuffers(e.target.checked)} style={{ accentColor: 'var(--color-red)' }} />
                    BUFFERS
                  </label>
                </div>

                {/* Zoom Buttons */}
                <div className="ss-map-zoom-col">
                  <button type="button" className="ss-map-zoom-btn" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(19, z + 1))}>
                    +
                  </button>
                  <button type="button" className="ss-map-zoom-btn" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(4, z - 1))}>
                    −
                  </button>
                </div>

                {/* Bright Attribution Pill */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '10px',
                    left: '12px',
                    zIndex: 5,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    color: '#0A0A09',
                    backgroundColor: 'rgba(255, 255, 255, 0.92)',
                    border: '1px solid #CBD5E1',
                    padding: '3px 8px',
                    borderRadius: '4px',
                  }}
                >
                  {TILE_SOURCES[baseLayer].label} &bull; OSM RAIL
                </div>
              </>
            ) : (
              <div style={{ width: '100%', height: '100%', minHeight: '490px', position: 'relative', backgroundColor: '#F1F5F9' }}>
                <iframe
                  title="Google Maps Satellite Explorer"
                  src={`https://maps.google.com/maps?q=${activePoint[1]},${activePoint[0]}&t=k&z=${Math.max(15, zoom)}&ie=UTF8&iwloc=&output=embed`}
                  width="100%"
                  height="100%"
                  style={{ border: 0, minHeight: '490px', display: 'block' }}
                  loading="lazy"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Review Panel */}
        <div className="ss-aerial-panel">
          <div>
            <div style={{ marginBottom: '0.35rem' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0A0A09' }}>Preliminary Desktop Review</h3>
            </div>
            <p style={{ fontSize: '0.82rem', color: '#64748B', marginBottom: '1rem' }}>
              Tap &ldquo;Mark Facility&rdquo; on the aerial map to drop your site pin, then trace or auto-detect nearby rail lines.
            </p>

            <div
              style={{
                padding: '0.7rem 0.85rem',
                borderRadius: '6px',
                backgroundColor: detectedNearest ? 'var(--color-emerald-subtle)' : '#F8FAFC',
                border: `1px solid ${detectedNearest ? 'var(--color-emerald-border)' : '#E2E8F0'}`,
                marginBottom: '1rem',
                display: 'flex',
                gap: '0.55rem',
                alignItems: 'flex-start',
              }}
            >
              <Radar size={16} style={{ color: detectedNearest ? 'var(--color-emerald)' : '#64748B', flexShrink: 0, marginTop: '2px' }} />
              <span style={{ fontSize: '0.78rem', color: '#334155', lineHeight: 1.45 }}>
                {detectingRail ? 'Scanning OpenStreetMap rail geometry...' : railDetectionNote}
              </span>
            </div>

            <div>
              <div className="ss-metric-row">
                <span className="ss-metric-label">Property Location</span>
                <span className="ss-metric-val" style={{ maxWidth: '185px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {matchedAddr.split(',')[0]}
                </span>
              </div>
              <div className="ss-metric-row">
                <span className="ss-metric-label">GPS Coordinates</span>
                <span className="ss-metric-val">
                  {activePoint[1].toFixed(4)}, {activePoint[0].toFixed(4)}
                </span>
              </div>
              <div className="ss-metric-row">
                <span className="ss-metric-label">Detected Carrier / Track</span>
                <span className="ss-metric-val">
                  {detectedNearest ? detectedNearest.line.operator || detectedNearest.line.name : 'Not auto-mapped'}
                </span>
              </div>
              <div className="ss-metric-row">
                <span className="ss-metric-label">Distance to Track</span>
                <span className="ss-metric-val" style={{ color: effectiveDistFt != null ? 'var(--color-red)' : undefined }}>
                  {effectiveDistFt != null ? `~${nf(effectiveDistFt)} ft` : 'Mark or trace track'}
                </span>
              </div>
              <div className="ss-metric-row">
                <span className="ss-metric-label">Detected Mainline Bearing</span>
                <span className="ss-metric-val">
                  {detectedNearest ? `${detectedNearest.bearingDeg}°` : 'Manual adjust in Step 2'}
                </span>
              </div>
              {tracedRailLengthFt != null && (
                <div className="ss-metric-row">
                  <span className="ss-metric-label">Traced Track Length</span>
                  <span className="ss-metric-val">{nf(tracedRailLengthFt)} ft</span>
                </div>
              )}
              {drawnRouteFt != null && (
                <div className="ss-metric-row">
                  <span className="ss-metric-label">Sketched Spur Route</span>
                  <span className="ss-metric-val">{nf(drawnRouteFt)} ft</span>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '1.25rem' }}>
            <button type="button" onClick={handleTransfer} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
              <span>Construct Track Plan for This Site</span>
              <ArrowRight size={16} />
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <a
                href={`https://earth.google.com/web/@${activePoint[1]},${activePoint[0]},280a,850d,35y,0t,0r`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ justifyContent: 'center', fontSize: '0.78rem' }}
              >
                <Globe size={13} />
                Google Earth 3D
                <ExternalLink size={11} />
              </a>
              <a
                href={`https://www.google.com/maps/@${activePoint[1]},${activePoint[0]},17z/data=!3m1!1e3`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ justifyContent: 'center', fontSize: '0.78rem' }}
              >
                <MapPin size={13} />
                Google Maps
                <ExternalLink size={11} />
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="ss-notice-banner" style={{ marginTop: '1rem' }}>
        <AlertTriangle size={20} style={{ color: 'var(--color-amber)', flexShrink: 0, marginTop: '2px' }} />
        <div style={{ fontSize: '0.84rem', color: '#78350F', lineHeight: 1.55 }}>
          <strong>Commercial Feasibility Notice: Geographic Proximity vs. Verified Rail Service.</strong> Physical proximity to railroad tracks does{' '}
          <strong>not</strong> guarantee active rail service or switching access. Turnout approvals, industry track agreements, clearance geometry, and
          right-of-way permissions must be confirmed directly with the serving railroad.
        </div>
      </div>
    </div>
  );
};
