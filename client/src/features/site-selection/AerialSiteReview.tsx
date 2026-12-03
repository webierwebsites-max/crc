import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  MapPin,
  Globe,
  ExternalLink,
  AlertTriangle,
  Crosshair,
  GitBranch,
  Route,
  Undo2,
  RotateCcw,
  Radar,
  ArrowRight,
  Lock,
  Unlock,
  Layers,
  Minus,
  Move,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { QUICK_CORRIDORS, type QuickCorridor } from './siteSelectionData';
import {
  type Pt,
  type DetectedRailLine,
  TILE_SIZE,
  projectMercator,
  unprojectMercator,
  ringFt,
  haversineFt,
  pointToPathFt,
  pointToSegDist,
  dist2,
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

interface MapSplineNode {
  id: string;
  pt: Pt; // [lng, lat]
}

interface MapSplineSeg {
  id: string;
  aId: string;
  bId: string;
  kind: 'rail' | 'route';
  straight: boolean;
}

interface MapSnapHit {
  screenPt: Pt;
  lngLat: Pt;
  kind: 'node' | 'seg' | 'osm';
  nodeId?: string;
  segId?: string;
  osmTangent?: Pt;
}

type AerialTool = 'site' | 'rail' | 'route' | 'straighten' | 'move';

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

const normVec = (dx: number, dy: number): Pt => {
  const L = Math.hypot(dx, dy);
  return L > 1e-6 ? [dx / L, dy / L] : [1, 0];
};

export const AerialSiteReview: React.FC<AerialSiteReviewProps> = ({ onSendToPlanner, externalFocusSite }) => {
  const { cms } = useCms();
  const quickCorridors =
    cms.siteSelection?.quickCorridors && cms.siteSelection.quickCorridors.length > 0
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

  const [activeTool, setActiveTool] = useState<AerialTool>('site');
  const [touchDrawLocked, setTouchDrawLocked] = useState<boolean>(false);
  const [sitePin, setSitePin] = useState<Pt | null>([defaultCorridor.lng, defaultCorridor.lat]);

  // Trainz-style Spline Graph in [lng, lat] coordinates
  const [mapNodes, setMapNodes] = useState<MapSplineNode[]>([]);
  const [mapSegs, setMapSegs] = useState<MapSplineSeg[]>([]);
  const [undoStack, setUndoStack] = useState<Array<{ nodes: MapSplineNode[]; segs: MapSplineSeg[]; pin: Pt | null }>>([]);
  const [draftStart, setDraftStart] = useState<{ lngLat: Pt; snap: MapSnapHit | null } | null>(null);
  const [hoverScreenPt, setHoverScreenPt] = useState<Pt | null>(null);
  const [hoveredSegId, setHoveredSegId] = useState<string | null>(null);

  const [detectedLines, setDetectedLines] = useState<DetectedRailLine[]>([]);
  const [detectingRail, setDetectingRail] = useState<boolean>(false);
  const [railDetectionNote, setRailDetectionNote] = useState<string>('');

  const idSeqRef = useRef<number>(1);
  const nextId = (p: string) => `${p}-${++idSeqRef.current}`;

  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 800, h: 490 });
  const dragStateRef = useRef<{
    mode: 'pan' | 'spline' | 'moveNode' | null;
    startScreen: Pt;
    lastScreen: Pt;
    startSnap?: MapSnapHit | null;
    movingNodeId?: string;
    moved: number;
    undoSaved?: boolean;
  }>({ mode: null, startScreen: [0, 0], lastScreen: [0, 0], moved: 0 });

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDraftStart(null);
        dragStateRef.current.mode = null;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pushMapUndo = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-20), { nodes: mapNodes, segs: mapSegs, pin: sitePin }]);
  }, [mapNodes, mapSegs, sitePin]);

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
      setRailDetectionNote('No mapped track geometry returned within 1 mile. Use "Spline Rail" to trace track directly.');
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
    setMapNodes([]);
    setMapSegs([]);
    setDraftStart(null);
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

  // Evaluate smooth screen-space spline curves for all map segments
  const evaluatedMapSegs = useMemo(() => {
    const nodeMap = new Map(mapNodes.map((n) => [n.id, n]));
    const adjMap = new Map<string, MapSplineSeg[]>();
    for (const s of mapSegs) {
      if (!adjMap.has(s.aId)) adjMap.set(s.aId, []);
      if (!adjMap.has(s.bId)) adjMap.set(s.bId, []);
      adjMap.get(s.aId)!.push(s);
      adjMap.get(s.bId)!.push(s);
    }

    const screenNodeMap = new Map(mapNodes.map((n) => [n.id, toScreen(n.pt)]));

    const getScreenTangent = (nodeId: string, otherId: string, segId: string, isStart: boolean): Pt => {
      const a = screenNodeMap.get(nodeId);
      const b = screenNodeMap.get(otherId);
      if (!a || !b) return [1, 0];
      const chord = normVec(b[0] - a[0], b[1] - a[1]);
      const neighbors = (adjMap.get(nodeId) || []).filter((s) => s.id !== segId);

      const straightNb = neighbors.find((s) => s.straight);
      if (straightNb) {
        const nbOther = straightNb.aId === nodeId ? straightNb.bId : straightNb.aId;
        const nbPt = screenNodeMap.get(nbOther);
        if (nbPt) {
          const fromNb = normVec(a[0] - nbPt[0], a[1] - nbPt[1]);
          const aligned: Pt = fromNb[0] * chord[0] + fromNb[1] * chord[1] >= -0.15 ? fromNb : [-fromNb[0], -fromNb[1]];
          return isStart ? aligned : [-aligned[0], -aligned[1]];
        }
      }

      if (neighbors.length > 0) {
        let bestDir: Pt | null = null;
        let bestDot = -2;
        for (const nb of neighbors) {
          const nbOther = nb.aId === nodeId ? nb.bId : nb.aId;
          const nbPt = screenNodeMap.get(nbOther);
          if (!nbPt) continue;
          const cr = normVec(b[0] - nbPt[0], b[1] - nbPt[1]);
          const align = cr[0] * chord[0] + cr[1] * chord[1];
          if (align > bestDot) {
            bestDot = align;
            bestDir = cr;
          }
        }
        if (bestDir && bestDot > 0.15) return isStart ? bestDir : [-bestDir[0], -bestDir[1]];
      }

      return isStart ? chord : [-chord[0], -chord[1]];
    };

    return mapSegs
      .map((seg) => {
        const aLl = nodeMap.get(seg.aId)?.pt;
        const bLl = nodeMap.get(seg.bId)?.pt;
        const a = screenNodeMap.get(seg.aId);
        const b = screenNodeMap.get(seg.bId);
        if (!aLl || !bLl || !a || !b) return null;

        const chordPx = dist2(a, b);
        let screenPoly: Pt[] = [a, b];

        if (!seg.straight && chordPx >= 6) {
          const tA = getScreenTangent(seg.aId, seg.bId, seg.id, true);
          const tB = getScreenTangent(seg.bId, seg.aId, seg.id, false);
          const h = Math.min(chordPx * 0.36, 140);
          const p1: Pt = [a[0] + tA[0] * h, a[1] + tA[1] * h];
          const p2: Pt = [b[0] - tB[0] * h, b[1] - tB[1] * h];
          const steps = Math.max(12, Math.min(28, Math.ceil(chordPx / 12)));
          screenPoly = [];
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const mt = 1 - t;
            screenPoly.push([
              mt * mt * mt * a[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * b[0],
              mt * mt * mt * a[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * b[1],
            ]);
          }
        }

        // Convert screen poly back for accurate curved footage measurement
        let ft = 0;
        const geoPts = screenPoly.map((sp) => toLngLat(sp[0], sp[1]));
        for (let i = 1; i < geoPts.length; i++) ft += haversineFt(geoPts[i - 1], geoPts[i]);

        return { seg, a, b, aLl, bLl, screenPoly, geoPts, ft };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [mapNodes, mapSegs, toScreen, toLngLat]);

  const snapScreenPoint = useCallback(
    (screenPt: Pt, isTouch: boolean, skipNodeId?: string): MapSnapHit | null => {
      const nodeR = isTouch ? 24 : 15;
      const lineR = isTouch ? 20 : 13;
      let best: { d: number; hit: MapSnapHit } | null = null;

      for (const n of mapNodes) {
        if (n.id === skipNodeId) continue;
        const sp = toScreen(n.pt);
        const d = dist2(screenPt, sp);
        if (d < nodeR && (!best || d < best.d)) {
          best = { d, hit: { screenPt: sp, lngLat: n.pt, kind: 'node', nodeId: n.id } };
        }
      }

      for (const ev of evaluatedMapSegs) {
        if (skipNodeId && (ev.seg.aId === skipNodeId || ev.seg.bId === skipNodeId)) continue;
        for (let i = 1; i < ev.screenPoly.length; i++) {
          const hit = pointToSegDist(screenPt, ev.screenPoly[i - 1], ev.screenPoly[i]);
          if (hit.dist < lineR && (!best || hit.dist < best.d)) {
            best = {
              d: hit.dist,
              hit: { screenPt: hit.pt, lngLat: toLngLat(hit.pt[0], hit.pt[1]), kind: 'seg', segId: ev.seg.id },
            };
          }
        }
      }

      if (showDetectedRail) {
        for (const line of detectedLines) {
          for (let i = 1; i < line.coords.length; i++) {
            const pA = toScreen(line.coords[i - 1]);
            const pB = toScreen(line.coords[i]);
            const hit = pointToSegDist(screenPt, pA, pB);
            if (hit.dist < lineR && (!best || hit.dist < best.d)) {
              best = {
                d: hit.dist,
                hit: {
                  screenPt: hit.pt,
                  lngLat: toLngLat(hit.pt[0], hit.pt[1]),
                  kind: 'osm',
                  osmTangent: normVec(pB[0] - pA[0], pB[1] - pA[1]),
                },
              };
            }
          }
        }
      }

      return best ? best.hit : null;
    },
    [mapNodes, evaluatedMapSegs, detectedLines, showDetectedRail, toScreen, toLngLat]
  );

  const tiles = useMemo(() => {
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
    setMapNodes([]);
    setMapSegs([]);
    setDraftStart(null);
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
    setMapNodes([]);
    setMapSegs([]);
    setDraftStart(null);
    setStatusText(`CORRIDOR SELECTED: ${cor.label.toUpperCase()}`);
    setStatusTone('ok');
    runRailAutoDetect(cor.lng, cor.lat);
  };

  const getRelPt = (clientX: number, clientY: number): Pt => {
    const rect = mapHostRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [clientX - rect.left, clientY - rect.top];
  };

  const commitMapSegment = (
    startLl: Pt,
    startSnap: MapSnapHit | null,
    endLl: Pt,
    endSnap: MapSnapHit | null,
    kind: 'rail' | 'route'
  ) => {
    const aScreen = toScreen(startLl);
    const bScreen = toScreen(endLl);
    if (dist2(aScreen, bScreen) < 8) return;

    pushMapUndo();
    const workingNodes = [...mapNodes];
    const workingSegs = [...mapSegs];

    const resolveEndpoint = (ll: Pt, snap: MapSnapHit | null): string => {
      if (snap?.kind === 'node' && snap.nodeId && workingNodes.some((n) => n.id === snap.nodeId)) {
        return snap.nodeId;
      }
      if (snap?.kind === 'seg' && snap.segId) {
        const sIdx = workingSegs.findIndex((s) => s.id === snap.segId);
        if (sIdx !== -1) {
          const orig = workingSegs[sIdx];
          const jNode: MapSplineNode = { id: nextId('mn'), pt: snap.lngLat };
          workingNodes.push(jNode);
          workingSegs.splice(
            sIdx,
            1,
            { id: nextId('ms'), aId: orig.aId, bId: jNode.id, kind: orig.kind, straight: orig.straight },
            { id: nextId('ms'), aId: jNode.id, bId: orig.bId, kind: orig.kind, straight: orig.straight }
          );
          return jNode.id;
        }
      }
      const created: MapSplineNode = { id: nextId('mn'), pt: snap ? snap.lngLat : ll };
      workingNodes.push(created);
      return created.id;
    };

    const aId = resolveEndpoint(startLl, startSnap);
    const bId = resolveEndpoint(endLl, endSnap);
    if (aId === bId) return;

    workingSegs.push({
      id: nextId('ms'),
      aId,
      bId,
      kind,
      straight: false,
    });

    setMapNodes(workingNodes);
    setMapSegs(workingSegs);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType === 'touch';
    const p = getRelPt(e.clientX, e.clientY);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);

    if (activeTool === 'straighten') {
      let bestId: string | null = null;
      let bestDist = isTouch ? 24 : 14;
      for (const ev of evaluatedMapSegs) {
        for (let i = 1; i < ev.screenPoly.length; i++) {
          const hit = pointToSegDist(p, ev.screenPoly[i - 1], ev.screenPoly[i]);
          if (hit.dist < bestDist) {
            bestDist = hit.dist;
            bestId = ev.seg.id;
          }
        }
      }
      if (bestId) {
        pushMapUndo();
        setMapSegs((prev) => prev.map((s) => (s.id === bestId ? { ...s, straight: !s.straight } : s)));
      }
      return;
    }

    if (activeTool === 'move') {
      const hit = snapScreenPoint(p, isTouch);
      if (hit?.kind === 'node' && hit.nodeId) {
        dragStateRef.current = {
          mode: 'moveNode',
          startScreen: p,
          lastScreen: p,
          movingNodeId: hit.nodeId,
          moved: 0,
          undoSaved: false,
        };
        return;
      }
      dragStateRef.current = { mode: 'pan', startScreen: p, lastScreen: p, moved: 0 };
      return;
    }

    if (activeTool === 'rail' || activeTool === 'route') {
      if (isTouch && !touchDrawLocked) {
        dragStateRef.current = { mode: 'pan', startScreen: p, lastScreen: p, moved: 0 };
        return;
      }

      const snap = snapScreenPoint(p, isTouch, draftStart?.snap?.nodeId);
      const resolvedLl = snap ? snap.lngLat : toLngLat(p[0], p[1]);

      if (draftStart) {
        commitMapSegment(draftStart.lngLat, draftStart.snap, resolvedLl, snap, activeTool);
        setDraftStart(null);
        dragStateRef.current = { mode: null, startScreen: p, lastScreen: p, moved: 0 };
        return;
      }

      dragStateRef.current = {
        mode: 'spline',
        startScreen: snap ? snap.screenPt : p,
        lastScreen: p,
        startSnap: snap,
        moved: 0,
      };
      return;
    }

    // activeTool === 'site' -> drag pans map, single click moves facility pin
    dragStateRef.current = { mode: 'pan', startScreen: p, lastScreen: p, moved: 0 };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType === 'touch';
    const p = getRelPt(e.clientX, e.clientY);
    setHoverScreenPt(p);

    if (activeTool === 'straighten') {
      let bestId: string | null = null;
      let bestDist = isTouch ? 24 : 14;
      for (const ev of evaluatedMapSegs) {
        for (let i = 1; i < ev.screenPoly.length; i++) {
          const hit = pointToSegDist(p, ev.screenPoly[i - 1], ev.screenPoly[i]);
          if (hit.dist < bestDist) {
            bestDist = hit.dist;
            bestId = ev.seg.id;
          }
        }
      }
      setHoveredSegId(bestId);
    } else if (hoveredSegId) {
      setHoveredSegId(null);
    }

    if (!dragStateRef.current.mode) return;

    if (dragStateRef.current.mode === 'moveNode' && dragStateRef.current.movingNodeId) {
      const mId = dragStateRef.current.movingNodeId;
      dragStateRef.current.moved += dist2(dragStateRef.current.lastScreen, p);
      dragStateRef.current.lastScreen = p;
      if (!dragStateRef.current.undoSaved && dragStateRef.current.moved > 3) {
        pushMapUndo();
        dragStateRef.current.undoSaved = true;
      }
      const nextLl = toLngLat(p[0], p[1]);
      setMapNodes((prev) => prev.map((n) => (n.id === mId ? { ...n, pt: nextLl } : n)));
      return;
    }

    if (dragStateRef.current.mode === 'spline') {
      dragStateRef.current.moved = Math.max(dragStateRef.current.moved, dist2(dragStateRef.current.startScreen, p));
      dragStateRef.current.lastScreen = p;
      return;
    }

    if (dragStateRef.current.mode === 'pan') {
      if (isTouch && activeTool === 'site' && touchDrawLocked) return;
      const dx = p[0] - dragStateRef.current.lastScreen[0];
      const dy = p[1] - dragStateRef.current.lastScreen[1];
      dragStateRef.current.moved += Math.abs(dx) + Math.abs(dy);
      const c = projectMercator(center[0], center[1], effectiveZoom);
      setCenter(unprojectMercator(c[0] - dx, c[1] - dy, effectiveZoom));
      dragStateRef.current.lastScreen = p;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType === 'touch';
    const mode = dragStateRef.current.mode;
    if (!mode) return;
    const p = getRelPt(e.clientX, e.clientY);

    if (mode === 'spline' && (activeTool === 'rail' || activeTool === 'route')) {
      const d = dist2(dragStateRef.current.startScreen, p);
      const startLl = toLngLat(dragStateRef.current.startScreen[0], dragStateRef.current.startScreen[1]);
      if (d >= 16) {
        const endSnap = snapScreenPoint(p, isTouch, dragStateRef.current.startSnap?.nodeId);
        const endLl = endSnap ? endSnap.lngLat : toLngLat(p[0], p[1]);
        commitMapSegment(startLl, dragStateRef.current.startSnap || null, endLl, endSnap, activeTool);
        setDraftStart(null);
      } else {
        setDraftStart({ lngLat: startLl, snap: dragStateRef.current.startSnap || null });
      }
    } else if (mode === 'pan' && dragStateRef.current.moved < 6 && activeTool === 'site') {
      pushMapUndo();
      setSitePin(toLngLat(p[0], p[1]));
    }

    dragStateRef.current.mode = null;
  };

  const handleUndo = () => {
    if (draftStart) {
      setDraftStart(null);
      return;
    }
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setMapNodes(last.nodes);
    setMapSegs(last.segs);
    setSitePin(last.pin);
  };

  const railEvSegs = evaluatedMapSegs.filter((s) => s.seg.kind === 'rail');
  const routeEvSegs = evaluatedMapSegs.filter((s) => s.seg.kind === 'route');

  const tracedRailLengthFt = railEvSegs.length > 0 ? railEvSegs.reduce((acc, s) => acc + s.ft, 0) : null;
  const drawnRouteFt = routeEvSegs.length > 0 ? routeEvSegs.reduce((acc, s) => acc + s.ft, 0) : null;

  const activePoint = sitePin || center;
  const detectedNearest = detectedLines.length > 0 ? findNearestDetectedTrack(activePoint, detectedLines) : null;
  const tracedDistFt =
    sitePin && railEvSegs.length > 0
      ? railEvSegs.reduce((best, ev) => {
          const d = pointToPathFt(sitePin, ev.geoPts);
          return d != null && d < best ? d : best;
        }, Infinity)
      : null;
  const effectiveDistFt = tracedDistFt != null && isFinite(tracedDistFt) ? tracedDistFt : detectedNearest?.distanceFt ?? null;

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

  const activeStartScreen = draftStart
    ? toScreen(draftStart.lngLat)
    : dragStateRef.current.mode === 'spline'
    ? dragStateRef.current.startScreen
    : null;
  const liveSnap =
    (activeTool === 'rail' || activeTool === 'route') && hoverScreenPt
      ? snapScreenPoint(hoverScreenPt, false, draftStart?.snap?.nodeId)
      : null;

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
        {/* LEFT: Clean Spline Toolbar + Map Viewport */}
        <div className="ss-aerial-map-wrapper">
          {viewMode === 'interactive' && (
            <div className="ss-aerial-toolbar">
              <div className="ss-aerial-tool-group">
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'site' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTool('site');
                    setDraftStart(null);
                  }}
                >
                  <Crosshair size={13} />
                  Pan / Mark Site
                </button>
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'rail' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTool('rail');
                    setDraftStart(null);
                  }}
                >
                  <GitBranch size={13} />
                  Spline Rail
                </button>
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'route' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTool('route');
                    setDraftStart(null);
                  }}
                >
                  <Route size={13} />
                  Spline Spur
                </button>
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'straighten' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTool('straighten');
                    setDraftStart(null);
                  }}
                >
                  <Minus size={13} />
                  Straighten
                </button>
                <button
                  type="button"
                  className={`ss-map-tool-btn ${activeTool === 'move' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTool('move');
                    setDraftStart(null);
                  }}
                >
                  <Move size={13} />
                  Move Node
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
                    pushMapUndo();
                    setMapNodes([]);
                    setMapSegs([]);
                    setDraftStart(null);
                  }}
                >
                  <RotateCcw size={13} />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setTouchDrawLocked(!touchDrawLocked)}
                  className={`ss-map-tool-btn ${touchDrawLocked ? 'active' : ''}`}
                  title="Toggle touch draw lock on mobile"
                >
                  {touchDrawLocked ? <Lock size={12} /> : <Unlock size={12} />}
                  {touchDrawLocked ? 'Touch Draw: ON' : 'Touch Pan'}
                </button>
              </div>
            </div>
          )}

          <div className="ss-aerial-map-col">
            {viewMode === 'interactive' ? (
              <>
                <div
                  ref={mapHostRef}
                  className={`ss-aerial-tiles ${activeTool !== 'site' ? 'drawing' : ''}`}
                  style={{
                    touchAction: touchDrawLocked ? 'none' : 'pan-y',
                    cursor: activeTool === 'move' ? 'grab' : activeTool === 'straighten' ? 'pointer' : activeTool === 'site' ? 'grab' : 'crosshair',
                  }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={() => {
                    setHoverScreenPt(null);
                    setHoveredSegId(null);
                  }}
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

                    {/* Spline Rail & Spur Segments */}
                    {evaluatedMapSegs.map((ev) => {
                      const d = 'M' + ev.screenPoly.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('L');
                      const isRoute = ev.seg.kind === 'route';
                      const isHov = hoveredSegId === ev.seg.id;
                      const strokeCol = isHov ? '#059669' : isRoute ? '#AA2E1F' : '#F59E0B';
                      return (
                        <g key={ev.seg.id}>
                          <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={isHov ? 8 : 6} strokeOpacity={0.9} strokeLinecap="round" />
                          <path
                            d={d}
                            fill="none"
                            stroke={strokeCol}
                            strokeWidth={isHov ? 4.5 : 3.2}
                            strokeDasharray={isRoute && !ev.seg.straight ? '8 4' : undefined}
                            strokeLinecap="round"
                          />
                        </g>
                      );
                    })}

                    {/* Spline Nodes */}
                    {mapNodes.map((n) => {
                      const p = toScreen(n.pt);
                      return (
                        <circle key={n.id} cx={p[0]} cy={p[1]} r={5} fill="#FFFFFF" stroke="#0A0A09" strokeWidth={2} />
                      );
                    })}

                    {/* Live Spline Preview & Snap Target */}
                    {liveSnap && (
                      <circle cx={liveSnap.screenPt[0]} cy={liveSnap.screenPt[1]} r={8} fill="none" stroke="#059669" strokeWidth={2.5} />
                    )}
                    {activeStartScreen && hoverScreenPt && (
                      <line
                        x1={activeStartScreen[0]}
                        y1={activeStartScreen[1]}
                        x2={(liveSnap?.screenPt || hoverScreenPt)[0]}
                        y2={(liveSnap?.screenPt || hoverScreenPt)[1]}
                        stroke="#D97706"
                        strokeWidth={2.8}
                        strokeDasharray="6 4"
                      />
                    )}
                    {activeStartScreen && (
                      <circle cx={activeStartScreen[0]} cy={activeStartScreen[1]} r={6} fill="#D97706" stroke="#FFFFFF" strokeWidth={2} />
                    )}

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
              Click &ldquo;Spline Rail&rdquo; or &ldquo;Spline Spur&rdquo; to drag track sections off the corridor, click an end to extend, or use &ldquo;Straighten&rdquo; on tangent segments.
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
                  <span className="ss-metric-label">Spline Rail Traced</span>
                  <span className="ss-metric-val">{nf(tracedRailLengthFt)} ft</span>
                </div>
              )}
              {drawnRouteFt != null && (
                <div className="ss-metric-row">
                  <span className="ss-metric-label">Spline Spur Length</span>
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
