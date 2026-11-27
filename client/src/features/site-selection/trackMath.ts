import { CARS_CATALOG, TRACK_COST_CONSTANTS, type SampleProperty } from './siteSelectionData';

export type Pt = [number, number];

export interface DockRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
}

export interface TrackPiece {
  t: 'seg' | 'arc';
  pts: Pt[];
}

export interface DetectedRailLine {
  id: number;
  name: string;
  operator?: string;
  railwayType: string;
  coords: Pt[]; // [lng, lat]
}

export const PL_CONST = {
  W: 3600,
  H: 2000,
  turnoutLead: 90,
  clearSep: 13.5,
  mainY: 420,
  margin: 60,
};

export const TAU2 = Math.PI * 2;
export const m2pi = (a: number) => ((a % TAU2) + TAU2) % TAU2;
export const nrm = (a: number) => {
  let v = a;
  while (v < -Math.PI) v += TAU2;
  while (v > Math.PI) v -= TAU2;
  return v;
};

export const bearingRad = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0]);
export const dist2 = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export const nf = (n: number) => Math.round(n).toLocaleString();
export const usdK = (n: number) => (Math.abs(n) >= 1000 ? `$${nf(n / 1000)}k` : `$${nf(n)}`);
export const capOf = (ft: number, carKey = 'box50') => {
  const c = CARS_CATALOG[carKey] || CARS_CATALOG.box50;
  return Math.max(0, Math.floor((ft - 60) / c.len));
};

/* ── Web Mercator & Geodesic Math ── */
export const TILE_SIZE = 256;
export const worldPx = (z: number) => TILE_SIZE * Math.pow(2, z);

export function projectMercator(lon: number, lat: number, z: number): Pt {
  const w = worldPx(z);
  const s = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return [((lon + 180) / 360) * w, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * w];
}

export function unprojectMercator(x: number, y: number, z: number): Pt {
  const w = worldPx(z);
  const lon = (x / w) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / w;
  return [lon, (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))];
}

const R_EARTH_FT = 20902231;
export function haversineFt(a: Pt, b: Pt): number {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r;
  const dLon = (b[0] - a[0]) * r;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h = s1 * s1 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * s2 * s2;
  return 2 * R_EARTH_FT * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function pathFt(pts: Pt[]): number {
  let t = 0;
  for (let i = 1; i < pts.length; i++) t += haversineFt(pts[i - 1], pts[i]);
  return t;
}

export function segDistM(lon: number, lat: number, lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371008.8;
  const rad = Math.PI / 180;
  const cosLat = Math.cos(lat * rad);
  const X = (l: number) => (l - lon) * rad * R * cosLat;
  const Y = (l: number) => (l - lat) * rad * R;
  const ax = X(lon1),
    ay = Y(lat1),
    bx = X(lon2),
    by = Y(lat2);
  const dx = bx - ax,
    dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(ax, ay);
  let t = -(ax * dx + ay * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

export function pointToPathFt(p: Pt, path: Pt[]): number | null {
  if (path.length < 2) return path.length ? haversineFt(p, path[0]) : null;
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    best = Math.min(best, segDistM(p[0], p[1], path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]) * 3.280839895);
  }
  return best;
}

export function ringFt(centre: Pt, ft: number): Pt[] {
  const pts: Pt[] = [];
  const latFt = 364800;
  const lonFt = 364800 * Math.cos((centre[1] * Math.PI) / 180);
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    pts.push([centre[0] + (Math.cos(a) * ft) / lonFt, centre[1] + (Math.sin(a) * ft) / latFt]);
  }
  return pts;
}

/**
 * Compute compass-oriented bearing in [-45, 45] range for the Track Planner's Mainline Slider
 */
export function computePlannerBearingDeg(a: Pt, b: Pt): number {
  const dx = (b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  const dy = -(b[1] - a[1]); // SVG y increases downward
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Normalize to [-90, 90] so mainline runs roughly horizontally across planner
  while (deg > 90) deg -= 180;
  while (deg < -90) deg += 180;
  // Clamp within planner's [-45, 45] range
  return Math.round(Math.max(-45, Math.min(45, deg)));
}

/* ── OpenStreetMap Overpass API: Auto-detect real railroad lines near searched site ── */
export async function detectNearbyRailroads(lng: number, lat: number, radiusMeters = 1600): Promise<DetectedRailLine[]> {
  const query = `[out:json][timeout:10];(way["railway"~"rail|spur|siding|industrial"](around:${radiusMeters},${lat},${lng}););out body;>;out skel qt;`;
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) continue;
      const data = await res.json();
      if (!data?.elements) continue;

      const nodes = new Map<number, Pt>();
      for (const el of data.elements) {
        if (el.type === 'node') {
          nodes.set(el.id, [el.lon, el.lat]);
        }
      }

      const lines: DetectedRailLine[] = [];
      for (const el of data.elements) {
        if (el.type === 'way' && Array.isArray(el.nodes)) {
          const coords: Pt[] = [];
          for (const nid of el.nodes) {
            const pt = nodes.get(nid);
            if (pt) coords.push(pt);
          }
          if (coords.length >= 2) {
            lines.push({
              id: el.id,
              name: el.tags?.name || el.tags?.ref || 'Railroad Line',
              operator: el.tags?.operator || el.tags?.owner || undefined,
              railwayType: el.tags?.service || el.tags?.railway || 'rail',
              coords,
            });
          }
        }
      }
      return lines;
    } catch {
      // Try fallback endpoint
    }
  }
  return [];
}

export function findNearestDetectedTrack(site: Pt, lines: DetectedRailLine[]) {
  let bestFt = Infinity;
  let bestLine: DetectedRailLine | null = null;
  let bestSeg: [Pt, Pt] | null = null;

  for (const line of lines) {
    for (let i = 1; i < line.coords.length; i++) {
      const ft = segDistM(site[0], site[1], line.coords[i - 1][0], line.coords[i - 1][1], line.coords[i][0], line.coords[i][1]) * 3.280839895;
      if (ft < bestFt) {
        bestFt = ft;
        bestLine = line;
        bestSeg = [line.coords[i - 1], line.coords[i]];
      }
    }
  }

  if (!bestLine || !bestSeg) return null;
  return {
    distanceFt: Math.round(bestFt),
    line: bestLine,
    bearingDeg: computePlannerBearingDeg(bestSeg[0], bestSeg[1]),
  };
}

/* ── Geocode US / North American Address (Coordinates + Census + Nominatim fallback) ── */
export async function geocodeLocation(query: string): Promise<{ lng: number; lat: number; matchedAddress: string; source: string } | null> {
  const q = query.trim();
  if (!q) return null;

  // 1. Direct GPS Coordinates check: "35.8801, -78.7880"
  const coordMatch = q.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]);
    const lng = parseFloat(coordMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lng, lat, matchedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, source: 'GPS Coordinates' };
    }
  }

  // 2. OpenStreetMap Nominatim (great coverage, supports cities, industrial parks, street addresses, CORS friendly)
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us,ca,mx&q=${encodeURIComponent(q)}`;
    const res = await fetch(nomUrl, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const arr = await res.json();
      if (Array.isArray(arr) && arr.length > 0) {
        return {
          lng: parseFloat(arr[0].lon),
          lat: parseFloat(arr[0].lat),
          matchedAddress: arr[0].display_name,
          source: 'OpenStreetMap Geocoder',
        };
      }
    }
  } catch {
    // Fallback to US Census
  }

  // 3. US Census Bureau Geocoder
  try {
    const censusUrl = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(q)}&benchmark=Public_AR_Current&format=json`;
    const res = await fetch(censusUrl);
    if (res.ok) {
      const j = await res.json();
      const m = j?.result?.addressMatches?.[0];
      if (m) {
        return {
          lng: m.coordinates.x,
          lat: m.coordinates.y,
          matchedAddress: m.matchedAddress,
          source: 'U.S. Census Bureau Geocoder',
        };
      }
    }
  } catch {
    // Failed both
  }

  return null;
}

/* ── Dubins CSC Bounded-Curvature Spur Alignment Math ── */
interface DubinsSol {
  m: string;
  t: number;
  p: number;
  q: number;
  s: [number, number, number];
  len: number;
  R: number;
}

export function dubinsCSC(x0: number, y0: number, th0: number, x1: number, y1: number, th1: number, R: number): DubinsSol[] {
  const dx = x1 - x0,
    dy = y1 - y0,
    D = Math.hypot(dx, dy),
    d = D / R,
    th = Math.atan2(dy, dx);
  const a = m2pi(th0 - th),
    b = m2pi(th1 - th);
  const sa = Math.sin(a),
    ca = Math.cos(a),
    sb = Math.sin(b),
    cb = Math.cos(b),
    cab = Math.cos(a - b);
  const out: DubinsSol[] = [];

  let p2 = 2 + d * d - 2 * cab + 2 * d * (sa - sb);
  if (p2 >= 0) {
    const t = Math.atan2(cb - ca, d + sa - sb);
    out.push({ m: 'LSL', t: m2pi(-a + t), p: Math.sqrt(p2), q: m2pi(b - t), s: [1, 0, 1], len: 0, R });
  }
  p2 = 2 + d * d - 2 * cab + 2 * d * (sb - sa);
  if (p2 >= 0) {
    const t = Math.atan2(ca - cb, d - sa + sb);
    out.push({ m: 'RSR', t: m2pi(a - t), p: Math.sqrt(p2), q: m2pi(-b + t), s: [-1, 0, -1], len: 0, R });
  }
  p2 = -2 + d * d + 2 * cab + 2 * d * (sa + sb);
  if (p2 >= 0) {
    const p = Math.sqrt(p2),
      t = Math.atan2(-ca - cb, d + sa + sb) - Math.atan2(-2, p);
    out.push({ m: 'LSR', t: m2pi(-a + t), p, q: m2pi(-m2pi(b) + t), s: [1, 0, -1], len: 0, R });
  }
  p2 = -2 + d * d + 2 * cab - 2 * d * (sa + sb);
  if (p2 >= 0) {
    const p = Math.sqrt(p2),
      t = Math.atan2(ca + cb, d - sa - sb) - Math.atan2(2, p);
    out.push({ m: 'RSL', t: m2pi(a - t), p, q: m2pi(b - t), s: [-1, 0, 1], len: 0, R });
  }
  out.forEach((o) => {
    o.len = (o.t + o.p + o.q) * R;
  });
  return out.sort((A, B) => A.len - B.len);
}

export function samplePath(x0: number, y0: number, th0: number, sol: DubinsSol, R: number, step = 10): Pt[] {
  const segs = [
    { k: sol.s[0], L: sol.t * R },
    { k: 0, L: sol.p * R },
    { k: sol.s[2], L: sol.q * R },
  ];
  let x = x0,
    y = y0,
    th = th0;
  const pts: Pt[] = [[x, y]];
  for (const sg of segs) {
    const n = Math.max(1, Math.ceil(sg.L / step));
    for (let i = 0; i < n; i++) {
      const ds = sg.L / n;
      if (sg.k === 0) {
        x += Math.cos(th) * ds;
        y += Math.sin(th) * ds;
      } else {
        const cx = x - sg.k * R * Math.sin(th);
        const cy = y + sg.k * R * Math.cos(th);
        th += (sg.k * ds) / R;
        x = cx + sg.k * R * Math.sin(th);
        y = cy - sg.k * R * Math.cos(th);
      }
      pts.push([x, y]);
    }
  }
  return pts;
}

const distToLine = (px: number, py: number, ax: number, ay: number, ux: number, uy: number) =>
  Math.abs((px - ax) * uy - (py - ay) * ux);

function scoreOf(sol: DubinsSol, R: number, pref: string) {
  const curve = (sol.t + sol.q) * R;
  const tang = sol.p * R;
  return pref === 'straight' ? curve * 3.2 + tang * 0.85 : curve + tang;
}

export function solveLeadTo(
  tx: number,
  ty: number,
  tth: number,
  R: number,
  N: number,
  mainTh: number,
  pref: string,
  biasStn?: number
) {
  const lead = PL_CONST.turnoutLead;
  const frog = Math.atan(1 / N);
  const cx = PL_CONST.W / 2;
  const cy = PL_CONST.mainY;
  const ux = Math.cos(mainTh);
  const uy = Math.sin(mainTh);
  let best: any = null;

  for (let stn = -1100; stn <= 1100; stn += 25) {
    const px = cx + ux * stn;
    const py = cy + uy * stn;
    for (const hand of [1, -1]) {
      const th0 = mainTh + hand * frog;
      const sx = px + Math.cos(th0) * lead;
      const sy = py + Math.sin(th0) * lead;
      for (const sol of dubinsCSC(sx, sy, th0, tx, ty, tth, R).slice(0, 3)) {
        const pts = samplePath(sx, sy, th0, sol, R, 10);
        let bad = false;
        let run = 0;
        for (let i = 1; i < pts.length && !bad; i++) {
          run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          const [X, Y] = pts[i];
          if (X < PL_CONST.margin || X > PL_CONST.W - PL_CONST.margin || Y < PL_CONST.margin || Y > PL_CONST.H - PL_CONST.margin)
            bad = true;
          if (run > 140 && distToLine(X, Y, cx, cy, ux, uy) < 14) bad = true;
        }
        if (bad) continue;
        let sc = scoreOf(sol, R, pref);
        if (biasStn != null) sc += Math.abs(stn - biasStn) * 0.18;
        if (!best || sc < best.score) {
          best = {
            score: sc,
            total: lead + sol.len,
            curveFt: (sol.t + sol.q) * R,
            tangentFt: sol.p * R,
            sol,
            pts,
            start: [sx, sy] as Pt,
            pos: [px, py] as Pt,
            hand,
            R,
            N,
            mode: sol.m,
            th0,
          };
        }
      }
    }
  }
  return best;
}

export function geomOf(pc: TrackPiece) {
  if (pc.t === 'seg') {
    const [a, b] = pc.pts;
    const th = bearingRad(a, b);
    return { poly: [a, b], len: dist2(a, b), R: Infinity, startTh: th, endTh: th, start: a, end: b };
  }
  const [P, M, S] = pc.pts;
  const d = 2 * (P[0] * (M[1] - S[1]) + M[0] * (S[1] - P[1]) + S[0] * (P[1] - M[1]));
  if (Math.abs(d) < 1e-6) {
    const th = bearingRad(P, S);
    return { poly: [P, S], len: dist2(P, S), R: Infinity, startTh: th, endTh: th, start: P, end: S };
  }
  const ux =
    ((P[0] ** 2 + P[1] ** 2) * (M[1] - S[1]) + (M[0] ** 2 + M[1] ** 2) * (S[1] - P[1]) + (S[0] ** 2 + S[1] ** 2) * (P[1] - M[1])) /
    d;
  const uy =
    ((P[0] ** 2 + P[1] ** 2) * (S[0] - M[0]) + (M[0] ** 2 + M[1] ** 2) * (P[0] - S[0]) + (S[0] ** 2 + S[1] ** 2) * (M[0] - P[0])) /
    d;
  const C: Pt = [ux, uy];
  const R = dist2(C, P);
  const ang = (q: Pt) => Math.atan2(q[1] - uy, q[0] - ux);
  const a0 = ang(P),
    aM = nrm(ang(M) - a0),
    aS = nrm(ang(S) - a0);
  const sweep = (aM > 0 && aS > 0 && aS > aM) || (aM < 0 && aS < 0 && aS < aM) ? aS : aS > 0 ? aS - TAU2 : aS + TAU2;
  const n = Math.max(14, Math.ceil(Math.abs(sweep) / 0.035));
  const poly: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (sweep * i) / n;
    poly.push([ux + R * Math.cos(a), uy + R * Math.sin(a)]);
  }
  const sgn = Math.sign(sweep);
  return {
    poly,
    len: Math.abs(sweep) * R,
    R,
    C,
    sweep,
    startTh: a0 + (sgn * Math.PI) / 2,
    endTh: a0 + sweep + (sgn * Math.PI) / 2,
    start: P,
    end: S,
  };
}

export function rigidMove(pc: TrackPiece, fromPt: Pt, toPt: Pt, dTh: number): TrackPiece {
  const c = Math.cos(dTh),
    s = Math.sin(dTh);
  return {
    ...pc,
    pts: pc.pts.map((q) => {
      const dx = q[0] - fromPt[0],
        dy = q[1] - fromPt[1];
      return [toPt[0] + dx * c - dy * s, toPt[1] + dx * s + dy * c] as Pt;
    }),
  };
}

export function mainAxis(mainDeg: number) {
  const th = (mainDeg * Math.PI) / 180;
  return { th, ux: Math.cos(th), uy: Math.sin(th), cx: PL_CONST.W / 2, cy: PL_CONST.mainY };
}

export function mainNear(q: Pt, mainDeg: number) {
  const m = mainAxis(mainDeg);
  const along = (q[0] - m.cx) * m.ux + (q[1] - m.cy) * m.uy;
  const a = Math.max(-1650, Math.min(1650, along));
  return { pt: [m.cx + m.ux * a, m.cy + m.uy * a] as Pt, th: m.th, along: a };
}

export function nearestOnSeg(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    L2 = dx * dx + dy * dy;
  if (!L2) return [...a] as Pt;
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2;
  t = Math.max(0, Math.min(1, t));
  return [a[0] + dx * t, a[1] + dy * t];
}

export interface SnapHit {
  d: number;
  pt: Pt;
  th: number;
  kind: 'end' | 'main' | 'track';
  along?: number;
}

const SNAP_R = 130;
export function snapTarget(q: Pt, mainDeg: number, pieces: TrackPiece[], skipPiece?: number): SnapHit | null {
  let best: SnapHit | null = null;
  for (let i = 0; i < pieces.length; i++) {
    if (i === skipPiece) continue;
    const g = geomOf(pieces[i]);
    const endpoints: [Pt, number][] = [
      [g.start, g.startTh + Math.PI],
      [g.end, g.endTh],
    ];
    for (const [pt, th] of endpoints) {
      const d = dist2(q, pt);
      if (d < SNAP_R && (!best || d < best.d)) {
        best = { d, pt, th, kind: 'end' };
      }
    }
  }

  const m = mainNear(q, mainDeg);
  const dm = dist2(q, m.pt);
  if (dm < SNAP_R && (!best || dm < best.d)) {
    best = { d: dm, pt: m.pt, th: m.th, kind: 'main', along: m.along };
  }

  for (let i = 0; i < pieces.length; i++) {
    if (i === skipPiece) continue;
    const g = geomOf(pieces[i]);
    for (let k = 1; k < g.poly.length; k++) {
      const c = nearestOnSeg(q, g.poly[k - 1], g.poly[k]);
      const d = dist2(q, c);
      if (d < SNAP_R * 0.7 && (!best || d < best.d) && dist2(c, g.start) > 60 && dist2(c, g.end) > 60) {
        best = { d, pt: c, th: bearingRad(g.poly[k - 1], g.poly[k]), kind: 'track' };
      }
    }
  }
  return best;
}

export function findJunctions(mainDeg: number, pieces: TrackPiece[]) {
  const m = mainAxis(mainDeg);
  const out: { pos: Pt; hand: number; on: 'main' | 'track' }[] = [];
  pieces.forEach((pc, i) => {
    const g = geomOf(pc);
    (
      [
        [g.start, g.startTh],
        [g.end, g.endTh + Math.PI],
      ] as [Pt, number][]
    ).forEach(([p, leave]) => {
      const off = Math.abs((p[0] - m.cx) * m.uy - (p[1] - m.cy) * m.ux);
      if (off < 22) {
        const rel = nrm(leave - m.th);
        out.push({ pos: p, hand: Math.sin(rel) >= 0 ? 1 : -1, on: 'main' });
        return;
      }
      for (let j = 0; j < pieces.length; j++) {
        if (j === i) continue;
        const go = geomOf(pieces[j]);
        let hit: { c: Pt; th: number } | null = null;
        for (let k = 1; k < go.poly.length; k++) {
          const c = nearestOnSeg(p, go.poly[k - 1], go.poly[k]);
          if (dist2(p, c) < 24 && dist2(c, go.start) > 60 && dist2(c, go.end) > 60) {
            hit = { c, th: bearingRad(go.poly[k - 1], go.poly[k]) };
            break;
          }
        }
        if (hit) {
          out.push({ pos: p, hand: Math.sin(nrm(leave - hit.th)) >= 0 ? 1 : -1, on: 'track' });
          return;
        }
      }
    });
  });
  return out.filter((v, i, a) => a.findIndex((w) => dist2(w.pos, v.pos) < 30) === i);
}

export function dockFace(dock: DockRect | undefined) {
  if (!dock) return null;
  const C: Pt = [dock.x + dock.w / 2, dock.y + dock.h / 2];
  const r = dock.rot || 0;
  const alongW = dock.w >= dock.h;
  return {
    C,
    th: alongW ? r : r + Math.PI / 2,
    half: (alongW ? dock.w : dock.h) / 2,
    off: (alongW ? dock.h : dock.w) / 2 + 24,
  };
}

export function dubinsToPieces(x0: number, y0: number, th0: number, sol: DubinsSol, R: number) {
  const segs = [
    { k: sol.s[0], L: sol.t * R },
    { k: 0, L: sol.p * R },
    { k: sol.s[2], L: sol.q * R },
  ];
  let x = x0,
    y = y0,
    th = th0;
  const out: TrackPiece[] = [];
  for (const sg of segs) {
    if (sg.L < 8) {
      if (sg.k === 0) {
        x += Math.cos(th) * sg.L;
        y += Math.sin(th) * sg.L;
      } else {
        const cx = x - sg.k * R * Math.sin(th),
          cy = y + sg.k * R * Math.cos(th);
        th += (sg.k * sg.L) / R;
        x = cx + sg.k * R * Math.sin(th);
        y = cy - sg.k * R * Math.cos(th);
      }
      continue;
    }
    const n = Math.max(8, Math.ceil(sg.L / 12)),
      pts: Pt[] = [[x, y]];
    for (let i = 0; i < n; i++) {
      const ds = sg.L / n;
      if (sg.k === 0) {
        x += Math.cos(th) * ds;
        y += Math.sin(th) * ds;
      } else {
        const cx = x - sg.k * R * Math.sin(th),
          cy = y + sg.k * R * Math.cos(th);
        th += (sg.k * ds) / R;
        x = cx + sg.k * R * Math.sin(th);
        y = cy - sg.k * R * Math.cos(th);
      }
      pts.push([x, y]);
    }
    out.push(
      sg.k === 0
        ? { t: 'seg', pts: [pts[0], pts[pts.length - 1]] }
        : { t: 'arc', pts: [pts[0], pts[Math.floor(pts.length / 2)], pts[pts.length - 1]] }
    );
  }
  return { pieces: out, end: [x, y] as Pt, endTh: th };
}

export function snapTrackTogether(params: {
  pieces: TrackPiece[];
  docks: DockRect[];
  mainDeg: number;
  turnoutNum: number;
  minRadius: number;
  pref: string;
  carKey: string;
  wantCars: number;
}): { pieces: TrackPiece[]; message: string; error?: string } {
  const { pieces, docks, mainDeg, turnoutNum, minRadius, pref, carKey, wantCars } = params;
  if (!pieces.length) {
    return { pieces, message: '', error: 'Draw at least one track piece or load a template first.' };
  }

  const m = mainAxis(mainDeg);
  const car = CARS_CATALOG[carKey] || CARS_CATALOG.box50;
  const face = dockFace(docks[0]);
  const g0 = geomOf(pieces[0]);
  const biasStn = (g0.start[0] - m.cx) * m.ux + (g0.start[1] - m.cy) * m.uy;

  if (!face) {
    const frog = Math.atan(1 / turnoutNum);
    const side = Math.sign((g0.start[0] - m.cx) * m.uy - (g0.start[1] - m.cy) * m.ux) || 1;
    const hand = side < 0 ? 1 : -1;
    const near = mainNear(g0.start, mainDeg);
    let pos = near.pt;
    let th = m.th + hand * frog;
    let moved = 0,
      turned = 0;

    const updated = pieces.map((pc) => {
      const g = geomOf(pc);
      const dTh = nrm(th - g.startTh);
      moved = Math.max(moved, dist2(g.start, pos));
      turned = Math.max(turned, Math.abs(dTh));
      const np = rigidMove(pc, g.start, pos, dTh);
      const g2 = geomOf(np);
      pos = g2.end;
      th = g2.endTh;
      return np;
    });

    return {
      pieces: updated,
      message: `Main line unchanged. Pieces were joined end-to-end onto a No.${turnoutNum} ${hand > 0 ? 'right-hand' : 'left-hand'} turnout. Draw a loading dock and click Snap again to aim the spur alongside it.`,
    };
  }

  const drawnSeg = pieces.filter((p) => p.t === 'seg').reduce<TrackPiece | null>((a, p) => (!a || geomOf(p).len > geomOf(a).len ? p : a), null);
  const spotLen = Math.min(face.half * 2, Math.max(drawnSeg ? geomOf(drawnSeg).len : 0, wantCars * car.len + 30));

  const nx = -Math.sin(face.th),
    ny = Math.cos(face.th);
  const acc: Pt = [0, 0];
  let cnt = 0;
  pieces.forEach((pc) =>
    geomOf(pc).poly.forEach((q) => {
      acc[0] += q[0];
      acc[1] += q[1];
      cnt++;
    })
  );
  const cen: Pt = cnt ? [acc[0] / cnt, acc[1] / cnt] : [m.cx, m.cy];
  const sideSign = Math.sign((cen[0] - face.C[0]) * nx + (cen[1] - face.C[1]) * ny) || -1;
  const lineC: Pt = [face.C[0] + nx * face.off * sideSign, face.C[1] + ny * face.off * sideSign];
  const dx = Math.cos(face.th),
    dy = Math.sin(face.th);
  const endA: Pt = [lineC[0] - dx * (spotLen / 2), lineC[1] - dy * (spotLen / 2)];
  const endB: Pt = [lineC[0] + dx * (spotLen / 2), lineC[1] + dy * (spotLen / 2)];

  const radii = [minRadius];
  [Math.round(minRadius * 0.75), Math.round(minRadius * 0.55), 400, 325, 250].forEach((r) => {
    if (r < radii[radii.length - 1] - 20 && r >= 250) radii.push(r);
  });

  let best: any = null;
  for (const R of radii) {
    (
      [
        [endA, face.th],
        [endB, face.th + Math.PI],
      ] as [Pt, number][]
    ).forEach(([at, th]) => {
      const r = solveLeadTo(at[0], at[1], th, R, turnoutNum, m.th, pref, biasStn);
      if (r && (!best || r.total < best.total)) best = { ...r, arriveAt: at, arriveTh: th, R };
    });
    if (best) break;
  }

  if (!best) {
    return {
      pieces,
      message: '',
      error: 'No alignment reaches that dock from the main line. Drag the dock slightly away from the track or widen the minimum curve radius.',
    };
  }

  const built = dubinsToPieces(best.start[0], best.start[1], best.th0, best.sol, best.R);
  const spot: TrackPiece = {
    t: 'seg',
    pts: [
      [...best.arriveAt] as Pt,
      [best.arriveAt[0] + Math.cos(best.arriveTh) * spotLen, best.arriveAt[1] + Math.sin(best.arriveTh) * spotLen],
    ],
  };

  const finalPieces = built.pieces.concat([spot]);
  const total = PL_CONST.turnoutLead + finalPieces.reduce((a, p) => a + geomOf(p).len, 0);
  const cars = Math.floor(Math.max(0, spotLen - 30) / car.len);

  return {
    pieces: finalPieces,
    message: `Spur engineered to the dock: ${nf(Math.round(total))} ft total leaving the main at a No.${turnoutNum} ${
      best.hand > 0 ? 'right-hand' : 'left-hand'
    } turnout, with ${nf(Math.round(spotLen))} ft spotting track for ${cars} ${cars === 1 ? 'car' : 'cars'}${
      best.R < minRadius ? ` (curve tightened to R${nf(best.R)} ft to reach)` : ''
    }.`,
  };
}

export function trackFeetFor(distFt: number) {
  const Rmin = 400,
    Rflat = 900,
    sinuosity = 1.45,
    fixed = 150;
  const D = Math.max(distFt, 1);
  const lo = Math.round(fixed + Math.sqrt(2 * Rmin * D));
  const hi = Math.max(Math.round(fixed + Math.sqrt(2 * Rflat * D) * sinuosity), lo);
  const est = Math.round((lo + hi) / 2 / 25) * 25;
  return { lo, hi, est };
}

export function evaluatePropertyFit(
  p: SampleProperty,
  r: { comm: string; car: string; cars: number; unsureCars: boolean; weight: number; bldg: string }
) {
  const carKey = r.car || 'box50';
  const car = CARS_CATALOG[carKey] || CARS_CATALOG.box50;
  const cap = p.infra.trackFt ? capOf(p.infra.trackFt, carKey) : 0;
  const sup: string[] = [];
  const acc: string[] = [];
  const add: string[] = [];
  const inv: string[] = [];

  if (p.infra.st === 'existing') {
    sup.push(`Track in place on parcel (~${nf(p.infra.trackFt)} ft, room for ~${cap} ${car.name.toLowerCase()} positions).`);
    inv.push('Field condition of existing rail weight, ties, ballast, and gauge.');
  } else if (p.infra.st === 'dormant') {
    acc.push(`Former track in place (~${nf(p.infra.trackFt)} ft, ~${cap} car capacity if restored).`);
    add.push('Rehabilitation or reconstruction of dormant track pending field assessment.');
  } else {
    add.push('New turnout connection and industry track from the corridor into the parcel.');
  }

  if (!r.unsureCars && r.cars > 0) {
    if (cap >= r.cars) {
      sup.push(`Requested ${r.cars} car positions fit within existing track capacity.`);
    } else if (p.infra.trackFt > 0) {
      acc.push(`Existing track supports ~${cap} car spots vs. ${r.cars} requested.`);
      add.push(`~${nf(Math.max(0, r.cars * car.len + 60 - p.infra.trackFt))} additional ft of track needed.`);
    } else {
      add.push(`New track (~${nf(r.cars * car.len + 60)} ft plus turnout lead) required for ${r.cars} cars.`);
    }
  }

  if (r.weight > 0) {
    if (p.caps.weight >= r.weight) sup.push(`Corridor weight capability (${nf(p.caps.weight * 1000)} lb) meets requirement.`);
    else acc.push(`Corridor reported at ${nf(p.caps.weight * 1000)} lb vs. ${nf(r.weight * 1000)} lb requested.`);
  }

  if (r.car) {
    const ord = { B: 1, C: 2, F: 3 };
    if (ord[p.caps.plate] >= ord[car.plate]) {
      sup.push(`Reported Plate ${p.caps.plate} clearance accommodates ${car.name.toLowerCase()} (Plate ${car.plate}).`);
    } else {
      acc.push(`Reported Plate ${p.caps.plate} vs. Plate ${car.plate} for ${car.name.toLowerCase()}.`);
    }
  }

  if (r.comm) {
    if (p.commodities.includes(r.comm)) sup.push(`Site characteristics match ${r.comm.toLowerCase()}.`);
    else acc.push(`${r.comm} requires commodity/handling verification.`);
  }

  if (r.bldg === 'need') {
    if (p.building.sf > 0) sup.push(`Existing ${nf(p.building.sf)} sq ft building on site.`);
    else add.push('New industrial building construction required.');
  } else if (r.bldg === 'land') {
    if (p.building.sf === 0) sup.push('Unimproved industrial land ready for build-to-suit track design.');
    else acc.push(`Existing ${nf(p.building.sf)} sq ft building occupies portion of site.`);
  }

  inv.push('Active rail service, switching frequency, and industry track agreement require serving railroad confirmation.');

  const hasReq = !!(r.comm || r.car || (!r.unsureCars && r.cars > 0) || r.weight || r.bldg);
  let label = 'Requirements not specified';
  let tier: 'match' | 'pot' | 'rev' = 'rev';
  if (hasReq) {
    if (add.length === 0) {
      label = 'Matches Selected Requirements';
      tier = 'match';
    } else if (add.length <= 2) {
      label = 'Potential Match';
      tier = 'pot';
    } else {
      label = 'Additional Review Needed';
      tier = 'rev';
    }
  }

  return { sup, acc, add, inv, label, tier, cap, carKey };
}

export function calculateTrackBudget(opts: {
  workType: 'new' | 'rehab';
  trackFt: number;
  turnouts: number;
  crossings: number;
  earthFactor?: number;
  carKey: string;
  costOverrides?: Partial<typeof TRACK_COST_CONSTANTS>;
}) {
  const { workType, trackFt, turnouts, crossings, earthFactor = 1.25, carKey, costOverrides } = opts;
  const c = { ...TRACK_COST_CONSTANTS, ...(costOverrides || {}) };
  const car = CARS_CATALOG[carKey] || CARS_CATALOG.box50;

  const trkLo = trackFt * (workType === 'new' ? c.newLo : c.rehLo) * earthFactor;
  const trkHi = trackFt * (workType === 'new' ? c.newHi : c.rehHi) * earthFactor;
  const tLo = turnouts * (c.turnLo + c.derailLo);
  const tHi = turnouts * (c.turnHi + c.derailHi);
  const xLo = crossings * c.xLo;
  const xHi = crossings * c.xHi;

  const subLo = trkLo + tLo + xLo;
  const subHi = trkHi + tHi + xHi;
  const softLo = subLo * c.soft;
  const softHi = subHi * c.soft;

  const totalLo = subLo + softLo;
  const totalHi = subHi + softHi;
  const mid = (totalLo + totalHi) / 2;

  const usableFt = Math.max(0, trackFt - (turnouts > 0 ? 250 : 0));
  const carsHeld = Math.max(0, Math.floor((usableFt - 60) / car.len));

  return {
    totalLo,
    totalHi,
    usableFt,
    carsHeld,
    softPct: Math.round(c.soft * 100),
    costPerSpot: carsHeld > 0 ? mid / carsHeld : null,
    lines: [
      {
        name: workType === 'new' ? 'Track construction' : 'Track rehabilitation',
        detail: `${nf(trackFt)} linear ft`,
        lo: trkLo,
        hi: trkHi,
      },
      ...(turnouts > 0
        ? [
            {
              name: 'Turnouts & derails',
              detail: `${turnouts} connection${turnouts > 1 ? 's' : ''}`,
              lo: tLo,
              hi: tHi,
            },
          ]
        : []),
      ...(crossings > 0
        ? [
            {
              name: 'Road grade crossings',
              detail: `${crossings} crossing${crossings > 1 ? 's' : ''}`,
              lo: xLo,
              hi: xHi,
            },
          ]
        : []),
      {
        name: 'Engineering, permitting & railroad review',
        detail: `${Math.round(c.soft * 100)}% allowance`,
        lo: softLo,
        hi: softHi,
      },
    ],
  };
}
