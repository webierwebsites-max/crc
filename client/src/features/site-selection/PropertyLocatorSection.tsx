import React, { useState, useMemo } from 'react';
import { X, ArrowRight, CheckCircle2, Bookmark, SlidersHorizontal, MapPin } from 'lucide-react';
import usMapData from './usMapData.json';
import { useCms } from '../../context/CmsContext';
import {
  COMMODITIES,
  CARS_CATALOG,
  mapCmsParcelsToProperties,
  type SampleProperty,
} from './siteSelectionData';
import { evaluatePropertyFit, trackFeetFor, nf } from './trackMath';

interface ParcelDiagramSpec {
  mainline: string;
  secondaryMainline?: string;
  spur: string;
  spurLoop?: string;
  turnoutPt: [number, number];
  parcelRect: { x: number; y: number; w: number; h: number };
  buildingRect?: { x: number; y: number; w: number; h: number };
  roadCross?: string;
  caption: string;
}

const PARCEL_DIAGRAMS: Record<string, ParcelDiagramSpec> = {
  'CRC-014': {
    mainline: 'M 8 22 L 192 22',
    spur: 'M 38 22 C 62 22, 68 58, 96 58 L 166 58',
    turnoutPt: [38, 22],
    parcelRect: { x: 46, y: 38, w: 132, h: 74 },
    caption: 'NORTH CORRIDOR • SINGLE SPUR',
  },
  'CRC-021': {
    mainline: 'M 8 34 L 192 16',
    spur: 'M 52 30 C 74 30, 82 64, 108 66 L 168 68',
    turnoutPt: [52, 30],
    parcelRect: { x: 34, y: 42, w: 146, h: 72 },
    buildingRect: { x: 96, y: 74, w: 68, h: 32 },
    roadCross: 'M 76 12 L 70 118',
    caption: 'DORMANT SPUR • LOCAL STREET',
  },
  'CRC-027': {
    mainline: 'M 18 8 L 18 122',
    secondaryMainline: 'M 28 8 L 28 122',
    spur: 'M 28 24 C 28 52, 56 54, 72 60 L 168 60',
    spurLoop: 'M 72 60 C 96 86, 134 86, 158 60',
    turnoutPt: [28, 24],
    parcelRect: { x: 42, y: 18, w: 140, h: 96 },
    caption: 'DUAL CARRIER • RUNAROUND LOOP',
  },
  'CRC-033': {
    mainline: 'M 8 106 Q 100 94 192 108',
    spur: 'M 36 102 C 60 100, 66 72, 92 70 L 162 66',
    turnoutPt: [36, 102],
    parcelRect: { x: 38, y: 16, w: 138, h: 74 },
    buildingRect: { x: 76, y: 26, w: 86, h: 36 },
    roadCross: 'M 54 12 L 54 120',
    caption: 'FORMER MILL TRACK • REHAB',
  },
  'CRC-038': {
    mainline: 'M 176 8 L 176 122',
    spur: 'M 176 28 C 176 52, 146 56, 128 56 L 74 56',
    turnoutPt: [176, 28],
    parcelRect: { x: 24, y: 22, w: 134, h: 86 },
    buildingRect: { x: 42, y: 64, w: 80, h: 36 },
    caption: 'STUB SPUR • 420 FT COMPACT',
  },
  'CRC-042': {
    mainline: 'M 8 44 L 192 14',
    spur: 'M 42 38 C 68 38, 72 70, 98 70 L 170 58',
    spurLoop: 'M 94 70 C 114 96, 148 92, 162 60',
    turnoutPt: [42, 38],
    parcelRect: { x: 32, y: 42, w: 148, h: 74 },
    buildingRect: { x: 134, y: 78, w: 32, h: 24 },
    caption: 'AGGREGATE YARD • PIT + LOOP',
  },
  'CRC-047': {
    mainline: 'M 20 8 L 20 122',
    spur: 'M 20 34 C 24 62, 58 64, 94 64 L 168 64',
    turnoutPt: [20, 34],
    parcelRect: { x: 64, y: 20, w: 120, h: 92 },
    roadCross: 'M 46 8 L 46 122',
    caption: 'GREENFIELD • ARTERIAL X-ING',
  },
  'CRC-051': {
    mainline: 'M 22 8 L 22 122',
    spur: 'M 22 22 C 26 46, 52 50, 74 50 L 164 50',
    spurLoop: 'M 70 50 C 70 28, 124 28, 140 50',
    turnoutPt: [22, 22],
    parcelRect: { x: 36, y: 18, w: 144, h: 94 },
    buildingRect: { x: 62, y: 58, w: 98, h: 40 },
    caption: 'FULL TANGENT • TRANSFER DOCK',
  },
};

function getDiagramSpec(prop: SampleProperty): ParcelDiagramSpec {
  if (PARCEL_DIAGRAMS[prop.ref]) return PARCEL_DIAGRAMS[prop.ref];
  const hasLoop = prop.infra.turnout.toLowerCase().includes('runaround');
  const hash = prop.ref.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const variant = hash % 3;
  if (variant === 0) {
    return {
      mainline: 'M 8 24 L 192 24',
      spur: 'M 44 24 C 66 24, 72 62, 102 62 L 168 62',
      spurLoop: hasLoop ? 'M 98 62 C 114 86, 146 86, 160 62' : undefined,
      turnoutPt: [44, 24],
      parcelRect: { x: 40, y: 38, w: 140, h: 76 },
      buildingRect: prop.building.sf > 0 ? { x: 76, y: 68, w: 82, h: 36 } : undefined,
      caption: prop.infra.st === 'none' ? 'NEW SPUR BUILD' : `${prop.infra.trackFt} FT SPUR`,
    };
  }
  if (variant === 1) {
    return {
      mainline: 'M 20 8 L 20 122',
      spur: 'M 20 30 C 26 56, 54 58, 82 58 L 166 58',
      spurLoop: hasLoop ? 'M 78 58 C 96 86, 134 86, 152 58' : undefined,
      turnoutPt: [20, 30],
      parcelRect: { x: 44, y: 20, w: 136, h: 92 },
      buildingRect: prop.building.sf > 0 ? { x: 72, y: 64, w: 88, h: 36 } : undefined,
      caption: prop.infra.st === 'dormant' ? 'DORMANT RAILBED' : 'WEST CORRIDOR',
    };
  }
  return {
    mainline: 'M 8 104 L 192 92',
    spur: 'M 42 102 C 66 100, 74 62, 104 60 L 168 58',
    spurLoop: hasLoop ? 'M 98 60 C 114 36, 146 36, 160 58' : undefined,
    turnoutPt: [42, 102],
    parcelRect: { x: 40, y: 18, w: 140, h: 72 },
    buildingRect: prop.building.sf > 0 ? { x: 82, y: 24, w: 78, h: 30 } : undefined,
    caption: 'SOUTH CORRIDOR LEAD',
  };
}

const ParcelSchematic: React.FC<{ prop: SampleProperty }> = ({ prop }) => {
  const spec = getDiagramSpec(prop);
  const spurStroke = prop.infra.st === 'dormant' ? '#D97706' : '#AA2E1F';
  const spurDash = prop.infra.st === 'existing' ? undefined : '6 4';

  return (
    <div className="ss-parcel-thumb">
      <svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        {/* Parcel boundary */}
        <rect
          x={spec.parcelRect.x}
          y={spec.parcelRect.y}
          width={spec.parcelRect.w}
          height={spec.parcelRect.h}
          rx="4"
          fill="#FFFFFF"
          fillOpacity="0.88"
          stroke="#94A3B8"
          strokeWidth="1.4"
          strokeDasharray={prop.infra.st === 'none' ? '4 3' : undefined}
        />

        {/* Building footprint or buildable pad */}
        {spec.buildingRect ? (
          <rect
            x={spec.buildingRect.x}
            y={spec.buildingRect.y}
            width={spec.buildingRect.w}
            height={spec.buildingRect.h}
            rx="2"
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="1.2"
          />
        ) : (
          <rect
            x={spec.parcelRect.x + 28}
            y={spec.parcelRect.y + 18}
            width={Math.max(44, spec.parcelRect.w - 44)}
            height={Math.max(24, spec.parcelRect.h - 42)}
            rx="2"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        )}

        {/* Crossing street if applicable */}
        {spec.roadCross && <path d={spec.roadCross} stroke="#CBD5E1" strokeWidth="5" strokeDasharray="4 4" fill="none" />}

        {/* Mainline track */}
        <path d={spec.mainline} stroke="#334155" strokeWidth="3" strokeLinecap="round" fill="none" />
        {spec.secondaryMainline && (
          <path d={spec.secondaryMainline} stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        )}

        {/* Industrial Spur & Runaround */}
        <path
          d={spec.spur}
          stroke={spurStroke}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={spurDash}
          fill="none"
        />
        {spec.spurLoop && (
          <path
            d={spec.spurLoop}
            stroke={spurStroke}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={spurDash}
            fill="none"
          />
        )}

        {/* Turnout switch point */}
        <circle cx={spec.turnoutPt[0]} cy={spec.turnoutPt[1]} r="4.5" fill="#D97706" stroke="#FFFFFF" strokeWidth="1.4" />
      </svg>
      <span
        style={{
          position: 'absolute',
          bottom: '4px',
          left: '6px',
          right: '6px',
          textAlign: 'center',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.58rem',
          fontWeight: 700,
          letterSpacing: '0.04em',
          color: '#64748B',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {spec.caption}
      </span>
    </div>
  );
};

interface PropertyLocatorSectionProps {
  onPlanTrackForProperty: (prop: SampleProperty) => void;
  onFocusOnAerialMap: (prop: SampleProperty) => void;
}

export const PropertyLocatorSection: React.FC<PropertyLocatorSectionProps> = ({
  onPlanTrackForProperty,
  onFocusOnAerialMap,
}) => {
  const { cms } = useCms();
  const sampleProperties = useMemo(
    () => mapCmsParcelsToProperties(cms.siteSelection?.sampleProperties),
    [cms.siteSelection?.sampleProperties]
  );

  const [comm, setComm] = useState<string>('');
  const [region, setRegion] = useState<string>('');
  const [bldg, setBldg] = useState<string>('');
  const [carKey, setCarKey] = useState<string>('');
  const [carsNeeded, setCarsNeeded] = useState<number>(0);
  const [unsureCars, setUnsureCars] = useState<boolean>(true);
  const [weightCap, setWeightCap] = useState<number>(0);
  const [infraStatus, setInfraStatus] = useState<string>('');
  const [sortBy, setSortBy] = useState<'fit' | 'dist' | 'acres' | 'cap'>('fit');
  const [showMoreFilters, setShowMoreFilters] = useState<boolean>(false);

  const [selectedState, setSelectedState] = useState<string>('');
  const [mapZoomMode, setMapZoomMode] = useState<'us' | 'se'>('us');
  const [hoveredRef, setHoveredRef] = useState<string | null>(null);
  const [savedRefs, setSavedRefs] = useState<string[]>([]);
  const [drawerProp, setDrawerProp] = useState<SampleProperty | null>(null);

  const uniqueRegions = useMemo(() => [...new Set(sampleProperties.map((p) => p.region))].sort(), [sampleProperties]);

  const filteredResults = useMemo(() => {
    const reqs = {
      comm,
      car: carKey,
      cars: unsureCars ? 0 : carsNeeded,
      unsureCars,
      weight: weightCap,
      bldg,
    };

    const list = sampleProperties.filter((p) => {
      if (selectedState && p.st !== selectedState) return false;
      if (region && p.region !== region) return false;
      if (infraStatus && p.infra.st !== infraStatus) return false;
      if (bldg === 'need' && p.building.sf === 0) return false;
      if (bldg === 'land' && p.building.sf > 0) return false;
      return true;
    }).map((p) => ({
      prop: p,
      fit: evaluatePropertyFit(p, reqs),
    }));

    const tierRank = { match: 0, pot: 1, rev: 2 };
    list.sort((a, b) => {
      if (sortBy === 'dist') return a.prop.rail.dist - b.prop.rail.dist;
      if (sortBy === 'acres') return b.prop.parcel.acres - a.prop.parcel.acres;
      if (sortBy === 'cap') return b.fit.cap - a.fit.cap;
      return tierRank[a.fit.tier] - tierRank[b.fit.tier] || b.fit.sup.length - a.fit.sup.length;
    });

    return list;
  }, [sampleProperties, comm, region, bldg, carKey, carsNeeded, unsureCars, weightCap, infraStatus, sortBy, selectedState]);

  const activeStatesSet = useMemo(() => new Set(filteredResults.map((r) => r.prop.st)), [filteredResults]);

  const toggleSave = (ref: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSavedRefs((prev) => (prev.includes(ref) ? prev.filter((x) => x !== ref) : [...prev, ref]));
  };

  const handleClearFilters = () => {
    setComm('');
    setRegion('');
    setBldg('');
    setCarKey('');
    setCarsNeeded(0);
    setUnsureCars(true);
    setWeightCap(0);
    setInfraStatus('');
    setSortBy('fit');
    setSelectedState('');
  };

  const viewBox = mapZoomMode === 'se' ? '566 256 392 242' : '0 0 1000 620';

  return (
    <div id="rail-property-locator">
      <div style={{ marginBottom: '1.35rem' }}>
        <span className="eyebrow" style={{ marginBottom: '0.35rem' }}>
          {cms.siteSelection?.stepsCopy?.step4Eyebrow || 'Step 4 • Rail-Compatible Property Directory'}
        </span>
        <h2 style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2rem)', margin: '0 0 0.5rem 0', color: '#0A0A09' }}>
          {cms.siteSelection?.stepsCopy?.step4Title || 'Browse Sample Industrial Parcels Near Rail'}
        </h2>
        <p style={{ fontSize: '0.96rem', color: '#475569', maxWidth: '720px', margin: 0 }}>
          {cms.siteSelection?.stepsCopy?.step4Desc ||
            'Filter sample industrial parcels by commodity, railcar type, and existing track, or click any parcel to inspect its aerial corridor and construct a track plan.'}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="ss-card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#0A0A09' }}>What are you looking for?</h4>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button type="button" onClick={() => setShowMoreFilters(!showMoreFilters)} className="btn btn-outline btn-sm" style={{ fontSize: '0.78rem' }}>
              <SlidersHorizontal size={13} />
              {showMoreFilters ? 'Less Filters' : 'More Rail Filters'}
            </button>
            <button type="button" onClick={handleClearFilters} className="btn btn-outline btn-sm" style={{ fontSize: '0.78rem' }}>
              Clear
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.85rem' }}>
          <div>
            <label htmlFor="loc-comm" className="form-label" style={{ fontSize: '0.78rem' }}>What do you ship?</label>
            <select id="loc-comm" className="form-control" style={{ padding: '0.5rem 0.7rem', fontSize: '0.86rem' }} value={comm} onChange={(e) => setComm(e.target.value)}>
              <option value="">Anything</option>
              {COMMODITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="loc-region" className="form-label" style={{ fontSize: '0.78rem' }}>Region</label>
            <select id="loc-region" className="form-control" style={{ padding: '0.5rem 0.7rem', fontSize: '0.86rem' }} value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">Anywhere</option>
              {uniqueRegions.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="loc-bldg" className="form-label" style={{ fontSize: '0.78rem' }}>Building</label>
            <select id="loc-bldg" className="form-control" style={{ padding: '0.5rem 0.7rem', fontSize: '0.86rem' }} value={bldg} onChange={(e) => setBldg(e.target.value)}>
              <option value="">Either</option>
              <option value="need">Existing building</option>
              <option value="land">Land only — build to suit</option>
            </select>
          </div>
        </div>

        {showMoreFilters && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.85rem', marginTop: '0.9rem', paddingTop: '0.9rem', borderTop: '1px solid #F1F5F9' }}>
            <div>
              <label htmlFor="loc-car" className="form-label" style={{ fontSize: '0.78rem' }}>Railcar type</label>
              <select id="loc-car" className="form-control" style={{ padding: '0.5rem 0.7rem', fontSize: '0.86rem' }} value={carKey} onChange={(e) => setCarKey(e.target.value)}>
                <option value="">I&apos;m not sure</option>
                {Object.values(CARS_CATALOG).map((c) => (
                  <option key={c.key} value={c.key}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                <label htmlFor="loc-cars" className="form-label" style={{ fontSize: '0.78rem', margin: 0 }}>Cars on site at once</label>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--color-red)', fontWeight: 700 }}>
                  {unsureCars ? "I'm not sure" : `${carsNeeded} cars`}
                </span>
              </div>
              <input
                id="loc-cars"
                type="range"
                min={0}
                max={24}
                value={unsureCars ? 0 : carsNeeded}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setCarsNeeded(v);
                  setUnsureCars(v === 0);
                }}
                style={{ width: '100%', accentColor: 'var(--color-red)' }}
              />
            </div>

            <div>
              <label htmlFor="loc-weight" className="form-label" style={{ fontSize: '0.78rem' }}>Load size</label>
              <select id="loc-weight" className="form-control" style={{ padding: '0.5rem 0.7rem', fontSize: '0.86rem' }} value={weightCap} onChange={(e) => setWeightCap(Number(e.target.value))}>
                <option value={0}>Not sure</option>
                <option value={268}>Standard loads (268k lb)</option>
                <option value={286}>Heavy loads (286k lb)</option>
              </select>
            </div>

            <div>
              <label htmlFor="loc-infra" className="form-label" style={{ fontSize: '0.78rem' }}>Track on property</label>
              <select id="loc-infra" className="form-control" style={{ padding: '0.5rem 0.7rem', fontSize: '0.86rem' }} value={infraStatus} onChange={(e) => setInfraStatus(e.target.value)}>
                <option value="">Either</option>
                <option value="existing">Track already there</option>
                <option value="dormant">Old or unused track</option>
                <option value="none">No track — new build</option>
              </select>
            </div>

            <div>
              <label htmlFor="loc-sort" className="form-label" style={{ fontSize: '0.78rem' }}>Sort by</label>
              <select id="loc-sort" className="form-control" style={{ padding: '0.5rem 0.7rem', fontSize: '0.86rem' }} value={sortBy} onChange={(e) => setSortBy(e.target.value as any)}>
                <option value="fit">Best match</option>
                <option value="dist">Closest to track</option>
                <option value="acres">Largest acreage</option>
                <option value="cap">Most room for cars</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Split Layout: Bright US Map + Property Cards */}
      <div className="ss-locator-split">
        {/* LEFT: Bright US SVG Map */}
        <div className="ss-us-map-card">
          <div style={{ padding: '0.85rem 1.15rem', borderBottom: '1px solid #E2E8F0', backgroundColor: '#FAF9F7', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ color: '#0A0A09', fontSize: '0.92rem' }}>National Property Map</strong>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: '#64748B', fontWeight: 600 }}>
              {filteredResults.length} shown
            </span>
          </div>

          <div style={{ position: 'relative', backgroundColor: '#F8FAFC' }}>
            <svg viewBox={viewBox} style={{ display: 'block', width: '100%', height: 'auto', transition: 'all 0.35s ease' }} role="img" aria-label="United States property filter map">
              <g>
                {usMapData.states.map((s) => {
                  const hasListings = activeStatesSet.has(s.st);
                  const isSel = selectedState === s.st;
                  return (
                    <path
                      key={s.st}
                      d={s.d}
                      className={`ss-st-terr ${hasListings ? 'has' : ''} ${isSel ? 'sel' : ''}`}
                      onClick={() => setSelectedState(isSel ? '' : s.st)}
                    >
                      <title>{s.st}</title>
                    </path>
                  );
                })}
              </g>

              <g>
                {usMapData.labels.map((l) => {
                  const isSel = selectedState === l.st;
                  return (
                    <text key={`lb-${l.st}`} x={l.x} y={l.y} className={`ss-st-lab ${activeStatesSet.has(l.st) ? 'has' : ''} ${isSel ? 'sel-lab' : ''}`}>
                      {l.st}
                    </text>
                  );
                })}
              </g>

              <g>
                {filteredResults.map(({ prop }) => {
                  const isHl = hoveredRef === prop.ref;
                  return (
                    <g
                      key={prop.ref}
                      transform={`translate(${prop.mx}, ${prop.my})`}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredRef(prop.ref)}
                      onMouseLeave={() => setHoveredRef(null)}
                      onClick={() => setDrawerProp(prop)}
                    >
                      {isHl && (
                        <>
                          <line x1="0" y1="0" x2="0" y2="-13" stroke="#AA2E1F" strokeWidth="1" />
                          <rect x="-24" y="-26" width="48" height="13" rx="2" fill="#FFFFFF" stroke="#AA2E1F" strokeWidth="0.9" />
                          <text x="0" y="-16.5" textAnchor="middle" fill="#0A0A09" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="8">
                            {prop.ref}
                          </text>
                        </>
                      )}
                      <circle r="8" fill="none" stroke="#D97706" strokeWidth="1.5" opacity={isHl ? 1 : 0} />
                      <circle r="4.5" fill={isHl ? '#D97706' : '#AA2E1F'} stroke="#FFFFFF" strokeWidth="1.5" />
                      <circle r="13" fill="transparent" />
                    </g>
                  );
                })}
              </g>
            </svg>

            <div className="ss-map-zoom-controls">
              <button
                type="button"
                onClick={() => setMapZoomMode('us')}
                style={{
                  backgroundColor: mapZoomMode === 'us' ? 'var(--color-red)' : '#FFFFFF',
                  color: mapZoomMode === 'us' ? '#FFFFFF' : '#334155',
                  border: 'none',
                  padding: '5px 9px',
                  fontSize: '0.68rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                UNITED STATES
              </button>
              <button
                type="button"
                onClick={() => setMapZoomMode('se')}
                style={{
                  backgroundColor: mapZoomMode === 'se' ? 'var(--color-red)' : '#FFFFFF',
                  color: mapZoomMode === 'se' ? '#FFFFFF' : '#334155',
                  border: 'none',
                  borderLeft: '1px solid #CBD5E1',
                  padding: '5px 9px',
                  fontSize: '0.68rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                CURRENT LISTINGS
              </button>
            </div>

            {selectedState && (
              <button
                type="button"
                onClick={() => setSelectedState('')}
                style={{
                  position: 'absolute',
                  bottom: '10px',
                  left: '10px',
                  backgroundColor: '#FFFFFF',
                  color: 'var(--color-red)',
                  border: '1px solid var(--color-red)',
                  borderRadius: '5px',
                  padding: '4px 10px',
                  fontSize: '0.72rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Clear {selectedState} filter ×
              </button>
            )}
          </div>

          <div style={{ padding: '0.75rem 1.15rem', borderTop: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: '#64748B' }}>
            <span><span style={{ color: 'var(--color-red)' }}>●</span> Sample rail-served corridor parcel</span>
            <span>Click state to filter</span>
          </div>
        </div>

        {/* RIGHT: Bright Property Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {filteredResults.length === 0 ? (
            <div className="ss-card" style={{ padding: '2rem', textAlign: 'center' }}>
              <h4 style={{ marginBottom: '0.5rem' }}>No parcels match those filters</h4>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginBottom: '1rem' }}>
                Clear a filter or submit your operation requirements below — Coast Road Capital sources off-market rail parcels nationwide.
              </p>
              <button type="button" onClick={handleClearFilters} className="btn btn-primary btn-sm">
                Show All Sample Properties
              </button>
            </div>
          ) : (
            filteredResults.map(({ prop, fit }) => {
              const isSaved = savedRefs.includes(prop.ref);
              const trackLabel =
                prop.infra.st === 'existing' ? 'Track in place' : prop.infra.st === 'dormant' ? 'Dormant track' : 'New track needed';
              return (
                <div
                  key={prop.ref}
                  className={`ss-prop-card ${hoveredRef === prop.ref ? 'hl' : ''}`}
                  onMouseEnter={() => setHoveredRef(prop.ref)}
                  onMouseLeave={() => setHoveredRef(null)}
                  onClick={() => setDrawerProp(prop)}
                >
                  <div className="ss-prop-card-inner">
                    {/* Distinct Unstretched Schematic Blueprint per Parcel */}
                    <ParcelSchematic prop={prop} />

                    <div className="ss-prop-body">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.4rem' }}>
                        <div style={{ minWidth: 0 }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#64748B', display: 'block' }}>
                            {prop.ref} &bull; {prop.rail.corridor}
                          </span>
                          <h4 style={{ fontSize: '1.05rem', margin: '2px 0', color: '#0A0A09' }}>{prop.name}</h4>
                          <span style={{ fontSize: '0.82rem', color: '#64748B' }}>{prop.loc}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => toggleSave(prop.ref, e)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: '5px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            border: isSaved ? '1px solid var(--color-red)' : '1px solid #CBD5E1',
                            backgroundColor: isSaved ? 'var(--color-red-light)' : '#F8FAFC',
                            color: isSaved ? 'var(--color-red)' : '#475569',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            flexShrink: 0,
                          }}
                        >
                          <Bookmark size={12} />
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                      </div>

                      <div className="ss-prop-metrics">
                        <div>
                          <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>To Track</span>
                          <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: '#0A0A09' }}>{prop.rail.dist} ft</strong>
                        </div>
                        <div>
                          <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Land</span>
                          <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: '#0A0A09' }}>{prop.parcel.acres} acres</strong>
                        </div>
                        <div>
                          <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block' }}>Building</span>
                          <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: '#0A0A09' }}>
                            {prop.building.sf ? `${nf(prop.building.sf)} sf` : 'Land only'}
                          </strong>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '3px 8px',
                              borderRadius: '4px',
                              backgroundColor: '#F1F5F9',
                              color: '#334155',
                            }}
                          >
                            {trackLabel}
                          </span>
                          {fit.label !== 'Requirements not specified' && (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: '4px',
                                backgroundColor:
                                  fit.tier === 'match'
                                    ? 'var(--color-emerald-subtle)'
                                    : fit.tier === 'pot'
                                    ? 'var(--color-amber-subtle)'
                                    : 'var(--color-red-light)',
                                color:
                                  fit.tier === 'match'
                                    ? 'var(--color-emerald)'
                                    : fit.tier === 'pot'
                                    ? 'var(--color-amber)'
                                    : 'var(--color-red)',
                              }}
                            >
                              {fit.label}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-red)' }}>
                          Inspect Parcel &amp; Plan Track →
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* BRIGHT SLIDE-OVER PROPERTY DRAWER */}
      {drawerProp && (
        <>
          <div className="ss-drawer-scrim" onClick={() => setDrawerProp(null)} />
          <div className="ss-drawer" role="dialog" aria-modal="true" aria-label={drawerProp.name}>
            <div style={{ backgroundColor: '#FAF9F7', color: '#0A0A09', padding: '1.5rem 1.75rem', position: 'relative', borderBottom: '2px solid var(--color-red)' }}>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setDrawerProp(null)}
                style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  width: '34px',
                  height: '34px',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  color: '#0A0A09',
                  cursor: 'pointer',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <X size={16} />
              </button>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-red)', letterSpacing: '0.06em' }}>
                {drawerProp.ref} &bull; {drawerProp.rail.corridor.toUpperCase()}
              </span>
              <h3 style={{ color: '#0A0A09', fontSize: '1.4rem', margin: '0.35rem 0 0.25rem', paddingRight: '2.5rem' }}>{drawerProp.name}</h3>
              <span style={{ fontSize: '0.88rem', color: '#475569' }}>{drawerProp.loc}</span>
            </div>

            <div style={{ padding: '1.5rem 1.75rem' }}>
              <div className="ss-drawer-actions" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '1.35rem' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', fontSize: '0.84rem' }}
                  onClick={() => {
                    onPlanTrackForProperty(drawerProp);
                    setDrawerProp(null);
                  }}
                >
                  <span>Plan Track for This Site</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ width: '100%', justifyContent: 'center', fontSize: '0.84rem' }}
                  onClick={() => {
                    onFocusOnAerialMap(drawerProp);
                    setDrawerProp(null);
                  }}
                >
                  <MapPin size={15} />
                  Inspect on Satellite Map
                </button>
              </div>

              <div className="ss-card" style={{ padding: '1rem 1.15rem', marginBottom: '1.25rem' }}>
                {[
                  ['Rail Proximity', `~${drawerProp.rail.dist} ft to centerline`],
                  [
                    'On-Site Track',
                    drawerProp.infra.trackFt > 0
                      ? `${nf(drawerProp.infra.trackFt)} ft (${drawerProp.infra.turnout})`
                      : `None — est. ~${nf(trackFeetFor(drawerProp.rail.dist).est)} ft to reach property`,
                  ],
                  ['Parcel Size', `${drawerProp.parcel.acres} acres`],
                  ['Building', drawerProp.building.sf ? `${nf(drawerProp.building.sf)} sq ft` : 'Land only (build to suit)'],
                  ['Weight & Plate', `${nf(drawerProp.caps.weight * 1000)} lb GRL • Plate ${drawerProp.caps.plate}`],
                  ['Highway Access', drawerProp.road.text],
                  ['Zoning', drawerProp.zoning.d],
                ].map(([label, val]) => (
                  <div key={label} className="ss-metric-row">
                    <span className="ss-metric-label">{label}</span>
                    <span className="ss-metric-val">{val}</span>
                  </div>
                ))}
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <h5 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', letterSpacing: '0.07em', color: '#64748B', marginBottom: '0.6rem' }}>
                  ITEMS REQUIRING RAILROAD &amp; FIELD VERIFICATION
                </h5>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {drawerProp.verify.map((v, i) => (
                    <div key={i} style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', fontSize: '0.86rem', color: '#334155' }}>
                      <CheckCircle2 size={15} style={{ color: 'var(--color-red)', flexShrink: 0, marginTop: '3px' }} />
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <p style={{ fontSize: '0.78rem', color: '#64748B', fontFamily: 'var(--font-mono)' }}>
                Note: Distances &amp; track figures shown are preliminary desktop baseline figures. Active rail service requires confirmation with the serving railroad.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
