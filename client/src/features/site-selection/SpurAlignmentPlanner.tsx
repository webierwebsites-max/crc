import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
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
  GitBranch,
  Minus,
  Move,
  Square,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { CARS_CATALOG } from './siteSelectionData';
import {
  type Pt,
  type DockRect,
  type SplineNode,
  type SplineSeg,
  type SplineSnapHit,
  PL_CONST,
  dist2,
  nrm,
  mainAxis,
  bearingRad,
  evaluateSplineGraph,
  nearestSplineSnap,
  nearestSegOnGraph,
  buildParallelSpurPreset,
  isPointOnMainline,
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

interface PlannerSnapshot {
  nodes: SplineNode[];
  segs: SplineSeg[];
  docks: DockRect[];
}

type PlannerTool = 'spline' | 'straighten' | 'move' | 'dock';

export const SpurAlignmentPlanner: React.FC<SpurAlignmentPlannerProps> = ({
  activeSite,
  onClearSite,
  onSyncCostCalculator,
  onSendLayoutToForm,
}) => {
  const { cms } = useCms();

  const initialPreset = useMemo(
    () => buildParallelSpurPreset({ mainDeg: 0, carKey: 'box50', wantCars: 8, doubleEnded: false }),
    []
  );

  const [tool, setTool] = useState<PlannerTool>('spline');
  const [docks, setDocks] = useState<DockRect[]>([initialPreset.dock]);
  const [nodes, setNodes] = useState<SplineNode[]>(initialPreset.nodes);
  const [segs, setSegs] = useState<SplineSeg[]>(initialPreset.segs);
  const [undoStack, setUndoStack] = useState<PlannerSnapshot[]>([]);

  const [draftStart, setDraftStart] = useState<{ pt: Pt; snap: SplineSnapHit | null } | null>(null);
  const [dockDraft, setDockDraft] = useState<DockRect | null>(null);
  const [hoverPt, setHoverPt] = useState<Pt | null>(null);
  const [hoveredSegId, setHoveredSegId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);

  const [mobileDrawMode, setMobileDrawMode] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  const [mainDeg, setMainDeg] = useState<number>(0);
  const [minRadius, setMinRadius] = useState<number>(400);
  const [turnoutNum, setTurnoutNum] = useState<number>(9);
  const [dockRotDeg, setDockRotDeg] = useState<number>(0);

  const [carKey, setCarKey] = useState<string>('box50');
  const [wantCars, setWantCars] = useState<number>(8);
  const [unsureCars, setUnsureCars] = useState<boolean>(false);

  const nextIdRef = useRef<number>(100);
  const genId = (prefix: string) => `${prefix}-${++nextIdRef.current}`;

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    kind: 'dock' | 'node' | 'spline' | null;
    startPt?: Pt;
    nodeId?: string;
    startSnap?: SplineSnapHit | null;
    moved: number;
    snapshotSaved?: boolean;
  }>({ kind: null, moved: 0 });

  useEffect(() => {
    if (!activeSite) return;
    const deg = activeSite.detectedBearingDeg != null ? activeSite.detectedBearingDeg : 0;
    setMainDeg(deg);
    const aligned = buildParallelSpurPreset({
      mainDeg: deg,
      carKey,
      wantCars: unsureCars ? 8 : wantCars,
      doubleEnded: false,
    });
    setNodes(aligned.nodes);
    setSegs(aligned.segs);
    setDocks([aligned.dock]);
    setDockRotDeg(Math.round(((aligned.dock.rot || 0) * 180) / Math.PI));
    setDraftStart(null);
    setStatusMsg(`Mainline angled to ${deg}° for ${activeSite.name}. Pull splines or tie back into the mainline.`);
  }, [activeSite]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDraftStart(null);
        dragRef.current = { kind: null, moved: 0 };
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pushUndo = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-24), { nodes, segs, docks }]);
  }, [nodes, segs, docks]);

  const evalGraph = useMemo(
    () => evaluateSplineGraph(nodes, segs, mainDeg, turnoutNum),
    [nodes, segs, mainDeg, turnoutNum]
  );

  const analysis = useMemo(() => {
    const car = CARS_CATALOG[carKey] || CARS_CATALOG.box50;
    const { segments, junctions, totalFt, curveFt, straightFt, tightestR, longestStraight } = evalGraph;
    const carsHeld = longestStraight ? Math.max(0, Math.floor((longestStraight.len - 30) / car.len)) : 0;

    const cRates = cms.siteSelection?.trackCostConstants;
    const newLo = cRates?.newLo ?? 190;
    const newHi = cRates?.newHi ?? 340;
    const turnLo = cRates?.turnLo ?? 115000;
    const turnHi = cRates?.turnHi ?? 235000;
    const derailLo = cRates?.derailLo ?? 9000;
    const derailHi = cRates?.derailHi ?? 22000;
    const soft = cRates?.soft ?? 0.14;

    const earth = 1.25;
    const trkLo = totalFt * newLo * earth;
    const trkHi = totalFt * newHi * earth;
    const prem = curveFt * 22 * earth;
    const turnoutCnt = junctions.length;
    const lo = (trkLo + prem * 0.6 + turnoutCnt * (turnLo + derailLo)) * (1 + soft);
    const hi = (trkHi + prem * 1.4 + turnoutCnt * (turnHi + derailHi)) * (1 + soft);

    const hasMainConn = junctions.some((j) => j.on === 'main');
    const isTieBack = junctions.filter((j) => j.on === 'main').length >= 2;

    const summaryText = [
      `Conceptual Spline Layout (${activeSite ? activeSite.name : 'Custom Facility'}):`,
      `- Mainline bearing: ${mainDeg}°`,
      `- Total track: ~${nf(Math.round(totalFt))} ft (${turnoutCnt} No.${turnoutNum} turnout${turnoutCnt === 1 ? '' : 's'}${isTieBack ? ', double-ended tie-back' : ''})`,
      `- Straight / curved: ${nf(Math.round(straightFt))} ft tangent / ${nf(Math.round(curveFt))} ft curved`,
      `- Design car: ${car.name} (${unsureCars ? "Qty: I'm not sure — flexible sizing" : `${carsHeld} cars spotted on siding`})`,
      docks.length ? `- Loading dock: ${nf(Math.round(docks[0].w))} x ${nf(Math.round(docks[0].h))} ft` : '- No dock placed',
    ].join('\n');

    return {
      car,
      segments,
      junctions,
      totalFt,
      curveFt,
      straightFt,
      tightestR,
      longestStraight,
      carsHeld,
      lo,
      hi,
      hasMainConn,
      isTieBack,
      summaryText,
    };
  }, [evalGraph, carKey, turnoutNum, mainDeg, docks, unsureCars, activeSite, cms.siteSelection?.trackCostConstants]);

  const toSvgCoords = (clientX: number, clientY: number): Pt => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [((clientX - rect.left) / rect.width) * PL_CONST.W, ((clientY - rect.top) / rect.height) * PL_CONST.H];
  };

  /**
   * Resolves a node at `pt` using `snapHit`: reuses existing node, splits segment cleanly for middle turnout,
   * or creates a fresh spline node (supporting mainline branching and tie-back connections).
   */
  const commitSplineConnection = (
    startPt: Pt,
    startSnap: SplineSnapHit | null,
    endPt: Pt,
    endSnap: SplineSnapHit | null
  ) => {
    if (dist2(startPt, endPt) < 40) return;
    pushUndo();

    let workingNodes = [...nodes];
    let workingSegs = [...segs];

    const resolveEndpoint = (pt: Pt, snap: SplineSnapHit | null): string => {
      if (snap?.kind === 'node' && snap.nodeId && workingNodes.some((n) => n.id === snap.nodeId)) {
        return snap.nodeId;
      }

      if (snap?.kind === 'seg' && snap.segId) {
        const segIdx = workingSegs.findIndex((s) => s.id === snap.segId);
        if (segIdx !== -1) {
          const orig = workingSegs[segIdx];
          const junctionNode: SplineNode = { id: genId('n'), pt: snap.pt };
          workingNodes.push(junctionNode);
          workingSegs.splice(
            segIdx,
            1,
            { id: genId('s'), aId: orig.aId, bId: junctionNode.id, straight: orig.straight },
            { id: genId('s'), aId: junctionNode.id, bId: orig.bId, straight: orig.straight }
          );
          return junctionNode.id;
        }
      }

      const fresh: SplineNode = { id: genId('n'), pt: snap ? snap.pt : pt };
      workingNodes.push(fresh);
      return fresh.id;
    };

    const aId = resolveEndpoint(startPt, startSnap);
    const bId = resolveEndpoint(endPt, endSnap);
    if (aId === bId) return;

    workingSegs.push({
      id: genId('s'),
      aId,
      bId,
      straight: false,
    });

    setNodes(workingNodes);
    setSegs(workingSegs);
    setStatusErr(null);

    const branchedFromMid = startSnap?.kind === 'seg' || startSnap?.kind === 'main';
    const tiedBack = endSnap?.kind === 'main' || endSnap?.kind === 'seg' || endSnap?.kind === 'node';
    if (tiedBack && endSnap?.kind === 'main') {
      setStatusMsg('Spur tied back into the main line (double-ended turnout connected).');
    } else if (branchedFromMid) {
      setStatusMsg('Turnout branch created — pull from the open end to extend, or use Straighten on loading track.');
    } else {
      setStatusMsg('Spline segment placed and released.');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType === 'touch';
    if (isTouch && !mobileDrawMode) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);

    const q = toSvgCoords(e.clientX, e.clientY);
    setStatusErr(null);

    if (tool === 'dock') {
      dragRef.current = { kind: 'dock', startPt: q, moved: 0 };
      setDockDraft({ x: q[0], y: q[1], w: 0, h: 0, rot: (dockRotDeg * Math.PI) / 180 });
      return;
    }

    if (tool === 'straighten') {
      const hitSeg = nearestSegOnGraph(q, evalGraph.segments, isTouch ? 110 : 75);
      if (hitSeg) {
        pushUndo();
        const nextStraight = !hitSeg.seg.seg.straight;
        setSegs((prev) =>
          prev.map((s) => (s.id === hitSeg.seg.seg.id ? { ...s, straight: nextStraight } : s))
        );
        setStatusMsg(
          nextStraight
            ? `Segment locked straight (${nf(Math.round(hitSeg.seg.len))} ft tangent). Adjacent curves smoothly adapted.`
            : 'Segment unlocked to smooth curve spline.'
        );
      } else {
        setStatusErr('Click directly on a red track segment to toggle Straighten.');
      }
      return;
    }

    if (tool === 'move') {
      const hit = nearestSplineSnap(q, mainDeg, nodes, evalGraph.segments, { touch: isTouch });
      if (hit?.kind === 'node' && hit.nodeId) {
        dragRef.current = {
          kind: 'node',
          nodeId: hit.nodeId,
          startPt: q,
          moved: 0,
          snapshotSaved: false,
        };
      }
      return;
    }

    // Default Tool: TRAINZ SPLINE TRACK (supports both Click-Drag-Disconnect & Tap-Tap-Disconnect)
    const snap = nearestSplineSnap(q, mainDeg, nodes, evalGraph.segments, {
      skipNodeId: draftStart?.snap?.nodeId,
      touch: isTouch,
    });
    const resolvedPt = snap ? snap.pt : q;

    if (draftStart) {
      // Completing 2nd tap in tap-tap mode -> create segment and cleanly disconnect
      commitSplineConnection(draftStart.pt, draftStart.snap, resolvedPt, snap);
      setDraftStart(null);
      dragRef.current = { kind: null, moved: 0 };
      return;
    }

    dragRef.current = {
      kind: 'spline',
      startPt: resolvedPt,
      startSnap: snap,
      moved: 0,
    };
    setHoverPt(resolvedPt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType === 'touch';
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

    if (dragRef.current.kind === 'node' && dragRef.current.nodeId) {
      const moveDist = dragRef.current.startPt ? dist2(dragRef.current.startPt, q) : 0;
      dragRef.current.moved = Math.max(dragRef.current.moved, moveDist);
      if (!dragRef.current.snapshotSaved && dragRef.current.moved > 18) {
        pushUndo();
        dragRef.current.snapshotSaved = true;
      }
      const movingId = dragRef.current.nodeId;
      const snap = nearestSplineSnap(q, mainDeg, [], [], { touch: isTouch });
      const nextPt = snap?.kind === 'main' ? snap.pt : q;

      setNodes((prev) => prev.map((n) => (n.id === movingId ? { ...n, pt: nextPt } : n)));
      return;
    }

    if (dragRef.current.kind === 'spline' && dragRef.current.startPt) {
      dragRef.current.moved = Math.max(dragRef.current.moved, dist2(dragRef.current.startPt, q));
    }

    setHoverPt(q);

    if (tool === 'straighten') {
      const hitSeg = nearestSegOnGraph(q, evalGraph.segments, isTouch ? 110 : 75);
      setHoveredSegId(hitSeg ? hitSeg.seg.seg.id : null);
      setHoveredNodeId(null);
    } else if (tool === 'move') {
      const hitNode = nearestSplineSnap(q, mainDeg, nodes, [], { touch: isTouch });
      setHoveredNodeId(hitNode?.kind === 'node' && hitNode.nodeId ? hitNode.nodeId : null);
      setHoveredSegId(null);
    } else {
      setHoveredSegId(null);
      const hitNode = nearestSplineSnap(q, mainDeg, nodes, evalGraph.segments, { touch: isTouch });
      setHoveredNodeId(hitNode?.kind === 'node' && hitNode.nodeId ? hitNode.nodeId : null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const isTouch = e.pointerType === 'touch';

    if (dragRef.current.kind === 'dock' && dockDraft && dockDraft.w > 60 && dockDraft.h > 40) {
      pushUndo();
      setDocks([dockDraft]);
      setStatusMsg('Loading dock placed. Pull a spline track alongside it and Straighten that segment.');
    }

    if (dragRef.current.kind === 'spline' && dragRef.current.startPt) {
      const q = toSvgCoords(e.clientX, e.clientY);
      const dragDist = dist2(dragRef.current.startPt, q);
      if (dragDist >= 55) {
        // Complete drag-and-release spline -> create track and immediately disconnect!
        const endSnap = nearestSplineSnap(q, mainDeg, nodes, evalGraph.segments, {
          skipNodeId: dragRef.current.startSnap?.nodeId,
          touch: isTouch,
        });
        commitSplineConnection(
          dragRef.current.startPt,
          dragRef.current.startSnap || null,
          endSnap ? endSnap.pt : q,
          endSnap
        );
        setDraftStart(null);
      } else {
        // Short click -> enter 2-click preview mode (next click completes & disconnects)
        setDraftStart({
          pt: dragRef.current.startPt,
          snap: dragRef.current.startSnap || null,
        });
      }
    }

    setDockDraft(null);
    dragRef.current = { kind: null, moved: 0 };
  };

  const handleUndo = () => {
    if (draftStart) {
      setDraftStart(null);
      return;
    }
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setNodes(prev.nodes);
    setSegs(prev.segs);
    setDocks(prev.docks);
    setStatusMsg('Undid last change.');
    setStatusErr(null);
  };

  const handleLoadPreset = (doubleEnded: boolean) => {
    pushUndo();
    setDraftStart(null);
    setStatusErr(null);
    const preset = buildParallelSpurPreset({
      dock: docks[0],
      mainDeg,
      carKey,
      wantCars: unsureCars ? 8 : wantCars,
      doubleEnded,
    });
    setNodes(preset.nodes);
    setSegs(preset.segs);
    setDocks([preset.dock]);
    const rotDeg = Math.round(((preset.dock.rot || 0) * 180) / Math.PI);
    setDockRotDeg(Math.max(-180, Math.min(180, rotDeg)));
    setStatusMsg(
      doubleEnded
        ? 'Loaded double-ended siding tied back into the main line at both ends.'
        : 'Loaded tight parallel branch spur alongside the loading dock (no horseshoe loop).'
    );
  };

  const handleFaceDock = () => {
    if (!docks.length) return setStatusErr('Place a loading dock first.');
    const targetSeg = evalGraph.longestStraight || evalGraph.segments[0];
    if (!targetSeg) return setStatusErr('Draw a track segment first.');
    pushUndo();
    const th = targetSeg.startTh;
    const dk = docks[0];
    const newRot = dk.w >= dk.h ? th : th - Math.PI / 2;
    const deg = Math.round((nrm(newRot) * 180) / Math.PI);
    setDockRotDeg(Math.max(-180, Math.min(180, deg)));
    setDocks([{ ...dk, rot: newRot }]);
    setStatusErr(null);
    setStatusMsg('Dock rotated parallel to the spotting track.');
  };

  const handleFitStraightToCars = () => {
    if (!evalGraph.longestStraight) {
      return setStatusErr('Use the Straighten tool on a track segment beside your dock first.');
    }
    const targetCars = unsureCars ? 8 : wantCars;
    const need = targetCars * analysis.car.len + 36;
    const seg = evalGraph.longestStraight.seg;
    const aNode = nodes.find((n) => n.id === seg.aId);
    const bNode = nodes.find((n) => n.id === seg.bId);
    if (!aNode || !bNode) return;

    pushUndo();
    const th = bearingRad(aNode.pt, bNode.pt);
    const newB: Pt = [aNode.pt[0] + Math.cos(th) * need, aNode.pt[1] + Math.sin(th) * need];
    setNodes((prev) => prev.map((n) => (n.id === bNode.id ? { ...n, pt: newB } : n)));
    setStatusErr(null);
    setStatusMsg(`Extended straightened siding to hold ${targetCars} cars (${nf(Math.round(need))} ft).`);
  };

  const buildSyncState = (): PlannerSyncState => ({
    totalTrackFt: Math.max(200, Math.round(analysis.totalFt / 25) * 25),
    turnoutsCount: Math.max(analysis.junctions.length, segs.length > 0 ? 1 : 0),
    carKey,
    carsHeld: analysis.carsHeld,
    unsureCars,
    summaryText: analysis.summaryText,
  });

  const m = mainAxis(mainDeg);
  const mA: Pt = [m.cx - m.ux * 2100, m.cy - m.uy * 2100];
  const mB: Pt = [m.cx + m.ux * 2100, m.cy + m.uy * 2100];

  const activeStart = draftStart || (dragRef.current.kind === 'spline' && dragRef.current.startPt ? { pt: dragRef.current.startPt, snap: dragRef.current.startSnap || null } : null);
  const hoverSnap =
    tool === 'spline' && hoverPt
      ? nearestSplineSnap(hoverPt, mainDeg, nodes, evalGraph.segments, {
          skipNodeId: activeStart?.snap?.nodeId,
        })
      : null;
  const effectiveHover = hoverSnap ? hoverSnap.pt : hoverPt;

  const toolInstruction = (() => {
    if (tool === 'straighten') return 'STRAIGHTEN: CLICK ANY TRACK SEGMENT TO LOCK STRAIGHT OR UNLOCK CURVE';
    if (tool === 'move') return 'MOVE NODE: DRAG ANY SPLINE CIRCLE TO RESHAPE CURVES IN REAL TIME';
    if (tool === 'dock') return 'DOCK TOOL: DRAG RECTANGLE TO PLACE LOADING DOCK';
    if (activeStart) return 'DRAG OR CLICK END POINT (SNAP TO MAINLINE TO TIE BACK, ESC TO CANCEL)';
    return 'SPLINE TRACK: CLICK & DRAG TO DRAW (RELEASES CLEANLY) • CLICK MIDDLE TO BRANCH TURNOUT • CLICK END TO EXTEND';
  })();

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
          {cms.siteSelection?.stepsCopy?.step2Eyebrow || 'Step 2 • Spline Spur Alignment Planner'}
        </span>
        <h2 style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2rem)', margin: '0 0 0.5rem 0', color: '#0A0A09' }}>
          {cms.siteSelection?.stepsCopy?.step2Title || 'Pull Spline Track & Straighten Loading Runs'}
        </h2>
        <p style={{ fontSize: '0.96rem', color: '#475569', maxWidth: '760px', margin: 0 }}>
          Click and drag smooth spline segments right off the mainline, click any track middle to branch a turnout, pull back onto the mainline to tie in a loop, and click <strong>Straighten</strong> on sections that need dead-straight dock spotting.
        </p>
      </div>

      {/* 4 How-To Steps */}
      <div className="ss-howto-grid">
        <div className="ss-howto-card">
          <span className="ss-howto-num">1</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Click &amp; Drag Splines</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Draw a track section &amp; release cleanly. Click an end circle to extend with smooth curvature.</span>
          </div>
        </div>
        <div className="ss-howto-card">
          <span className="ss-howto-num">2</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Branch &amp; Tie-Back</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Click the mainline or middle of a track to split a turnout; connect the far end back onto mainline.</span>
          </div>
        </div>
        <div className="ss-howto-card">
          <span className="ss-howto-num">3</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Straighten Segments</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Select Straighten and click any dockside segment to lock it dead straight while adjacent curves adapt.</span>
          </div>
        </div>
        <div className="ss-howto-card">
          <span className="ss-howto-num">4</span>
          <div>
            <strong style={{ fontSize: '0.88rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>Reshape &amp; Estimate</strong>
            <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>Use Move Node to fine-tune curves live. Length, turnouts &amp; car spots sync straight to Step 3.</span>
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
              SPLINE TRACK &amp; SIDING WORKSPACE
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => handleLoadPreset(false)} className="ss-pl-tool-btn">
              Auto Parallel Spur
            </button>
            <button type="button" onClick={() => handleLoadPreset(true)} className="ss-pl-tool-btn">
              Tie-Back Siding Loop
            </button>
          </div>
        </div>

        {/* Body Split */}
        <div className="ss-planner-body">
          {/* LEFT: Toolbar + Bright Drafting Canvas */}
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div className="ss-planner-toolbar">
              <button
                type="button"
                className={`ss-pl-tool-btn ${tool === 'spline' ? 'active' : ''}`}
                onClick={() => {
                  setTool('spline');
                  setDraftStart(null);
                }}
              >
                <GitBranch size={14} />
                Spline Track
              </button>
              <button
                type="button"
                className={`ss-pl-tool-btn ${tool === 'straighten' ? 'active' : ''}`}
                onClick={() => {
                  setTool('straighten');
                  setDraftStart(null);
                }}
              >
                <Minus size={14} />
                Straighten
              </button>
              <button
                type="button"
                className={`ss-pl-tool-btn ${tool === 'move' ? 'active' : ''}`}
                onClick={() => {
                  setTool('move');
                  setDraftStart(null);
                }}
              >
                <Move size={14} />
                Move Node
              </button>
              <button
                type="button"
                className={`ss-pl-tool-btn ${tool === 'dock' ? 'active' : ''}`}
                onClick={() => {
                  setTool('dock');
                  setDraftStart(null);
                }}
              >
                <Square size={14} />
                Dock
              </button>

              <span style={{ flex: 1 }} />

              <button type="button" className="ss-pl-tool-btn" onClick={handleUndo}>
                <Undo2 size={14} />
                Undo
              </button>
              <button
                type="button"
                className="ss-pl-tool-btn"
                onClick={() => {
                  pushUndo();
                  setNodes([]);
                  setSegs([]);
                  setDocks([]);
                  setDraftStart(null);
                  setStatusMsg('Canvas cleared. Click & drag from the main line to pull a new spline.');
                  setStatusErr(null);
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
                padding: '0.48rem 0.9rem',
                borderBottom: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
                fontSize: '0.72rem',
                fontFamily: 'var(--font-mono)',
              }}
            >
              <span>{toolInstruction}</span>

              <button
                type="button"
                onClick={() => setMobileDrawMode(!mobileDrawMode)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 9px',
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
              style={{ cursor: tool === 'move' ? 'grab' : tool === 'straighten' ? 'pointer' : 'crosshair' }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => {
                setHoverPt(null);
                setHoveredSegId(null);
                setHoveredNodeId(null);
              }}
            >
              <svg viewBox={`0 0 ${PL_CONST.W} ${PL_CONST.H}`} role="img" aria-label="Interactive Trainz-style spline rail alignment canvas">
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
                {(dockDraft ? [dockDraft] : docks).map((dk, idx) => {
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

                {/* Spline Track Segments */}
                {evalGraph.segments.map((ev) => {
                  const d = 'M' + ev.poly.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L');
                  const isStraight = ev.seg.straight;
                  const isHovered = hoveredSegId === ev.seg.id;
                  const tightWarning = !isStraight && isFinite(ev.R) && ev.R < minRadius;
                  const lab = isStraight
                    ? `${nf(Math.round(ev.len))} FT • STRAIGHT`
                    : `${nf(Math.round(ev.len))} FT${isFinite(ev.R) ? ` • R${nf(Math.round(ev.R))}` : ''}`;

                  return (
                    <g key={ev.seg.id}>
                      {/* Halo */}
                      <path
                        d={d}
                        stroke={isHovered ? '#D1FAE5' : isStraight ? '#ECFDF5' : '#FDF3F2'}
                        strokeWidth={isHovered ? 24 : 15}
                        fill="none"
                        strokeLinecap="round"
                      />
                      {/* Primary Rail Spine */}
                      <path
                        d={d}
                        stroke={isHovered ? '#059669' : tightWarning ? '#D97706' : '#AA2E1F'}
                        strokeWidth={isHovered ? 8 : 6}
                        fill="none"
                        strokeLinecap="round"
                      />
                      {/* Length / Straight Callout Pill */}
                      <rect
                        x={ev.mid[0] - 10}
                        y={ev.mid[1] - 48}
                        width={lab.length * 14 + 26}
                        height="36"
                        rx="6"
                        fill="#FFFFFF"
                        stroke={isHovered || isStraight ? '#059669' : tightWarning ? '#D97706' : '#AA2E1F'}
                        strokeWidth="2.2"
                      />
                      <text x={ev.mid[0] + 4} y={ev.mid[1] - 22} fill="#0A0A09" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="22">
                        {lab}
                      </text>
                    </g>
                  );
                })}

                {/* Spotted Railcars on Longest Straight Loading Track */}
                {evalGraph.longestStraight &&
                  (() => {
                    const gm = evalGraph.longestStraight;
                    const dx = Math.cos(gm.startTh);
                    const dy = Math.sin(gm.startTh);
                    const nx = -dy * 6.8;
                    const ny = dx * 6.8;
                    const cars = [];
                    for (let i = 0; i < analysis.carsHeld; i++) {
                      const s0 = 16 + i * analysis.car.len;
                      const s1 = s0 + analysis.car.len - 5;
                      const p1: Pt = [gm.a[0] + dx * s0 + nx, gm.a[1] + dy * s0 + ny];
                      const p2: Pt = [gm.a[0] + dx * s1 + nx, gm.a[1] + dy * s1 + ny];
                      const p3: Pt = [gm.a[0] + dx * s1 - nx, gm.a[1] + dy * s1 - ny];
                      const p4: Pt = [gm.a[0] + dx * s0 - nx, gm.a[1] + dy * s0 - ny];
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

                {/* Spline Nodes (Trainz Circles) */}
                {nodes.map((node) => {
                  const isHov = hoveredNodeId === node.id;
                  const onMain = isPointOnMainline(node.pt, mainDeg, 24);
                  return (
                    <circle
                      key={node.id}
                      cx={node.pt[0]}
                      cy={node.pt[1]}
                      r={isHov ? 20 : 15}
                      fill="#FFFFFF"
                      stroke={onMain ? '#D97706' : isHov ? '#059669' : '#AA2E1F'}
                      strokeWidth={isHov ? 6 : 4.5}
                    />
                  );
                })}

                {/* Turnout Junction Callouts */}
                {evalGraph.junctions.map((j, idx) => (
                  <g key={`jn-${j.nodeId}-${idx}`} pointerEvents="none">
                    <circle cx={j.pos[0]} cy={j.pos[1]} r="21" fill="#FFFFFF" stroke="#D97706" strokeWidth="5.5" />
                    <circle cx={j.pos[0]} cy={j.pos[1]} r="8" fill="#D97706" />
                    <text x={j.pos[0] + 28} y={j.pos[1] - 24} fill="#B45309" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="26">
                      {j.on === 'main' ? `TURNOUT No.${turnoutNum} ${j.hand > 0 ? 'RH' : 'LH'}` : `BRANCH TURNOUT`}
                    </text>
                  </g>
                ))}

                {/* Live Spline Draft & Snap Indicators */}
                {effectiveHover && (
                  <g pointerEvents="none">
                    {hoverSnap && (
                      <>
                        <circle cx={hoverSnap.pt[0]} cy={hoverSnap.pt[1]} r="28" fill="none" stroke="#059669" strokeWidth="5" />
                        <circle cx={hoverSnap.pt[0]} cy={hoverSnap.pt[1]} r="10" fill="#059669" />
                        <text x={hoverSnap.pt[0] + 34} y={hoverSnap.pt[1] + 8} fill="#059669" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="24">
                          {hoverSnap.kind === 'main'
                            ? activeStart
                              ? 'TIE BACK TO MAIN LINE'
                              : 'BRANCH FROM MAIN LINE'
                            : hoverSnap.kind === 'seg'
                            ? activeStart
                              ? 'TIE INTO TRACK'
                              : 'SPLIT TURNOUT HERE'
                            : activeStart
                            ? 'CONNECT TO NODE'
                            : 'EXTEND FROM NODE'}
                        </text>
                      </>
                    )}

                    {activeStart && dist2(activeStart.pt, effectiveHover) > 25 && (
                      <>
                        {(() => {
                          const previewNodes: SplineNode[] = [...nodes];
                          if (!activeStart.snap || activeStart.snap.kind === 'main') {
                            previewNodes.push({ id: '__pA', pt: activeStart.pt });
                          }
                          const aId = activeStart.snap?.kind === 'node' && activeStart.snap.nodeId ? activeStart.snap.nodeId : '__pA';
                          const pSegId = '__pSeg';
                          let previewSegs: SplineSeg[] = [...segs];

                          if (activeStart.snap?.kind === 'seg' && activeStart.snap.segId) {
                            previewNodes.push({ id: '__pA', pt: activeStart.pt });
                          }
                          if (!hoverSnap || hoverSnap.kind !== 'node' || !hoverSnap.nodeId) {
                            previewNodes.push({ id: '__pB', pt: effectiveHover });
                          }
                          const bId = hoverSnap?.kind === 'node' && hoverSnap.nodeId ? hoverSnap.nodeId : '__pB';
                          previewSegs.push({ id: pSegId, aId, bId, straight: false });

                          const previewEval = evaluateSplineGraph(previewNodes, previewSegs, mainDeg, turnoutNum);
                          const ev = previewEval.segments.find((s) => s.seg.id === pSegId);
                          if (!ev) return null;
                          const pd = 'M' + ev.poly.map((v) => `${v[0].toFixed(1)} ${v[1].toFixed(1)}`).join('L');
                          return (
                            <path
                              d={pd}
                              fill="none"
                              stroke="#D97706"
                              strokeWidth="5.5"
                              strokeDasharray="16 10"
                              strokeLinecap="round"
                            />
                          );
                        })()}
                        <circle cx={activeStart.pt[0]} cy={activeStart.pt[1]} r="15" fill="#D97706" stroke="#FFFFFF" strokeWidth="4" />
                      </>
                    )}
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
                <button type="button" onClick={handleFitStraightToCars} className="btn btn-outline btn-sm" style={{ flex: 1, fontSize: '0.76rem' }}>
                  Size Straight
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
                    setDocks((prev) => prev.map((d, i) => (i === 0 ? { ...d, rot: (deg * Math.PI) / 180 } : d)));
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
                      Minimum Curve Warning ({nf(minRadius)} ft)
                    </label>
                    <input type="range" min={250} max={1200} step={25} value={minRadius} onChange={(e) => setMinRadius(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--color-red)' }} />
                  </div>
                </div>
              )}
            </div>

            {/* Bright Readout Box */}
            <div className="ss-planner-readout-box">
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B', fontWeight: 600 }}>Est. Budget Range</span>
                <strong style={{ color: 'var(--color-red)', fontFamily: 'var(--font-mono)', fontSize: '1.05rem' }}>
                  {segs.length ? `${usdK(analysis.lo)} – ${usdK(analysis.hi)}` : '—'}
                </strong>
              </div>
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B' }}>Total Track</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: '#0A0A09' }}>{nf(Math.round(analysis.totalFt))} ft</strong>
              </div>
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B' }}>Tightest Curve</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: isFinite(analysis.tightestR) && analysis.tightestR < minRadius ? '#D97706' : '#0A0A09' }}>
                  {isFinite(analysis.tightestR) ? `R${nf(Math.round(analysis.tightestR))} ft` : 'Straight / None'}
                </strong>
              </div>
              <div className="ss-pl-readout-row">
                <span style={{ color: '#64748B' }}>Cars Held (Straight)</span>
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
                <span style={{ color: '#64748B' }}>Mainline Turnouts</span>
                <strong
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: analysis.hasMainConn ? '#059669' : '#D97706',
                  }}
                >
                  {analysis.hasMainConn
                    ? analysis.isTieBack
                      ? `Tie-Back (${analysis.junctions.length} turnouts)`
                      : `Connected (${analysis.junctions.length} turnout${analysis.junctions.length > 1 ? 's' : ''})`
                    : 'Snap branch to Mainline'}
                </strong>
              </div>
            </div>

            {statusMsg && (
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', padding: '0.65rem 0.8rem', borderRadius: '6px', backgroundColor: 'var(--color-emerald-subtle)', border: '1px solid var(--color-emerald-border)', fontSize: '0.78rem', color: '#065F46' }}>
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{statusMsg}</span>
              </div>
            )}
            {statusErr && (
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', padding: '0.65rem 0.8rem', borderRadius: '6px', backgroundColor: 'var(--color-red-light)', border: '1px solid var(--color-red-border)', fontSize: '0.78rem', color: 'var(--color-red)' }}>
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{statusErr}</span>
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
