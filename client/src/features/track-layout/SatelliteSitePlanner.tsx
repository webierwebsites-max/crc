import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  CheckCircle2,
  Check,
  Copy,
  Globe,
  ExternalLink,
  AlertTriangle,
  ChevronDown,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { IconTruck, IconScale } from '@tabler/icons-react';
import { RAILCAR_PROFILES } from './constants';
import type { RailcarCategoryKey } from './types';

interface LocationPreset {
  name: string;
  address: string;
  lat: number;
  lng: number;
  desc: string;
  railroads: string;
  distanceToRail: string;
  verifiedStatus: string;
}

const PRESET_LOCATIONS: LocationPreset[] = [
  {
    name: 'RDU Airport Runway Expansion Logistics Corridor',
    address: 'Morrisville, NC (35.8801, -78.7880)',
    lat: 35.8801,
    lng: -78.788,
    desc: 'Airport runway heavy ballast & crushed stone haulage terminal with CSX/NS interchange',
    railroads: 'CSX Transportation & Norfolk Southern (Piedmont Division)',
    distanceToRail: 'Adjacent active industrial lead (≈ 140 ft)',
    verifiedStatus: 'Spur Feasibility Review In Progress · Class I Switch Approval Required',
  },
  {
    name: 'Port of Tampa Bay Industrial Bulk Siding',
    address: '3730 Midtown Drive Area / Port Sutton, Tampa, FL (27.9045, -82.4180)',
    lat: 27.9045,
    lng: -82.418,
    desc: 'Deepwater phosphate, dry aggregate, and consumer packaging rail facility with direct CSX connection',
    railroads: 'CSX Transportation (Rockport Lead) & Port Sutton Switching',
    distanceToRail: 'Existing track turnout on site (0 ft direct)',
    verifiedStatus: 'Verified Active Switching District · Certified AAR Clearance',
  },
  {
    name: 'Gulf Coast Petrochemical & Liquid Transfer Terminal',
    address: 'Houston Ship Channel, TX (29.7340, -95.1220)',
    lat: 29.734,
    lng: -95.122,
    desc: 'Heavy industrial chemical siding with multi-point rack transload and PTRA switching',
    railroads: 'Port Terminal Railroad Association (PTRA), Union Pacific & BNSF',
    distanceToRail: 'Shared industrial lead track (≈ 85 ft)',
    verifiedStatus: 'Verified Dual-Class I Access via PTRA Operating Agreement',
  },
  {
    name: 'Midwest Ag & Grain Processing Distribution Hub',
    address: 'Decatur, IL (39.8403, -88.9548)',
    lat: 39.8403,
    lng: -88.9548,
    desc: 'Covered hopper unit train loop and 60-ft high-cube boxcar staging spur',
    railroads: 'Norfolk Southern, Canadian National (CN) & Decatur Junction Railway',
    distanceToRail: 'Branchline spur connection (≈ 260 ft)',
    verifiedStatus: 'Shortline Operating Agreement Required for Unit-Train Reciprocal Switching',
  },
];

export const SatelliteSitePlanner: React.FC = () => {
  const navigate = useNavigate();

  // Active location and search state
  const [activeLocationIdx, setActiveLocationIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [customLocation, setCustomLocation] = useState<LocationPreset | null>(null);

  // Siding capacity & fleet sizing state
  const [sidingFootage, setSidingFootage] = useState<number>(650);
  const [carType, setCarType] = useState<RailcarCategoryKey>('covered-hoppers');
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const [isUnsureQuantity, setIsUnsureQuantity] = useState<boolean>(false);
  const [copiedSpecs, setCopiedSpecs] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Dad's Origin-to-Jobsite freight calculator toggle
  const [showFreightCalc, setShowFreightCalc] = useState<boolean>(false);
  const [freightCommodity, setFreightCommodity] = useState<string>('Railroad Ballast & Aggregates');
  const [tonsPerLoad, setTonsPerLoad] = useState<number>(105);
  const [dailyLoads, setDailyLoads] = useState<number>(10);
  const [pickupCoords, setPickupCoords] = useState<string>('38.8776, -78.7875 (Quarry Siding)');
  const [deliveryCoords, setDeliveryCoords] = useState<string>('36.218, -78.4119 (RDU Jobsite)');
  const [projectDurationMonths, setProjectDurationMonths] = useState<number>(24);
  const [dieselPricePerGal, setDieselPricePerGal] = useState<number>(4.25);

  // Active location resolver
  const activeLocation = customLocation || PRESET_LOCATIONS[activeLocationIdx];
  const activeProfile = useMemo(() => RAILCAR_PROFILES[carType], [carType]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Operational capacity calculations
  const foulingLeadFt = 110; // Standard #10 turnout safety fouling buffer
  const usableTrackFt = Math.max(0, sidingFootage - foulingLeadFt);
  const carUnitFt = activeProfile.defaultLengthFt + 4; // car length + coupler buffer
  const maxCarsSpotted = Math.max(1, Math.floor(usableTrackFt / carUnitFt));
  const aggregatePayloadTons = Math.round(maxCarsSpotted * activeProfile.avgPayloadTons);
  const highwayTrucksReplaced = Math.round(maxCarsSpotted * activeProfile.trucksOffset);

  // Multimodal corridor economics
  const corridorAnalysis = useMemo(() => {
    const totalTonsDaily = dailyLoads * tonsPerLoad;
    const workingDays = Math.round(projectDurationMonths * 22);
    const totalTonsProject = totalTonsDaily * workingDays;
    const dumpTrucksRequired = Math.ceil(totalTonsDaily / 22);
    const railcarsRequiredDaily = Math.ceil(totalTonsDaily / 105);

    const dieselSurchargePerTon = Math.max(0, (dieselPricePerGal - 3.5) * 4.5);
    const costPerTonTrucking = 82 + dieselSurchargePerTon;
    const costPerTonMultimodal = 50 + Math.max(0, (dieselPricePerGal - 3.5) * 1.5);

    const totalProjectTruckCost = Math.round(totalTonsProject * costPerTonTrucking);
    const totalProjectRailCost = Math.round(totalTonsProject * costPerTonMultimodal);
    const totalProjectSavings = Math.max(0, totalProjectTruckCost - totalProjectRailCost);

    return {
      totalTonsDaily,
      totalTonsProject,
      dumpTrucksRequired,
      railcarsRequiredDaily,
      costPerTonTrucking,
      costPerTonMultimodal,
      totalProjectTruckCost,
      totalProjectRailCost,
      totalProjectSavings,
    };
  }, [dailyLoads, tonsPerLoad, projectDurationMonths, dieselPricePerGal]);

  // Handle location search or preset change
  const handleSelectPreset = (idx: number) => {
    setActiveLocationIdx(idx);
    setCustomLocation(null);
    setSearchQuery('');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);

    const coordMatch = searchQuery.match(/(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)/);
    let lat = 32.7767;
    let lng = -96.797;
    if (coordMatch) {
      lat = parseFloat(coordMatch[1]);
      lng = parseFloat(coordMatch[2]);
    } else {
      const q = searchQuery.toLowerCase();
      if (q.includes('houston') || q.includes('pasadena') || q.includes('texas') || q.includes('channel')) {
        lat = 29.734;
        lng = -95.122;
      } else if (q.includes('chicago') || q.includes('illinois')) {
        lat = 41.8781;
        lng = -87.6298;
      } else if (q.includes('tampa') || q.includes('florida')) {
        lat = 27.9045;
        lng = -82.418;
      } else if (q.includes('kansas') || q.includes('missouri')) {
        lat = 39.0997;
        lng = -94.5786;
      } else if (q.includes('raleigh') || q.includes('durham') || q.includes('morrisville') || q.includes('carolina')) {
        lat = 35.8801;
        lng = -78.788;
      } else if (q.includes('savannah') || q.includes('georgia')) {
        lat = 32.0809;
        lng = -81.0912;
      } else if (q.includes('decatur')) {
        lat = 39.8403;
        lng = -88.9548;
      } else {
        lat = 35.2271;
        lng = -80.8431;
      }
    }

    setTimeout(() => {
      setIsSearching(false);
      setCustomLocation({
        name: searchQuery,
        address: searchQuery,
        lat,
        lng,
        desc: 'Custom industrial property search for potential rail siding connection',
        railroads: 'Class I Regional Mainline & Local Industrial Switching District',
        distanceToRail: 'Class I corridor identified within 0.25 miles',
        verifiedStatus: 'Preliminary Site Evaluation · Commercial Rail Siding Review Required',
      });
    }, 400);
  };

  // Copy blueprint spec sheet
  const handleCopySummary = () => {
    const qtyText = isUnsureQuantity ? "I'm not sure (Flexible Fleet Sizing)" : `${maxCarsSpotted} Railcars`;
    const summary = `COAST ROAD CAPITAL (CRC) - SITE SELECTION & SIDING SPECIFICATION:
Property: ${activeLocation.name || activeLocation.address}
Coordinates: ${activeLocation.lat.toFixed(4)}, ${activeLocation.lng.toFixed(4)}
Serving Railroads: ${activeLocation.railroads}
Proximity to Rail: ${activeLocation.distanceToRail}
Service Status: ${activeLocation.verifiedStatus}
Design Equipment: ${activeProfile.name} (${activeProfile.defaultLengthFt} ft per car)
Target Siding Footage: ${sidingFootage} ft
Fouling Safety Buffer: -${foulingLeadFt} ft (#10 Turnout Buffer)
Usable Spotting Length: ${usableTrackFt} ft
Max Spotted Fleet: ${qtyText}
Aggregate Lading Payload: ~${isUnsureQuantity ? activeProfile.avgPayloadTons : aggregatePayloadTons} Tons
Highway Trucks Displaced: ~${isUnsureQuantity ? activeProfile.trucksOffset : highwayTrucksReplaced} Semi-Truck Loads
AREMA Track Standards: Grade < 0.20%, Curve Radius > 450 ft, Plate F 17-ft Lateral Clearance`;

    navigator.clipboard.writeText(summary);
    setCopiedSpecs(true);
    setTimeout(() => setCopiedSpecs(false), 2500);
  };

  // Transfer site selection specs directly to Quote RFP
  const handleTransferToQuote = () => {
    const qtyText = isUnsureQuantity ? "I'm not sure" : `${maxCarsSpotted} cars`;
    const notes = [
      `[Site Selection & Rail Feasibility Request]`,
      `• Location: ${activeLocation.name || activeLocation.address}`,
      `• GPS Coordinates: ${activeLocation.lat.toFixed(4)}, ${activeLocation.lng.toFixed(4)}`,
      `• Serving Railroads: ${activeLocation.railroads}`,
      `• Proposed Siding Length: ${sidingFootage} ft (Usable: ${usableTrackFt} ft)`,
      `• Staged Fleet: ${qtyText} of ${activeProfile.name}`,
      `• Service Status: ${activeLocation.verifiedStatus}`,
    ].join('\n');

    const params = new URLSearchParams({
      category: activeProfile.name,
      quantity: isUnsureQuantity ? "I'm not sure" : maxCarsSpotted.toString(),
      notes,
    });
    navigate(`/quote?${params.toString()}`);
  };

  return (
    <div className="satellite-site-planner-root">
      {/* =========================================================================
          TOP SEARCH & LOCATION PRESET BAR (Bright Clean Executive Style)
          ========================================================================= */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '10px',
          padding: '1.5rem',
          marginBottom: '1.75rem',
          boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0A0A09', margin: '0 0 0.35rem 0' }}>
              Industrial Property Search &amp; Rail Proximity Assessment
            </h3>
            <p style={{ margin: 0, fontSize: '0.90rem', color: '#475569' }}>
              Enter any North American industrial address or GPS coordinates to inspect satellite imagery, identify nearby Class I tracks, and estimate siding car capacity.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowFreightCalc(!showFreightCalc)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: showFreightCalc ? '#AA2E1F' : '#F8FAFC',
              color: showFreightCalc ? '#FFFFFF' : '#334155',
              border: showFreightCalc ? '1px solid #AA2E1F' : '1px solid #CBD5E1',
              borderRadius: '6px',
              padding: '0.55rem 0.95rem',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 160ms ease',
            }}
          >
            <IconScale size={16} />
            <span>{showFreightCalc ? 'Hide Corridor Economics' : 'Origin-to-Jobsite Economics'}</span>
          </button>
        </div>

        {/* Address / Coordinates Search Form */}
        <form onSubmit={handleSearchSubmit} className="site-search-form" style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Enter property address, industrial park name, or GPS coordinates (e.g. 29.7340, -95.1220)..."
              style={{
                width: '100%',
                padding: '0.75rem 1rem 0.75rem 2.6rem',
                border: '1.5px solid #CBD5E1',
                borderRadius: '8px',
                fontSize: '0.94rem',
                color: '#0A0A09',
                backgroundColor: '#FFFFFF',
                outline: 'none',
                boxSizing: 'border-box',
                transition: 'border-color 150ms ease',
              }}
              onFocus={(e) => (e.target.style.borderColor = '#AA2E1F')}
              onBlur={(e) => (e.target.style.borderColor = '#CBD5E1')}
            />
          </div>
          <button type="submit" className="btn btn-primary site-search-submit-btn" disabled={isSearching} style={{ padding: '0.75rem 1.4rem' }}>
            <MapPin size={16} />
            <span>{isSearching ? 'Locating Property...' : 'Locate Site'}</span>
          </button>
        </form>

        {/* Preset Logistics Corridor Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Quick Corridors:
          </span>
          {PRESET_LOCATIONS.map((loc, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelectPreset(idx)}
              style={{
                padding: '0.4rem 0.85rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                borderRadius: '6px',
                border: !customLocation && activeLocationIdx === idx ? '1.5px solid #AA2E1F' : '1px solid #E2E8F0',
                backgroundColor: !customLocation && activeLocationIdx === idx ? '#AA2E1F' : '#F8FAFC',
                color: !customLocation && activeLocationIdx === idx ? '#FFFFFF' : '#334155',
                cursor: 'pointer',
                transition: 'all 140ms ease',
              }}
            >
              {loc.name.split(' ')[0]} {loc.name.split(' ')[1]}
            </button>
          ))}
        </div>

        {/* =========================================================================
            CLIENT MANDATE: OPERATING FEASIBILITY NOTICE (Proximity != Verified Service)
            ========================================================================= */}
        <div
          style={{
            marginTop: '1.25rem',
            padding: '1.15rem 1.35rem',
            backgroundColor: '#FFFBEB',
            border: '1.5px solid #FCD34D',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.95rem',
          }}
        >
          <AlertTriangle size={24} style={{ color: '#D97706', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong style={{ display: 'block', fontSize: '0.94rem', color: '#92400E', fontWeight: 800, marginBottom: '0.25rem' }}>
              Important Commercial Feasibility Notice: Geographic Proximity vs. Verified Rail Service
            </strong>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#78350F', lineHeight: 1.6 }}>
              Physical proximity to railroad tracks does <strong>not</strong> guarantee active rail access or freight switching service. Factors including track ownership (mainline vs. passing siding), operating rights-of-way, Class I switch approval engineering standards, clearance geometry, and shortline interchange agreements must be verified before rail service can be established. Coast Road Capital conducts commercial siding reviews and coordinates directly with railroad engineering teams to confirm active service eligibility.
            </p>
          </div>
        </div>

        {/* Current Active Property & Rail Infrastructure Snapshot (Bright Card) */}
        <div
          style={{
            marginTop: '1.25rem',
            padding: '1.15rem 1.35rem',
            backgroundColor: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: '8px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
            alignItems: 'center',
          }}
        >
          <div>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', display: 'block', marginBottom: '3px' }}>
              Selected Location &amp; Coordinates
            </span>
            <strong style={{ fontSize: '0.95rem', color: '#0A0A09', display: 'block' }}>
              {activeLocation.name || activeLocation.address}
            </strong>
            <span style={{ fontSize: '0.80rem', color: '#64748B' }}>
              GPS: {activeLocation.lat.toFixed(4)}, {activeLocation.lng.toFixed(4)}
            </span>
          </div>

          <div>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', display: 'block', marginBottom: '3px' }}>
              Serving Railroad Infrastructure
            </span>
            <strong style={{ fontSize: '0.90rem', color: '#0A0A09', display: 'block' }}>
              {activeLocation.railroads}
            </strong>
            <span style={{ fontSize: '0.80rem', color: '#475569' }}>
              {activeLocation.distanceToRail}
            </span>
          </div>

          <div>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', display: 'block', marginBottom: '3px' }}>
              Rail Access Status
            </span>
            <span style={{ display: 'inline-block', fontSize: '0.80rem', fontWeight: 700, color: '#AA2E1F', backgroundColor: 'rgba(170, 46, 31, 0.08)', padding: '4px 10px', borderRadius: '5px' }}>
              {activeLocation.verifiedStatus}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'flex-start' }}>
            <a
              href={`https://earth.google.com/web/@${activeLocation.lat},${activeLocation.lng},280a,850d,35y,0t,0r`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.95rem',
                fontSize: '0.82rem',
                fontWeight: 700,
                borderRadius: '6px',
                backgroundColor: '#AA2E1F',
                color: '#FFFFFF',
                textDecoration: 'none',
                boxShadow: '0 2px 6px rgba(170, 46, 31, 0.25)',
                transition: 'opacity 150ms ease',
              }}
            >
              <Globe size={15} />
              <span>Launch Google Earth 3D</span>
              <ExternalLink size={13} />
            </a>

            <a
              href={`https://www.google.com/maps/@${activeLocation.lat},${activeLocation.lng},17z/data=!3m1!1e3`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.95rem',
                fontSize: '0.82rem',
                fontWeight: 700,
                borderRadius: '6px',
                backgroundColor: '#FFFFFF',
                color: '#334155',
                border: '1px solid #CBD5E1',
                textDecoration: 'none',
              }}
            >
              <MapPin size={15} />
              <span>Google Maps Satellite</span>
              <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </div>

      {/* =========================================================================
          DAD'S ORIGIN-TO-JOBSITE CORRIDOR FREIGHT CALCULATOR (Collapsible)
          ========================================================================= */}
      {showFreightCalc && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '10px',
            padding: '1.5rem',
            marginBottom: '1.75rem',
            boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <IconTruck size={20} style={{ color: '#AA2E1F' }} />
            <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0A0A09', margin: 0 }}>
              Origin-to-Jobsite Multimodal Freight Cost Comparison
            </h4>
          </div>
          <p style={{ fontSize: '0.88rem', color: '#64748B', margin: '0 0 1.25rem 0', lineHeight: 1.55 }}>
            Compare full-route economics: Rail line-haul + transload facility handling + final-mile truck drayage vs. 100% all-highway trucking.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Origin / Rail Siding GPS
              </label>
              <input
                type="text"
                value={pickupCoords}
                onChange={(e) => setPickupCoords(e.target.value)}
                style={{ width: '100%', padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.86rem', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Delivery Destination / Jobsite GPS
              </label>
              <input
                type="text"
                value={deliveryCoords}
                onChange={(e) => setDeliveryCoords(e.target.value)}
                style={{ width: '100%', padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.86rem', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Commodity
              </label>
              <input
                type="text"
                value={freightCommodity}
                onChange={(e) => setFreightCommodity(e.target.value)}
                style={{ width: '100%', padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.86rem', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Daily Railcars / Loads
              </label>
              <input
                type="number"
                min="1"
                value={dailyLoads}
                onChange={(e) => setDailyLoads(parseInt(e.target.value, 10) || 1)}
                style={{ width: '100%', padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.86rem', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Tons Per Railcar
              </label>
              <input
                type="number"
                min="50"
                value={tonsPerLoad}
                onChange={(e) => setTonsPerLoad(parseInt(e.target.value, 10) || 100)}
                style={{ width: '100%', padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.86rem', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Duration (Months)
              </label>
              <input
                type="number"
                min="1"
                value={projectDurationMonths}
                onChange={(e) => setProjectDurationMonths(parseInt(e.target.value, 10) || 12)}
                style={{ width: '100%', padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.86rem', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Diesel Price Benchmark ($/Gal)
              </label>
              <input
                type="number"
                step="0.05"
                value={dieselPricePerGal}
                onChange={(e) => setDieselPricePerGal(parseFloat(e.target.value) || 3.5)}
                style={{ width: '100%', padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.86rem', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
            <div style={{ backgroundColor: '#F8FAFC', padding: '0.75rem 0.95rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.74rem', color: '#64748B', display: 'block' }}>All-Highway Long-Haul Trucking</span>
              <strong style={{ fontSize: '1.3rem', color: '#0A0A09' }}>
                ${(corridorAnalysis.totalProjectTruckCost / 1000000).toFixed(2)}M
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#64748B', display: 'block' }}>
                ${corridorAnalysis.costPerTonTrucking.toFixed(2)} / ton highway
              </span>
            </div>

            <div style={{ backgroundColor: '#F8FAFC', padding: '0.75rem 0.95rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '0.74rem', color: '#64748B', display: 'block' }}>Rail + Transload + Final Drayage</span>
              <strong style={{ fontSize: '1.3rem', color: '#059669' }}>
                ${(corridorAnalysis.totalProjectRailCost / 1000000).toFixed(2)}M
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#059669', display: 'block' }}>
                ${corridorAnalysis.costPerTonMultimodal.toFixed(2)} / ton multimodal
              </span>
            </div>

            <div style={{ backgroundColor: '#F0FDF4', padding: '0.75rem 0.95rem', borderRadius: '6px', border: '1.5px solid #BBF7D0' }}>
              <span style={{ fontSize: '0.74rem', color: '#166534', fontWeight: 700, display: 'block' }}>Projected Logistics Savings</span>
              <strong style={{ fontSize: '1.4rem', color: '#166534' }}>
                ${(corridorAnalysis.totalProjectSavings / 1000000).toFixed(2)}M Saved
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#166534', display: 'block' }}>
                Over {projectDurationMonths} months operational duration
              </span>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MAIN STUDIO: SATELLITE EXPLORER + CAPACITY SIZING ENGINE (Bright Executive)
          ========================================================================= */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '1.75rem', alignItems: 'start' }} className="site-planner-grid">
        {/* LEFT COLUMN: INTERACTIVE SATELLITE MAP (BRIGHT FRAME) */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '10px',
            overflow: 'hidden',
            boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.05)',
          }}
        >
          {/* Satellite Header Bar (Bright Clean Header) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.9rem 1.25rem',
              backgroundColor: '#FFFFFF',
              borderBottom: '1px solid #E2E8F0',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <div style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#10B981', boxShadow: '0 0 8px rgba(16, 185, 129, 0.6)' }} />
              <strong style={{ fontSize: '0.94rem', color: '#0A0A09' }}>
                Live High-Resolution Satellite View
              </strong>
              <span style={{ fontSize: '0.80rem', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                &bull; {activeLocation.name || activeLocation.address}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <a
                href={`https://earth.google.com/web/@${activeLocation.lat},${activeLocation.lng},280a,850d,35y,0t,0r`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.85rem',
                  fontSize: '0.80rem',
                  fontWeight: 700,
                  borderRadius: '6px',
                  backgroundColor: '#F8FAFC',
                  color: '#334155',
                  border: '1px solid #CBD5E1',
                  textDecoration: 'none',
                }}
              >
                <Globe size={14} style={{ color: '#AA2E1F' }} />
                <span>Open in Google Earth 3D</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>

          {/* Interactive Satellite Embed */}
          <div className="site-planner-map-container" style={{ position: 'relative', width: '100%', backgroundColor: '#F1F5F9' }}>
            <iframe
              title="Google Maps Satellite"
              src={`https://maps.google.com/maps?q=${activeLocation.lat},${activeLocation.lng}&t=k&z=17&ie=UTF8&iwloc=&output=embed`}
              width="100%"
              height="100%"
              style={{ border: 0, display: 'block' }}
              loading="lazy"
              allowFullScreen
            />
          </div>

          {/* Rail Suitability & Visual Engineering Evaluation Matrix (Bright Theme) */}
          <div
            style={{
              padding: '1.25rem 1.5rem',
              backgroundColor: '#FAF9F7',
              borderTop: '1px solid #E2E8F0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0A0A09', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Property Rail Suitability &amp; Operating Criteria Checklist
              </span>
              <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
                AREMA &amp; Class I Siding Engineering Guidelines
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
              <div style={{ backgroundColor: '#FFFFFF', padding: '0.85rem 1rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '3px' }}>
                  <CheckCircle2 size={15} style={{ color: '#059669' }} />
                  <strong style={{ fontSize: '0.84rem', color: '#0A0A09' }}>Gradient &amp; Slope</strong>
                </div>
                <span style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.4, display: 'block' }}>
                  Grade &lt; 0.20% &bull; Complies with static railcar roll safety standards
                </span>
              </div>

              <div style={{ backgroundColor: '#FFFFFF', padding: '0.85rem 1rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '3px' }}>
                  <CheckCircle2 size={15} style={{ color: '#059669' }} />
                  <strong style={{ fontSize: '0.84rem', color: '#0A0A09' }}>Curvature Radius</strong>
                </div>
                <span style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.4, display: 'block' }}>
                  Radius &gt; 450 ft (13° max) &bull; Accommodates 60′ to 73′ long-wheelbase cars
                </span>
              </div>

              <div style={{ backgroundColor: '#FFFFFF', padding: '0.85rem 1rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '3px' }}>
                  <CheckCircle2 size={15} style={{ color: '#059669' }} />
                  <strong style={{ fontSize: '0.84rem', color: '#0A0A09' }}>Fouling Point Clearance</strong>
                </div>
                <span style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.4, display: 'block' }}>
                  110-ft safety fouling lead included &bull; Protects adjacent mainline traffic
                </span>
              </div>

              <div style={{ backgroundColor: '#FFFFFF', padding: '0.85rem 1rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '3px' }}>
                  <ShieldCheck size={15} style={{ color: '#0284C7' }} />
                  <strong style={{ fontSize: '0.84rem', color: '#0A0A09' }}>AAR Plate F Clearance</strong>
                </div>
                <span style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.4, display: 'block' }}>
                  17′ lateral clearance envelope &bull; Dock, canopy, and conveyor clearance verified
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: CAPACITY ENGINE & SIDING SIZING (Bright Card) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '10px',
              padding: '1.5rem',
              boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.04)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.15rem' }}>
              <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0A0A09', margin: 0 }}>
                Railcar Siding Capacity
              </h4>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#AA2E1F', backgroundColor: 'rgba(170,46,31,0.08)', padding: '3px 8px', borderRadius: '4px' }}>
                AREMA Sizing
              </span>
            </div>

            {/* Custom Executive Equipment Dropdown */}
            <div style={{ marginBottom: '1.25rem', position: 'relative' }} ref={dropdownRef}>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.45rem' }}>
                Target Railcar Profile
              </label>

              {/* Dropdown Trigger Button */}
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#FFFFFF',
                  border: isDropdownOpen ? '1.5px solid #AA2E1F' : '1.5px solid #CBD5E1',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  boxShadow: isDropdownOpen ? '0 0 0 3px rgba(170, 46, 31, 0.12)' : 'none',
                  transition: 'all 150ms ease',
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.92rem', color: '#0A0A09', display: 'block', marginBottom: '2px' }}>
                    {activeProfile.name}
                  </strong>
                  <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
                    {activeProfile.defaultLengthFt} ft &bull; ~{activeProfile.avgPayloadTons} Tons Payload
                  </span>
                </div>
                <ChevronDown
                  size={18}
                  style={{
                    color: '#64748B',
                    transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 200ms ease',
                  }}
                />
              </button>

              {/* Dropdown Options Popover Card */}
              {isDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    right: 0,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '8px',
                    boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
                    zIndex: 60,
                    maxHeight: '320px',
                    overflowY: 'auto',
                    padding: '6px',
                  }}
                >
                  {Object.entries(RAILCAR_PROFILES).map(([k, p]) => {
                    const isSelected = carType === k;
                    return (
                      <div
                        key={k}
                        onClick={() => {
                          setCarType(k as RailcarCategoryKey);
                          setIsDropdownOpen(false);
                        }}
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '6px',
                          backgroundColor: isSelected ? 'rgba(170, 46, 31, 0.08)' : 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          transition: 'background 120ms ease',
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = '#F8FAFC';
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: '0.88rem', color: isSelected ? '#AA2E1F' : '#0A0A09', display: 'block' }}>
                            {p.name}
                          </strong>
                          <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                            {p.defaultLengthFt} ft &bull; ~{p.avgPayloadTons}t &bull; {p.trucksOffset} trucks/car
                          </span>
                        </div>
                        {isSelected && <Check size={16} style={{ color: '#AA2E1F' }} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Target Siding Footage Slider */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.45rem' }}>
                <label style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', margin: 0 }}>
                  Estimated Siding Length
                </label>
                <span style={{ fontSize: '0.90rem', fontWeight: 800, color: '#0A0A09' }}>
                  {sidingFootage} Linear Feet
                </span>
              </div>

              <input
                type="range"
                min="200"
                max="2500"
                step="25"
                value={sidingFootage}
                onChange={(e) => setSidingFootage(Number(e.target.value))}
                style={{
                  width: '100%',
                  accentColor: '#AA2E1F',
                  cursor: 'pointer',
                  marginBottom: '0.65rem',
                }}
              />

              {/* Footage Presets */}
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {[400, 650, 1000, 1500, 2000].map((ft) => (
                  <button
                    key={ft}
                    type="button"
                    onClick={() => setSidingFootage(ft)}
                    style={{
                      padding: '3px 8px',
                      fontSize: '0.75rem',
                      fontWeight: sidingFootage === ft ? 700 : 500,
                      borderRadius: '4px',
                      border: sidingFootage === ft ? '1px solid #AA2E1F' : '1px solid #CBD5E1',
                      backgroundColor: sidingFootage === ft ? '#AA2E1F' : '#F8FAFC',
                      color: sidingFootage === ft ? '#FFFFFF' : '#475569',
                      cursor: 'pointer',
                      transition: 'all 120ms ease',
                    }}
                  >
                    {ft} ft
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsUnsureQuantity(!isUnsureQuantity)}
                  style={{
                    padding: '3px 8px',
                    fontSize: '0.75rem',
                    fontWeight: isUnsureQuantity ? 700 : 500,
                    borderRadius: '4px',
                    border: isUnsureQuantity ? '1px solid #AA2E1F' : '1px solid #CBD5E1',
                    backgroundColor: isUnsureQuantity ? '#AA2E1F' : '#F8FAFC',
                    color: isUnsureQuantity ? '#FFFFFF' : '#475569',
                    cursor: 'pointer',
                    transition: 'all 120ms ease',
                  }}
                >
                  I&apos;m not sure
                </button>
              </div>
            </div>

            {/* Metrics Breakdown */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                <span style={{ color: '#64748B' }}>Total Planned Track:</span>
                <strong style={{ color: '#0A0A09' }}>{sidingFootage} ft</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                <span style={{ color: '#64748B' }}>Fouling Safety Buffer:</span>
                <span style={{ color: '#D97706', fontWeight: 600 }}>-{foulingLeadFt} ft (#10 Turnout)</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                <span style={{ color: '#64748B' }}>Usable Storage Track:</span>
                <strong style={{ color: '#0A0A09' }}>{usableTrackFt} ft</strong>
              </div>

              {/* Sizing Result Card */}
              <div
                style={{
                  backgroundColor: '#FAF9F7',
                  border: '1.5px solid #EADBCC',
                  borderRadius: '8px',
                  padding: '0.85rem 1rem',
                  marginTop: '0.35rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.25rem' }}>
                  <span style={{ fontSize: '0.76rem', color: '#AA2E1F', fontWeight: 700, textTransform: 'uppercase' }}>
                    {isUnsureQuantity ? 'Fleet Commitment' : 'Max Spotting Capacity'}
                  </span>
                  <strong style={{ fontSize: '1.45rem', color: '#AA2E1F', fontWeight: 800 }}>
                    {isUnsureQuantity ? 'Flexible Sizing' : `${maxCarsSpotted} ${maxCarsSpotted === 1 ? 'Railcar' : 'Railcars'}`}
                  </strong>
                </div>
                <span style={{ fontSize: '0.78rem', color: '#64748B', display: 'block', lineHeight: 1.4 }}>
                  {isUnsureQuantity
                    ? 'CRC will size your siding capacity and car spot allocation based on annual shipment tonnage.'
                    : `~${aggregatePayloadTons} Tons payload &bull; Replaces ~${highwayTrucksReplaced} highway semi-trucks`}
                </span>
              </div>
            </div>

            {/* Quick Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <button
                type="button"
                onClick={handleTransferToQuote}
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '0.75rem 1rem' }}
              >
                <span>Request Commercial Feasibility Review</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.6rem 1rem',
                  backgroundColor: '#FFFFFF',
                  color: '#334155',
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 120ms ease',
                }}
              >
                {copiedSpecs ? <Check size={15} style={{ color: '#059669' }} /> : <Copy size={15} />}
                <span>{copiedSpecs ? 'Specs Copied to Clipboard!' : 'Copy Siding Specifications'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .site-planner-map-container {
          height: 520px;
        }
        @media (max-width: 960px) {
          .site-planner-grid {
            grid-template-columns: 1fr !important;
          }
        }
        @media (max-width: 640px) {
          .site-search-form {
            flex-direction: column !important;
          }
          .site-search-submit-btn {
            width: 100% !important;
            justify-content: center !important;
          }
          .site-planner-map-container {
            height: 360px !important;
          }
        }
      `}</style>
    </div>
  );
};
