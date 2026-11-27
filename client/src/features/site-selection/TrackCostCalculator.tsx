import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, ArrowRight, Info } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { ESTIMATOR_EQUIPMENT_DATA } from '../../data/estimatorData';
import { CARS_CATALOG } from './siteSelectionData';
import { calculateTrackBudget, nf, usdK } from './trackMath';
import type { PlannerSyncState } from './SpurAlignmentPlanner';

interface TrackCostCalculatorProps {
  syncedLayout: PlannerSyncState | null;
  onAddEstimateToRequest: (estimateSummary: string) => void;
}

export const TrackCostCalculator: React.FC<TrackCostCalculatorProps> = ({ syncedLayout, onAddEstimateToRequest }) => {
  const { cms } = useCms();
  const [workType, setWorkType] = useState<'new' | 'rehab'>('new');
  const [trackFt, setTrackFt] = useState<number>(1400);
  const [carKey, setCarKey] = useState<string>('box50');
  const [turnouts, setTurnouts] = useState<number>(1);
  const [crossings, setCrossings] = useState<number>(0);

  useEffect(() => {
    if (!syncedLayout) return;
    setWorkType('new');
    setTrackFt(Math.max(200, Math.min(6000, syncedLayout.totalTrackFt)));
    setCarKey(syncedLayout.carKey);
    setTurnouts(Math.min(2, Math.max(0, syncedLayout.turnoutsCount)));
  }, [syncedLayout]);

  const budget = useMemo(
    () =>
      calculateTrackBudget({
        workType,
        trackFt,
        turnouts,
        crossings,
        earthFactor: 1.25,
        carKey,
        costOverrides: cms.siteSelection?.trackCostConstants,
      }),
    [workType, trackFt, turnouts, crossings, carKey, cms.siteSelection?.trackCostConstants]
  );

  const selectedCar = CARS_CATALOG[carKey] || CARS_CATALOG.box50;

  // Match CRC's existing fleet leasing estimator data + Admin CMS overrides
  const fleetLeaseBenchmark = useMemo(() => {
    const baseItem =
      ESTIMATOR_EQUIPMENT_DATA.find((item) => item.slug === selectedCar.estimatorSlug || item.id === selectedCar.estimatorSlug) ||
      ESTIMATOR_EQUIPMENT_DATA[0];
    const ratesMap = new Map(cms.costEstimator?.categoryRates?.map((r) => [r.id, r]) || []);
    const customRate = ratesMap.get(baseItem.slug) || ratesMap.get(baseItem.id);

    const netPerCar: [number, number] = customRate
      ? [customRate.baseNetMin, customRate.baseNetMax]
      : baseItem.baseMonthlyNet;
    const fullPerCar: [number, number] = customRate
      ? [customRate.baseFullMin, customRate.baseFullMax]
      : baseItem.baseMonthlyFull;
    const truckEq = customRate?.truckloadEquivalent ?? baseItem.truckloadEquivalent;
    const payloadTons = customRate?.avgPayloadTons ?? baseItem.avgPayloadTons;

    const activeCars = Math.max(1, budget.carsHeld);
    return {
      categoryName: baseItem.name,
      netPerCar,
      fullPerCar,
      fleetFullLo: fullPerCar[0] * activeCars,
      fleetFullHi: fullPerCar[1] * activeCars,
      truckEq,
      payloadTons,
    };
  }, [selectedCar.estimatorSlug, cms.costEstimator?.categoryRates, budget.carsHeld]);

  const advisories = useMemo(() => {
    const notes: { tone: 'warn' | 'info'; text: string }[] = [];
    if (trackFt < 900 && workType === 'new') {
      notes.push({
        tone: 'warn',
        text: 'Under ~900 ft of new track, turnout geometry, clearance point buffer, and a workable cut of cars may be tight. Parcel geometry governs alignment.',
      });
    }
    if (turnouts === 0) {
      notes.push({
        tone: 'info',
        text: 'No new turnout is included. This assumes an existing railroad switch connection in serviceable condition, which requires field verification.',
      });
    }
    if (crossings > 0) {
      notes.push({
        tone: 'warn',
        text: 'Road grade crossing costs vary significantly depending on railroad & DOT surface, flashing light, and gate requirements.',
      });
    }
    return notes;
  }, [trackFt, workType, turnouts, crossings]);

  const estimateQueryLink = `/cost-estimator?category=${encodeURIComponent(selectedCar.estimatorSlug)}&quantity=${
    syncedLayout?.unsureCars ? 'unsure' : Math.max(1, budget.carsHeld)
  }`;

  const handleCarryToRequest = () => {
    const fleetLine = syncedLayout?.unsureCars
      ? `- Railcar lease benchmark (${fleetLeaseBenchmark.categoryName}): $${nf(fleetLeaseBenchmark.fullPerCar[0])}–$${nf(fleetLeaseBenchmark.fullPerCar[1])}/car/mo full-service (car count flexible)`
      : `- Railcar lease benchmark (${Math.max(1, budget.carsHeld)} × ${fleetLeaseBenchmark.categoryName}): $${nf(fleetLeaseBenchmark.fleetFullLo)}–$${nf(fleetLeaseBenchmark.fleetFullHi)}/mo full-service`;
    const summary = [
      `[Track Infrastructure Budget Estimate]`,
      `- Scope: ${workType === 'new' ? 'New track construction' : 'Track rehabilitation'} (${nf(trackFt)} ft)`,
      `- Railroad connections: ${turnouts} turnout${turnouts === 1 ? '' : 's'}, ${crossings} road crossing${crossings === 1 ? '' : 's'}`,
      `- Design equipment: ${selectedCar.name} (~${budget.carsHeld} car spots)`,
      `- Planning range: ${usdK(budget.totalLo)} – ${usdK(budget.totalHi)} (incl. ${budget.softPct}% engineering/permitting)`,
      fleetLine,
    ].join('\n');
    onAddEstimateToRequest(summary);
  };

  return (
    <div id="track-cost-calculator">
      <div style={{ marginBottom: '1.35rem' }}>
        <span className="eyebrow" style={{ marginBottom: '0.35rem' }}>
          {cms.siteSelection?.stepsCopy?.step3Eyebrow || 'Step 3 • Track Infrastructure Budget Range'}
        </span>
        <h2 style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2rem)', margin: '0 0 0.5rem 0', color: '#0A0A09' }}>
          {cms.siteSelection?.stepsCopy?.step3Title || 'Get a Track Construction Range Before You Commit'}
        </h2>
        <p style={{ fontSize: '0.96rem', color: '#475569', maxWidth: '680px', margin: 0 }}>
          {cms.siteSelection?.stepsCopy?.step3Desc ||
            'A planning-grade budget based on your drawn layout or custom specifications. Includes engineering, permitting, and railroad review allowances.'}
        </p>
      </div>

      <div className="ss-calc-shell">
        {/* LEFT: Inputs */}
        <div className="ss-calc-inputs">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.15rem', margin: 0, color: '#0A0A09' }}>Project Scope &amp; Parameters</h3>
            {syncedLayout && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: 'var(--color-emerald)',
                  backgroundColor: 'var(--color-emerald-subtle)',
                  border: '1px solid var(--color-emerald-border)',
                  padding: '3px 8px',
                  borderRadius: '4px',
                }}
              >
                Synced From Layout
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div>
              <label htmlFor="calc-work-type" className="form-label" style={{ fontSize: '0.84rem' }}>
                What are you doing?
              </label>
              <select id="calc-work-type" className="form-control" value={workType} onChange={(e) => setWorkType(e.target.value as 'new' | 'rehab')}>
                <option value="new">Building new track</option>
                <option value="rehab">Repairing / rehabilitating existing track</option>
              </select>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.35rem' }}>
                <label htmlFor="calc-ft" className="form-label" style={{ fontSize: '0.84rem', margin: 0 }}>
                  Total Track Length (feet)
                </label>
                <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem', color: 'var(--color-red)' }}>
                  {nf(trackFt)} ft
                </strong>
              </div>
              <input
                id="calc-ft"
                type="range"
                min={200}
                max={6000}
                step={100}
                value={trackFt}
                onChange={(e) => setTrackFt(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--color-red)' }}
              />
            </div>

            <div>
              <label htmlFor="calc-car" className="form-label" style={{ fontSize: '0.84rem' }}>
                Design Railcar Type
              </label>
              <select id="calc-car" className="form-control" value={carKey} onChange={(e) => setCarKey(e.target.value)}>
                {Object.values(CARS_CATALOG).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.name} ({c.len} ft)
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label htmlFor="calc-turn" className="form-label" style={{ fontSize: '0.84rem' }}>
                  Railroad Turnout Connection
                </label>
                <select id="calc-turn" className="form-control" value={turnouts} onChange={(e) => setTurnouts(Number(e.target.value))}>
                  <option value={0}>0 — Already connected</option>
                  <option value={1}>1 — New turnout connection</option>
                  <option value={2}>2 — Double-ended / runaround</option>
                </select>
              </div>

              <div>
                <label htmlFor="calc-cross" className="form-label" style={{ fontSize: '0.84rem' }}>
                  Roads the Track Crosses
                </label>
                <select id="calc-cross" className="form-control" value={crossings} onChange={(e) => setCrossings(Number(e.target.value))}>
                  <option value={0}>0 road crossings</option>
                  <option value={1}>1 grade crossing</option>
                  <option value={2}>2 grade crossings</option>
                  <option value={3}>3 grade crossings</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', paddingTop: '0.5rem' }}>
              <button type="button" onClick={handleCarryToRequest} className="btn btn-primary" style={{ flex: 1 }}>
                Add Estimate to Request
              </button>
              <Link to={estimateQueryLink} className="btn btn-outline" style={{ flex: 1 }}>
                <Calculator size={15} />
                Railcar Lease Cost Estimator
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        {/* RIGHT: Bright Executive Output Card */}
        <div className="ss-calc-output">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
            <h3 style={{ color: '#0A0A09', fontSize: '1.15rem', margin: 0 }}>Estimated Planning Range</h3>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: '4px',
                backgroundColor: 'var(--color-red-light)',
                color: 'var(--color-red)',
              }}
            >
              BUDGETARY ONLY
            </span>
          </div>
          <p style={{ fontSize: '0.84rem', color: '#64748B', marginBottom: '1.25rem' }}>
            Includes track materials, installation, engineering, permitting, and railroad coordination.
          </p>

          {/* Headline Range */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '8px',
              padding: '1rem 1.15rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '1rem',
            }}
          >
            <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#334155' }}>Estimated Construction Range</span>
            <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)', color: 'var(--color-red)' }}>
              {usdK(budget.totalLo)} – {usdK(budget.totalHi)}
            </strong>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: '0.6rem 0',
              borderBottom: '1px solid #E2E8F0',
            }}
          >
            <div>
              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0A0A09', display: 'block' }}>Railcar Spotting Capacity</span>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                {turnouts > 0
                  ? `${nf(budget.usableFt)} ft loadable after clearance lead • ${selectedCar.len} ft/car`
                  : `${selectedCar.name} • ${selectedCar.len} ft over couplers`}
              </span>
            </div>
            <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '1.05rem', color: '#0A0A09' }}>
              {syncedLayout?.unsureCars ? `${budget.carsHeld} cars (Flexible)` : `${budget.carsHeld} cars`}
            </strong>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: '0.6rem 0 0.85rem',
              borderBottom: '1px solid #E2E8F0',
            }}
          >
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0A0A09' }}>Midpoint Cost Per Car Spot</span>
            <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '1.02rem', color: '#334155' }}>
              {budget.costPerSpot != null ? usdK(budget.costPerSpot) : '—'}
            </strong>
          </div>

          {/* Live CRC Fleet Lease Benchmark (Synced with Admin CMS & Fleet Cost Estimator) */}
          <div
            style={{
              marginTop: '0.9rem',
              marginBottom: '0.95rem',
              padding: '0.8rem 0.95rem',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderLeft: '3px solid var(--color-red)',
              borderRadius: '6px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0A0A09' }}>
                Paired Fleet Lease Rate ({fleetLeaseBenchmark.categoryName})
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-red)' }}>
                ${nf(fleetLeaseBenchmark.fullPerCar[0])}–${nf(fleetLeaseBenchmark.fullPerCar[1])}/car/mo
              </span>
            </div>
            <p style={{ fontSize: '0.74rem', color: '#64748B', margin: '0.25rem 0 0' }}>
              {syncedLayout?.unsureCars
                ? `Full-Service CRC lease rate (Net: $${nf(fleetLeaseBenchmark.netPerCar[0])}–$${nf(fleetLeaseBenchmark.netPerCar[1])}/car/mo). ~${fleetLeaseBenchmark.payloadTons} tons & ~${fleetLeaseBenchmark.truckEq} trucks displaced per railcar.`
                : `Est. $${nf(fleetLeaseBenchmark.fleetFullLo)}–$${nf(fleetLeaseBenchmark.fleetFullHi)}/mo Full-Service for ${Math.max(1, budget.carsHeld)} cars (Net: $${nf(fleetLeaseBenchmark.netPerCar[0])}–$${nf(fleetLeaseBenchmark.netPerCar[1])}/car/mo • ~${fleetLeaseBenchmark.truckEq} trucks/car).`}
            </p>
          </div>

          {/* Itemized Breakdown */}
          <div style={{ marginTop: '0.5rem' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.7rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#64748B',
                display: 'block',
                marginBottom: '0.4rem',
              }}
            >
              WHERE THE COST GOES
            </span>
            {budget.lines.map((line) => (
              <div
                key={line.name}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '1rem',
                  padding: '0.55rem 0',
                  borderBottom: '1px solid #E2E8F0',
                  fontSize: '0.84rem',
                }}
              >
                <div>
                  <span style={{ color: '#0A0A09', fontWeight: 600, display: 'block' }}>{line.name}</span>
                  <span style={{ fontSize: '0.74rem', color: '#64748B' }}>{line.detail}</span>
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0A0A09', whiteSpace: 'nowrap' }}>
                  {usdK(line.lo)} – {usdK(line.hi)}
                </span>
              </div>
            ))}
          </div>

          {advisories.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem' }}>
              {advisories.map((n, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderLeft: `3px solid ${n.tone === 'warn' ? '#D97706' : '#2563EB'}`,
                    borderRadius: '6px',
                    padding: '0.6rem 0.85rem',
                    fontSize: '0.78rem',
                    color: '#334155',
                    lineHeight: 1.5,
                    display: 'flex',
                    gap: '0.5rem',
                    alignItems: 'flex-start',
                  }}
                >
                  <Info size={14} style={{ flexShrink: 0, marginTop: '2px', color: n.tone === 'warn' ? '#D97706' : '#2563EB' }} />
                  <span>{n.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
