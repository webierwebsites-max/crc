import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Undo2,
  RotateCcw,
  ArrowDown,
  Lock,
  Unlock,
  SlidersHorizontal,
  Compass,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { CARS_CATALOG } from './siteSelectionData';
import {
  type Pt,
  type DockRect,
  type TrackPiece,
  PL_CONST,
  dist2,
  nrm,
  geomOf,
  mainAxis,
  snapTarget,
  findJunctions,
  snapTrackTogether,
  nf,
  usdK,
} from './trackMath';
import type { AerialSiteHandoff } from './AerialSiteReview';

export interface PlannerSyncState {
  totalTrackFt: number;
  turnoutsCount: number;
  carKey: string;
  carsHeld: number;
  unsureCars: boolean;
  summaryText: string;
}

interface SpurAlignmentPlannerProps {
  activeSite: AerialSiteHandoff | null;
  onClearSite: () => void;
  onSyncCostCalculator: (state: PlannerSyncState) => void;
  onSendLayoutToForm: (state: PlannerSyncState) => void;
}

export const SpurAlignmentPlanner: React.FC<SpurAlignmentPlannerProps> = ({
  activeSite,
  onClearSite,
  onSyncCostCalculator,
  onSendLayoutToForm,
}) => {
  const { cms } = useCms();
  const [tool, setTool] = useState<'dock' | 'arc' | 'seg'>('arc');
  const [docks, setDocks] = useState<DockRect[]>([{ x: 1180, y: 1080, w: 1000, h: 300, rot: 0 }]);
  const [pieces, setPieces] = useState<TrackPiece[]>([
    { t: 'arc', pts: [[820, 560], [980, 880], [1240, 1010]] },
    { t: 'seg', pts: [[1260, 1500], [2160, 1520]] },
  ]);
  const [draft, setDraft] = useState<Pt[]>([]);
  const [dockDraft, setDockDraft] = useState<DockRect | null>(null);
  const [hoverPt, setHoverPt] = useState<Pt | null>(null);
  const [snapMessage, setSnapMessage] = useState<string | null>(null);
  const [snapError, setSnapError] = useState<string | null>(null);

  const [mobileDrawMode, setMobileDrawMode] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  const [mainDeg, setMainDeg] = useState<number>(0);
  const [minRadius, setMinRadius] = useState<number>(400);
  const [turnoutNum, setTurnoutNum] = useState<number>(9);
  const [alignPref, setAlignPref] = useState<'short' | 'straight'>('short');
  const [dockRotDeg, setDockRotDeg] = useState<number>(0);

  const [carKey, setCarKey] = useState<string>('box50');
  const [wantCars, setWantCars] = useState<number>(8);
  const [unsureCars, setUnsureCars] = useState<boolean>(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    kind: 'dock' | 'vertex' | null;
    startPt?: Pt;
    vertex?: { pieceIdx: number; ptIdx: number };
    lastPt?: Pt;
    moved: number;
  }>({ kind: null, moved: 0 });

  useEffect(() => {
    if (activeSite?.detectedBearingDeg != null) {
      setMainDeg(activeSite.detectedBearingDeg);
    }
  }, [activeSite]);

  const analysis = useMemo(() => {
    const car = CARS_CATALOG[carKey] || CARS_CATALOG.box50;
    const jns = findJunctions(mainDeg, pieces);
    let totalFt = jns.length * PL_CONST.turnoutLead;
    let curveFt = 0;
    let tightest = Infinity;

    const pieceDetails = pieces.map((pc) => {
      const gm = geomOf(pc);
      totalFt += gm.len;
      if (pc.t === 'arc' && isFinite(gm.R)) {
        curveFt += gm.len;
        tightest = Math.min(tightest, gm.R);
      }
      return { pc, gm };
    });

    const straightSegs = pieces.filter((p) => p.t === 'seg');
    const longestSeg = straightSegs.reduce<TrackPiece | null>(
      (a, p) => (!a || geomOf(p).len > geomOf(a).len ? p : a),
      null
    );
    const longestLen = longestSeg ? geomOf(longestSeg).len : 0;
    const carsHeld = longestSeg ? Math.max(0, Math.floor((longestLen - 30) / car.len)) : 0;

    const earth = 1.25;
    const trkLo = totalFt * 190 * earth;
    const trkHi = totalFt * 340 * earth;
    const prem = curveFt * 22 * earth;
    const lo = (trkLo + prem * 0.6 + jns.length * (115000 + 9000)) * 1.14;
    const hi = (trkHi + prem * 1.4 + jns.length * (235000 + 22000)) * 1.14;

    const summaryText = [
      `Conceptual Layout (${activeSite ? activeSite.name : 'Custom Facility'}):`,
      `- Mainline bearing: ${mainDeg}°`,
      `- Total track: ~${nf(Math.round(totalFt))} ft (${jns.length} No.${turnoutNum} turnout${jns.length === 1 ? '' : 's'})`,
      `- Curve / tangent: ${nf(Math.round(curveFt))} ft curved / ${nf(Math.round(totalFt - curveFt))} ft tangent`,
      `- Design car: ${car.name} (${unsureCars ? "Qty: I'm not sure — flexible sizing" : `${carsHeld} cars held on siding`})`,
      docks.length ? `- Loading dock: ${nf(Math.round(docks[0].w))} x ${nf(Math.round(docks[0].h))} ft` : '- No dock drawn',
    ].join('\n');

    return { car, jns, totalFt, curveFt, tightest, pieceDetails, longestSeg, longestLen, carsHeld, lo, hi, summaryText };
  }, [pieces, docks, mainDeg, turnoutNum, carKey, wantCars, unsureCars, activeSite]);

  const toSvgCoords = (clientX: number, clientY: number): Pt => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [((clientX - rect.left) / rect.width) * PL_CONST.W, ((clientY - rect.top) / rect.height) * PL_CONST.H];
  };

  const hitVertex = (q: Pt, isTouch: boolean) => {
    const threshold = isTouch ? 95 : 52;
    for (let i = pieces.length - 1; i >= 0; i--) {
      for (let j = 0; j < pieces[i].pts.length; j++) {
        if (dist2(q, pieces[i].pts[j]) < threshold) return { pieceIdx: i, ptIdx: j };
      }
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType === 'touch';
    if (isTouch && !mobileDrawMode) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);

    let q = toSvgCoords(e.clientX, e.clientY);
    setSnapError(null);

    if (tool === 'dock') {
      dragRef.current = { kind: 'dock', startPt: q, moved: 0 };
      setDockDraft({ x: q[0], y: q[1], w: 0, h: 0, rot: (dockRotDeg * Math.PI) / 180 });
      return;
    }

    if (draft.length === 0) {
      const hit = hitVertex(q, isTouch);
      if (hit) {
        dragRef.current = { kind: 'vertex', vertex: hit, lastPt: q, moved: 0 };
        return;
      }
    }

    const snap = snapTarget(q, mainDeg, pieces);
    if (snap) q = snap.pt;

    const nextDraft = [...draft, q];
    if (tool === 'seg' && nextDraft.length === 2) {
      if (dist2(nextDraft[0], nextDraft[1]) >= 40) {
        setPieces((prev) => [...prev, { t: 'seg', pts: [nextDraft[0], nextDraft[1]] }]);
      }
      setDraft([]);
    } else if (tool === 'arc' && nextDraft.length === 3) {
      setPieces((prev) => [...prev, { t: 'arc', pts: [nextDraft[0], nextDraft[1], nextDraft[2]] }]);
      setDraft([]);
    } else {
      setDraft(nextDraft);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const q = toSvgCoords(e.clientX, e.clientY);
    if (dragRef.current.kind === 'dock' && dragRef.current.startPt) {
      const a = dragRef.current.startPt;
      dragRef.current.moved += 10;
      setDockDraft({
        x: Math.min(a[0], q[0]),
        y: Math.min(a[1], q[1]),
        w: Math.abs(q[0] - a[0]),
        h: Math.abs(q[1] - a[1]),
        rot: (dockRotDeg * Math.PI) / 180,
      });
      return;
    }

    if (dragRef.current.kind === 'vertex' && dragRef.current.vertex && dragRef.current.lastPt) {
      dragRef.current.moved += dist2(q, dragRef.current.lastPt);
      dragRef.current.lastPt = q;
      if (dragRef.current.moved < 20) return;
      const { pieceIdx, ptIdx } = dragRef.current.vertex;
      setPieces((prev) =>
        prev.map((pc, idx) =>
          idx === pieceIdx
            ? { ...pc, pts: pc.pts.map((pt, pIdx) => (pIdx === ptIdx ? q : pt)) }
            : pc
        )
      );
      return;
    }

    setHoverPt(q);
  };

  const handlePointerUp = () => {
    if (dragRef.current.kind === 'dock' && dockDraft && dockDraft.w > 60 && dockDraft.h > 40) {
      setDocks((prev) => [...prev, dockDraft]);
    }
    if (dragRef.current.kind === 'vertex' && dragRef.current.vertex && dragRef.current.moved < 20) {
      const { pieceIdx, ptIdx } = dragRef.current.vertex;
      const pt = pieces[pieceIdx]?.pts[ptIdx];
      if (pt) setDraft((prev) => [...prev, [...pt] as Pt]);
    }
    setDockDraft(null);
    dragRef.current = { kind: null, moved: 0 };
  };

  const handleSnap = () => {
    const res = snapTrackTogether({
      pieces,
      docks,
      mainDeg,
      turnoutNum,
      minRadius,
      pref: alignPref,
      carKey,
      wantCars: unsureCars ? 6 : wantCars,
    });
    if (res.error) {
      setSnapError(res.error);
      setSnapMessage(null);
    } else {
      setPieces(res.pieces);
      setSnapMessage(res.message);
      setSnapError(null);
    }
  };

  const handleFaceDock = () => {
    if (!docks.length) return setSnapError('Draw or load a loading dock first.');
    if (!analysis.longestSeg) return setSnapError('Draw a straight track segment first.');
    const th = geomOf(analysis.longestSeg).startTh;
    const lastIdx = docks.length - 1;
    const dk = docks[lastIdx];
    const newRot = dk.w >= dk.h ? th : th - Math.PI / 2;
    const deg = Math.round((nrm(newRot) * 180) / Math.PI);
    setDockRotDeg(Math.max(-180, Math.min(180, deg)));
    setDocks((prev) => prev.map((d, i) => (i === lastIdx ? { ...d, rot: newRot } : d)));
    setSnapError(null);
    setSnapMessage('Dock rotated parallel to the spotting track.');
  };

  const handleExtendStraight = () => {
    if (!analysis.longestSeg) return setSnapError('Draw a straight track segment first.');
    const targetCars = unsureCars ? 8 : wantCars;
    const gm = geomOf(analysis.longestSeg);
    const need = targetCars * analysis.car.len + 30;
    setPieces((prev) =>
      prev.map((p) =>
        p === analysis.longestSeg
          ? {
              ...p,
              pts: [gm.start, [gm.start[0] + Math.cos(gm.startTh) * need, gm.start[1] + Math.sin(gm.startTh) * need]],
            }
          : p
      )
    );
    setSnapError(null);
    setSnapMessage(`Spotting straight extended to hold ${targetCars} cars (${nf(Math.round(need))} ft).`);
  };

  const handleLoadQuickTemplate = (preset: 'single' | 'sample') => {
    setDraft([]);
    setSnapError(null);
    if (preset === 'single') {
      const dk: DockRect = { x: 1180, y: 1080, w: 1000, h: 300, rot: 0 };
      const initPieces: TrackPiece[] = [
        { t: 'arc', pts: [[820, 560], [980, 880], [1240, 1010]] },
        { t: 'seg', pts: [[1260, 1500], [2160, 1520]] },
      ];
      const solved = snapTrackTogether({
        pieces: initPieces,
        docks: [dk],
        mainDeg,
        turnoutNum,
        minRadius,
        pref: alignPref,
        carKey,
        wantCars: unsureCars ? 8 : wantCars,
      });
      setDocks([dk]);
      setPieces(solved.pieces);
      setSnapMessage('Standard snapped industrial spur template loaded and matched to mainline angle.');
    } else {
      setDocks([{ x: 1180, y: 1080, w: 1000, h: 300, rot: 0 }]);
      setPieces([
        { t: 'arc', pts: [[820, 560], [980, 880], [1240, 1010]] },
        { t: 'seg', pts: [[1260, 1500], [2160, 1520]] },
      ]);
      setSnapMessage('Loose sample alignment loaded. Press "Snap It Together" to solve the engineered curve.');
    }
  };

  const buildSyncState = (): PlannerSyncState => ({
    totalTrackFt: Math.max(200, Math.round(analysis.totalFt / 25) * 25),
    turnoutsCount: Math.max(analysis.jns.length, pieces.length > 0 ? 1 : 0),
    carKey,
    carsHeld: analysis.carsHeld,
    unsureCars,
    summaryText: analysis.summaryText,
  });

  const m = mainAxis(mainDeg);
  const mA: Pt = [m.cx - m.ux * 2100, m.cy - m.uy * 2100];
  const mB: Pt = [m.cx + m.ux * 2100, m.cy + m.uy * 2100];
  const activeSnap = hoverPt ? snapTarget(hoverPt, mainDeg, pieces) : null;
  const effectiveHover = activeSnap ? activeSnap.pt : hoverPt;

  return (
    <div id="spur-alignment-planner">
      {/* Header */}
      <div style={{ marginBottom: '1.35rem' }}>
        {activeSite && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderLeft: '4px solid var(--color-red)',
              borderRadius: '8px',
              padding: '0.85rem 1.15rem',
              marginBottom: '1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-red)', letterSpacing: '0.06em', display: 'block' }}>
                PLANNING TRACK FOR SELECTED SITE
              </span>
              <strong style={{ fontSize: '1.05rem', color: '#0A0A09' }}>{activeSite.name}</strong>
              <span style={{ fontSize: '0.84rem', color: '#64748B', marginLeft: '0.65rem' }}>
                {activeSite.distanceFt != null ? `~${nf(activeSite.distanceFt)} ft from nearest track` : activeSite.address}
                {activeSite.detectedBearingDeg != null ? ` • Mainline synced to ${activeSite.detectedBearingDeg}°` : ''}
              </span>
            </div>
            <button type="button" onClick={onClearSite} className="btn btn-outline btn-sm">
              Clear Site Context
            </button>
          </div>
        )}

        <span className="eyebrow" style={{ marginBottom: '0.35rem' }}>
          {cms.siteSelection?.stepsCopy?.step2Eyebrow || 'Step 2 • Drag & Click Spur Alignment Planner'}
        </span>
        <h2 style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2rem)', margin: '0 0 0.5rem 0', color: '#0A0A09' }}>
          {cms.siteSelection?.stepsCopy?.step2Title || 'Mark Your Dock & Construct Your Track Layout'}
        </h2>
        <p style={{ fontSize: '0.96rem', color: '#475569', maxWidth: '720px', margin: 0 }}>
          {cms.siteSelection?.stepsCopy?.step2Desc ||
            'Adjust the existing mainline angle to match your site, drag out a loading dock, draw curves and straights, then click Snap It Together to compute a buildable rail spur and live construction budget.'}
        </p>
      </div>

      {/* 4 How-To Steps */}
      <div className="ss-howto-grid">
        <div className="ss-howto-card">
          <span className="ss-howto-num">1</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Angle the Mainline</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Match the bearing degree from Step 1 or adjust manually.</span>
          </div>
        </div>
        <div className="ss-howto-card">
          <span className="ss-howto-num">2</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Drag Your Dock</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Size your warehouse or pad so track runs alongside it.</span>
          </div>
        </div>
        <div className="ss-howto-card">
          <span className="ss-howto-num">3</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Click Curve &amp; Straight</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Tap points to draw, then press Snap It Together.</span>
          </div>
        </div>
        <div className="ss-howto-card">
          <span className="ss-howto-num">4</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Sync Cost &amp; Cars</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Footage, car spots, and budget feed straight into Step 3.</span>
          </div>
        </div>
      </div>

      {/* Main Bright Architectural Planner Shell */}
      <div className="ss-planner-shell">
        {/* Top Light Header */}
        <div className="ss-planner-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Compass size={18} style={{ color: 'var(--color-red)' }} />
            <h3
              style={{
                fontFamily: 'var(--font-railroad)',
                fontStyle: 'italic',
                fontWeight: 700,
                fontSize: '1.15rem',
                letterSpacing: '0.04em',
                color: '#0A0A09',
                margin: 0,
              }}
            >
              CONCEPTUAL SPUR ALIGNMENT WORKSPACE
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => handleLoadQuickTemplate('single')} className="ss-pl-tool-btn">
              Load Snapped Spur
            </button>
            <button type="button" onClick={() => handleLoadQuickTemplate('sample')} className="ss-pl-tool-btn">
              Reset Example
            </button>
          </div>
        </div>

        {/* Body Split */}
        <div className="ss-planner-body">
          {/* LEFT: Toolbar + Bright Drafting Canvas */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="ss-planner-toolbar">
              <button type="button" className={`ss-pl-tool-btn ${tool === 'dock' ? 'active' : ''}`} onClick={() => { setTool('dock'); setDraft([]); }}>
                Dock
              </button>
              <button type="button" className={`ss-pl-tool-btn ${tool === 'arc' ? 'active' : ''}`} onClick={() => { setTool('arc'); setDraft([]); }}>
                Curve (3-Click)
              </button>
              <button type="button" className={`ss-pl-tool-btn ${tool === 'seg' ? 'active' : ''}`} onClick={() => { setTool('seg'); setDraft([]); }}>
                Straight (2-Click)
              </button>

              <span style={{ flex: 1 }} />

              <button type="button" className="ss-pl-tool-btn snap" onClick={handleSnap}>
                Snap It Together
              </button>
              <button
                type="button"
                className="ss-pl-tool-btn"
                onClick={() => {
                  if (draft.length) setDraft((prev) => prev.slice(0, -1));
                  else if (pieces.length) setPieces((prev) => prev.slice(0, -1));
                  else if (docks.length) setDocks((prev) => prev.slice(0, -1));
                  setSnapMessage(null);
                }}
              >
                <Undo2 size={14} />
                Undo
              </button>
              <button
                type="button"
                className="ss-pl-tool-btn"
                onClick={() => {
                  setPieces([]);
                  setDocks([]);
                  setDraft([]);
                  setSnapMessage(null);
                  setSnapError(null);
                }}
              >
                <RotateCcw size={14} />
                Clear
              </button>
            </div>

            {/* Bright Instruction & Mobile Touch Toggle Strip */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                color: '#475569',
                padding: '0.45rem 0.9rem',
                borderBottom: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
                fontSize: '0.73rem',
                fontFamily: 'var(--font-mono)',
              }}
            >
              <span>
                {tool === 'dock'
                  ? 'DRAG RECTANGLE TO PLACE LOADING DOCK'
                  : tool === 'arc'
                  ? `CURVE: CLICK ${draft.length === 0 ? 'START' : draft.length === 1 ? 'BEND POINT' : 'END POINT'} (${draft.length}/3)`
                  : `STRAIGHT: CLICK ${draft.length === 0 ? 'START' : 'END'} (${draft.length}/2)`}
              </span>

              <button
                type="button"
                onClick={() => setMobileDrawMode(!mobileDrawMode)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '5px',
                  border: mobileDrawMode ? '1px solid #AA2E1F' : '1px solid #CBD5E1',
                  backgroundColor: mobileDrawMode ? '#AA2E1F' : '#F8FAFC',
                  color: mobileDrawMode ? '#FFFFFF' : '#334155',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {mobileDrawMode ? <Lock size={11} /> : <Unlock size={11} />}
                {mobileDrawMode ? 'TOUCH DRAW: ON' : 'MOBILE: TAP TO ENABLE DRAW'}
              </button>
            </div>

            {/* BRIGHT WHITE ARCHITECTURAL SVG CANVAS */}
            <div
              ref={canvasRef}
              className={`ss-planner-canvas-wrap ${!mobileDrawMode ? 'scroll-safe' : ''}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => setHoverPt(null)}
            >
              <svg viewBox={`0 0 ${PL_CONST.W} ${PL_CONST.H}`} role="img" aria-label="Bright interactive industrial spur alignment canvas">
                {/* Clean Paper Background */}
                <rect x={0} y={0} width={PL_CONST.W} height={PL_CONST.H} fill="#FFFFFF" />

                {/* Subtle Blueprint Grid */}
                <g stroke="#E2E8F0" strokeWidth="1.5" fill="none">
                  {Array.from({ length: Math.floor(PL_CONST.W / 250) + 1 }, (_, i) => (
                    <line key={`vx-${i}`} x1={i * 250} y1={0} x2={i * 250} y2={PL_CONST.H} />
                  ))}
                  {Array.from({ length: Math.floor(PL_CONST.H / 250) + 1 }, (_, i) => (
                    <line key={`hy-${i}`} x1={0} y1={i * 250} x2={PL_CONST.W} y2={i * 250} />
                  ))}
                </g>

                {/* Property Boundary */}
                <rect
                  x={PL_CONST.margin}
                  y={PL_CONST.margin}
                  width={PL_CONST.W - 2 * PL_CONST.margin}
                  height={PL_CONST.H - 2 * PL_CONST.margin}
                  fill="#FAF9F7"
                  fillOpacity={0.35}
                  stroke="#94A3B8"
                  strokeWidth="3"
                  strokeDasharray="16 10"
                />
                <text x={PL_CONST.margin + 20} y={PL_CONST.margin + 44} fill="#64748B" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fontSize="30">
                  PROPERTY BOUNDARY
                </text>

                {/* Existing Mainline */}
                <line x1={mA[0]} y1={mA[1]} x2={mB[0]} y2={mB[1]} stroke="#CBD5E1" strokeWidth="16" />
                <line x1={mA[0]} y1={mA[1]} x2={mB[0]} y2={mB[1]} stroke="#334155" strokeWidth="6" />
                <text x={mA[0] + 120} y={mA[1] - 32} fill="#0A0A09" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="32">
                  EXISTING MAIN LINE ({mainDeg}°)
                </text>

                {/* Docks */}
                {(dockDraft ? [...docks, dockDraft] : docks).map((dk, idx) => {
                  const cx = dk.x + dk.w / 2;
                  const cy = dk.y + dk.h / 2;
                  const deg = ((dk.rot || 0) * 180) / Math.PI;
                  return (
                    <g key={`dk-${idx}`} transform={`rotate(${deg.toFixed(2)} ${cx} ${cy})`}>
                      <rect x={dk.x} y={dk.y} width={dk.w} height={dk.h} fill="#F1F5F9" stroke="#334155" strokeWidth="4" />
                      <rect
                        x={dk.x + 14}
                        y={dk.y + 14}
                        width={Math.max(0, dk.w - 28)}
                        height={Math.max(0, dk.h - 28)}
                        fill="none"
                        stroke="#94A3B8"
                        strokeWidth="2"
                        strokeDasharray="10 8"
                      />
                      {dk.w > 260 && dk.h > 90 && (
                        <>
                          <text x={dk.x + 28} y={dk.y + 56} fill="#0A0A09" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="28">
                            LOADING DOCK
                          </text>
                          <text x={dk.x + 28} y={dk.y + 92} fill="#64748B" fontFamily="IBM Plex Mono, monospace" fontWeight="600" fontSize="24">
                            {nf(Math.round(dk.w))} × {nf(Math.round(dk.h))} FT
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}

                {/* Drawn Track Pieces */}
                {analysis.pieceDetails.map(({ pc, gm }, idx) => {
                  const d = 'M' + gm.poly.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L');
                  const mid = gm.poly[Math.floor(gm.poly.length / 2)];
                  const lab = `${nf(Math.round(gm.len))} FT${isFinite(gm.R) ? `  R${nf(Math.round(gm.R))}` : ''}`;
                  return (
                    <g key={`pc-${idx}`}>
                      <path d={d} stroke="#FDF3F2" strokeWidth="14" fill="none" strokeLinecap="round" />
                      <path d={d} stroke="#AA2E1F" strokeWidth="6" fill="none" strokeLinecap="round" />
                      <rect
                        x={mid[0] - 8}
                        y={mid[1] - 48}
                        width={lab.length * 15 + 22}
                        height="36"
                        rx="5"
                        fill="#FFFFFF"
                        stroke="#AA2E1F"
                        strokeWidth="2"
                      />
                      <text x={mid[0] + 3} y={mid[1] - 22} fill="#0A0A09" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="24">
                        {lab}
                      </text>
                      {pc.pts.map((q, pIdx) => (
                        <circle
                          key={`pt-${idx}-${pIdx}`}
                          cx={q[0]}
                          cy={q[1]}
                          r={pc.t === 'arc' && pIdx === 1 ? 11 : 15}
                          fill="#FFFFFF"
                          stroke="#AA2E1F"
                          strokeWidth="4.5"
                        />
                      ))}
                    </g>
                  );
                })}

                {/* Turnout Junction Callouts */}
                {analysis.jns.map((j, idx) => (
                  <g key={`jn-${idx}`}>
                    <circle cx={j.pos[0]} cy={j.pos[1]} r="20" fill="#FFFFFF" stroke="#D97706" strokeWidth="5.5" />
                    <circle cx={j.pos[0]} cy={j.pos[1]} r="8" fill="#D97706" />
                    <text x={j.pos[0] + 28} y={j.pos[1] - 24} fill="#B45309" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="28">
                      TURNOUT No.{turnoutNum} {j.hand > 0 ? 'RH' : 'LH'}
                    </text>
                  </g>
                ))}

                {/* Spotted Railcars */}
                {analysis.longestSeg &&
                  (() => {
                    const gm = geomOf(analysis.longestSeg);
                    const dx = Math.cos(gm.startTh);
                    const dy = Math.sin(gm.startTh);
                    const nx = -dy * 6.5;
                    const ny = dx * 6.5;
                    const cars = [];
                    for (let i = 0; i < analysis.carsHeld; i++) {
                      const s0 = 16 + i * analysis.car.len;
                      const s1 = s0 + analysis.car.len - 5;
                      const p1: Pt = [gm.start[0] + dx * s0 + nx, gm.start[1] + dy * s0 + ny];
                      const p2: Pt = [gm.start[0] + dx * s1 + nx, gm.start[1] + dy * s1 + ny];
                      const p3: Pt = [gm.start[0] + dx * s1 - nx, gm.start[1] + dy * s1 - ny];
                      const p4: Pt = [gm.start[0] + dx * s0 - nx, gm.start[1] + dy * s0 - ny];
                      cars.push(
                        <polygon
                          key={`car-${i}`}
                          points={`${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]} ${p3[0]} ${p3[1]} ${p4[0]} ${p4[1]}`}
                          fill="#FFFFFF"
                          stroke="#0A0A09"
                          strokeWidth="2.6"
                        />
                      );
                    }
                    return cars;
                  })()}

                {/* Draft / Snap Ghost */}
                {effectiveHover && (
                  <g pointerEvents="none">
                    {activeSnap && (
                      <>
                        <circle cx={activeSnap.pt[0]} cy={activeSnap.pt[1]} r="28" fill="none" stroke="#059669" strokeWidth="5" />
                        <circle cx={activeSnap.pt[0]} cy={activeSnap.pt[1]} r="10" fill="#059669" />
                      </>
                    )}
                    {tool === 'seg' && draft.length === 1 && (
                      <line
                        x1={draft[0][0]}
                        y1={draft[0][1]}
                        x2={effectiveHover[0]}
                        y2={effectiveHover[1]}
                        stroke="#D97706"
                        strokeWidth="5"
                        strokeDasharray="16 12"
                      />
                    )}
                    {tool === 'arc' && draft.length >= 1 && (
                      <path
                        d={
                          draft.length === 1
                            ? `M${draft[0][0]} ${draft[0][1]} L${effectiveHover[0]} ${effectiveHover[1]}`
                            : 'M' + geomOf({ t: 'arc', pts: [draft[0], draft[1], effectiveHover] }).poly.map((v) => `${v[0]} ${v[1]}`).join('L')
                        }
                        fill="none"
                        stroke="#D97706"
                        strokeWidth="5"
                        strokeDasharray="16 12"
                      />
                    )}
                    {draft.map((v, i) => (
                      <circle key={`dr-${i}`} cx={v[0]} cy={v[1]} r="13" fill="#D97706" stroke="#FFFFFF" strokeWidth="3.5" />
                    ))}
                  </g>
                )}

                {/* Scale Bar */}
                <g transform={`translate(${PL_CONST.W - 600}, ${PL_CONST.H - 90})`}>
                  <line x1="0" y1="0" x2="500" y2="0" stroke="#475569" strokeWidth="5" />
                  <line x1="0" y1="-13" x2="0" y2="13" stroke="#475569" strokeWidth="5" />
                  <line x1="500" y1="-13" x2="500" y2="13" stroke="#475569" strokeWidth="5" />
                  <text x="250" y="-24" fill="#475569" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="26">
                    500 FT SCALE
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* RIGHT: Controls & Bright Readout */}
          <div className="ss-planner-sidebar">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>
                  Main Line Bearing Degree
                </label>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-red)' }}>
                  {mainDeg}°
                </span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={mainDeg}
                onChange={(e) => setMainDeg(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--color-red)' }}
              />
              <div style={{ display: 'flex', gap: '0.3rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                {[-30, -15, 0, 15, 30].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setMainDeg(deg)}
                    style={{
                      padding: '3px 8px',
                      fontSize: '0.72rem',
                      fontFamily: 'var(--font-mono)',
                      borderRadius: '4px',
                      border: mainDeg === deg ? '1px solid var(--color-red)' : '1px solid #CBD5E1',
                      backgroundColor: mainDeg === deg ? 'var(--color-red)' : '#F8FAFC',
                      color: mainDeg === deg ? '#FFFFFF' : '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="pl-car-select" style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', color: '#475569', marginBottom: '0.35rem' }}>
                Railcar Type
              </label>
              <select
                id="pl-car-select"
                className="form-control"
                value={carKey}
                onChange={(e) => setCarKey(e.target.value)}
                style={{ padding: '0.55rem 0.75rem', fontSize: '0.86rem' }}
              >
                {Object.values(CARS_CATALOG).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.name} ({c.len} ft)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>
                  Cars at Your Dock
                </label>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', fontWeight: 700, color: '#0A0A09' }}>
                  {unsureCars ? "I'm not sure" : `${wantCars} cars`}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                value={wantCars}
                disabled={unsureCars}
                onChange={(e) => {
                  setUnsureCars(false);
                  setWantCars(Number(e.target.value));
                }}
                style={{ width: '100%', accentColor: 'var(--color-red)', opacity: unsureCars ? 0.45 : 1 }}
              />
              <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => setUnsureCars(!unsureCars)}
                  style={{
                    flex: 1,
                    padding: '0.42rem 0.65rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    borderRadius: '5px',
                    border: unsureCars ? '1.5px solid var(--color-red)' : '1px solid #CBD5E1',
                    backgroundColor: unsureCars ? 'var(--color-red-light)' : '#F8FAFC',
                    color: unsureCars ? 'var(--color-red)' : '#334155',
                    cursor: 'pointer',
                  }}
                >
                  {unsureCars ? "✓ I'm not sure" : "I'm not sure"}
                </button>
                <button type="button" onClick={handleExtendStraight} className="btn btn-outline btn-sm" style={{ flex: 1, fontSize: '0.76rem' }}>
                  Fit Straight
                </button>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>
                  Dock Rotation
                </label>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', fontWeight: 600 }}>{dockRotDeg}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={dockRotDeg}
                onChange={(e) => {
                  const deg = Number(e.target.value);
                  setDockRotDeg(deg);
                  if (docks.length) {
                    const lastIdx = docks.length - 1;
                    setDocks((prev) => prev.map((d, i) => (i === lastIdx ? { ...d, rot: (deg * Math.PI) / 180 } : d)));
                  }
                }}
                style={{ width: '100%', accentColor: 'var(--color-red)', marginBottom: '0.35rem' }}
              />
              <button type="button" onClick={handleFaceDock} className="btn btn-outline btn-sm" style={{ width: '100%', fontSize: '0.78rem' }}>
                Face Dock Parallel to Track
              </button>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--color-red)',
                  cursor: 'pointer',
                }}
              >
                <SlidersHorizontal size={13} />
                {showAdvanced ? 'Hide Turnout & Radius Options' : 'Turnout Size & Curve Limits'}
              </button>

              {showAdvanced && (
                <div style={{ marginTop: '0.65rem', padding: '0.75rem', backgroundColor: '#F8FAFC', borderRadius: '6px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: '2px' }}>Turnout Size</label>
                    <select className="form-control" style={{ padding: '0.4rem', fontSize: '0.82rem' }} value={turnoutNum} onChange={(e) => setTurnoutNum(Number(e.target.value))}>
                      <option value={8}>No. 8 — Tight industrial</option>
                      <option value={9}>No. 9 — Standard industrial</option>
                      <option value={10}>No. 10 — Heavy Class I</option>
                      <option value={11}>No. 11 — Flatter high-capacity</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: '2px' }}>
                      Minimum Curve Radius ({nf(minRadius)} ft)
                    </label>
                    <input type="range" min={250} max={1200} step={25} value={minRadius} onChange={(e) => setMinRadius(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--color-red)' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: '2px' }}>Alignment Preference</label>
                    <select className="form-control" style={{ padding: '0.4rem', fontSize: '0.82rem' }} value={alignPref} onChange={(e) => setAlignPref(e.target.value as 'short' | 'straight')}>
                      <option value="short">Shortest track length</option>
                      <option value="straight">Straighter lead alignment</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Bright Readout Box */}
            <div className="ss-planner-readout-box">
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B', fontWeight: 600 }}>Est. Budget Range</span>
                <strong style={{ color: 'var(--color-red)', fontFamily: 'var(--font-mono)', fontSize: '1.05rem' }}>
                  {pieces.length ? `${usdK(analysis.lo)} – ${usdK(analysis.hi)}` : '—'}
                </strong>
              </div>
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B' }}>Total Track</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: '#0A0A09' }}>{nf(Math.round(analysis.totalFt))} ft</strong>
              </div>
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B' }}>Tightest Curve</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: '#0A0A09' }}>
                  {isFinite(analysis.tightest) ? `R${nf(Math.round(analysis.tightest))} ft` : 'None'}
                </strong>
              </div>
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B' }}>Cars Held on Spur</span>
                <strong
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: unsureCars ? '#0A0A09' : analysis.carsHeld >= wantCars ? '#059669' : '#AA2E1F',
                  }}
                >
                  {unsureCars ? `${analysis.carsHeld} cars (Flexible)` : `${analysis.carsHeld} of ${wantCars}`}
                </strong>
              </div>
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B' }}>Mainline Connection</span>
                <strong
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: analysis.jns.some((j) => j.on === 'main') ? '#059669' : '#D97706',
                  }}
                >
                  {analysis.jns.some((j) => j.on === 'main') ? `Yes (${analysis.jns.length} turnout)` : 'Use Snap It Together'}
                </strong>
              </div>
            </div>

            {snapMessage && (
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', padding: '0.65rem 0.8rem', borderRadius: '6px', backgroundColor: 'var(--color-emerald-subtle)', border: '1px solid var(--color-emerald-border)', fontSize: '0.78rem', color: '#065F46' }}>
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{snapMessage}</span>
              </div>
            )}
            {snapError && (
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', padding: '0.65rem 0.8rem', borderRadius: '6px', backgroundColor: 'var(--color-red-light)', border: '1px solid var(--color-red-border)', fontSize: '0.78rem', color: 'var(--color-red)' }}>
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{snapError}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button type="button" onClick={() => onSyncCostCalculator(buildSyncState())} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                <ArrowDown size={15} />
                Sync Layout to Cost Calculator
              </button>
              <button type="button" onClick={() => onSendLayoutToForm(buildSyncState())} className="btn btn-outline" style={{ width: '100%', justifyContent: 'center', fontSize: '0.84rem' }}>
                Send Layout With My Request
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
