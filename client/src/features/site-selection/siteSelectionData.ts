export interface RailcarSpec {
  key: string;
  name: string;
  len: number; // feet over couplers
  grl: number; // gross rail load in thousands of lbs (263 or 286)
  lite: number; // lightweight tare in thousands of lbs
  plate: 'B' | 'C' | 'F';
  aar: string;
  commodities: string;
  estimatorSlug: string;
}

export const CARS_CATALOG: Record<string, RailcarSpec> = {
  box50: {
    key: 'box50',
    name: '50 ft standard boxcar',
    len: 55.5,
    grl: 263,
    lite: 64,
    plate: 'C',
    aar: 'XM',
    commodities: 'Paper and packaging, building products, palletized freight',
    estimatorSlug: 'boxcars',
  },
  box60: {
    key: 'box60',
    name: '60 ft high-cube boxcar',
    len: 68,
    grl: 286,
    lite: 78,
    plate: 'F',
    aar: 'XP',
    commodities: 'Auto parts, appliances, high-volume palletized freight',
    estimatorSlug: 'boxcars',
  },
  ch4650: {
    key: 'ch4650',
    name: '4,650 cu ft covered hopper',
    len: 59,
    grl: 263,
    lite: 62,
    plate: 'C',
    aar: 'LO',
    commodities: 'Grain, feed ingredients, dense dry bulk',
    estimatorSlug: 'covered-hoppers',
  },
  ch5200: {
    key: 'ch5200',
    name: '5,200 cu ft covered hopper',
    len: 63,
    grl: 286,
    lite: 68,
    plate: 'C',
    aar: 'LO',
    commodities: 'Plastic pellets, resins, lighter dry bulk',
    estimatorSlug: 'covered-hoppers',
  },
  cb65: {
    key: 'cb65',
    name: '65 ft centerbeam flat',
    len: 78,
    grl: 286,
    lite: 76,
    plate: 'F',
    aar: 'FBC',
    commodities: 'Dimensional lumber, panel products',
    estimatorSlug: 'centerbeam-flatcars',
  },
  cb73: {
    key: 'cb73',
    name: '73 ft centerbeam flat',
    len: 85,
    grl: 286,
    lite: 82,
    plate: 'F',
    aar: 'FBC',
    commodities: 'Long lumber, engineered wood products',
    estimatorSlug: 'centerbeam-flatcars',
  },
  gon52: {
    key: 'gon52',
    name: '52 ft mill gondola',
    len: 57,
    grl: 263,
    lite: 60,
    plate: 'B',
    aar: 'GB',
    commodities: 'Scrap, coil, plate, pipe, machinery',
    estimatorSlug: 'gondolas',
  },
  bhf65: {
    key: 'bhf65',
    name: '65 ft bulkhead flat',
    len: 71,
    grl: 286,
    lite: 72,
    plate: 'C',
    aar: 'FB',
    commodities: 'Wallboard, poles, bundled product',
    estimatorSlug: 'bulkhead-flatcars',
  },
  oth: {
    key: 'oth',
    name: '3,000 cu ft open-top hopper',
    len: 48,
    grl: 286,
    lite: 58,
    plate: 'B',
    aar: 'HT',
    commodities: 'Aggregates, sand, ballast',
    estimatorSlug: 'open-top-hoppers',
  },
  tank: {
    key: 'tank',
    name: 'General service tank car',
    len: 60,
    grl: 286,
    lite: 70,
    plate: 'C',
    aar: 'T',
    commodities: 'Non-pressure liquids, subject to commodity approval',
    estimatorSlug: 'tank-cars',
  },
};

export const COMMODITIES = [
  'Building materials',
  'Lumber and panel products',
  'Paper and packaging',
  'Aggregates and cement',
  'Agricultural products and feed',
  'Metals and scrap',
  'Plastics and resins',
  'Chemicals and liquid bulk',
];

export const TRACK_COST_CONSTANTS = {
  newLo: 190,
  newHi: 340,
  rehLo: 55,
  rehHi: 130,
  turnLo: 115000,
  turnHi: 235000,
  xLo: 45000,
  xHi: 140000,
  derailLo: 9000,
  derailHi: 22000,
  soft: 0.14,
};

export interface QuickCorridor {
  label: string;
  address: string;
  lat: number;
  lng: number;
  railroads: string;
  note: string;
}

export const QUICK_CORRIDORS: QuickCorridor[] = [
  {
    label: 'RDU Corridor, NC',
    address: 'Morrisville, NC (35.8801, -78.7880)',
    lat: 35.8801,
    lng: -78.788,
    railroads: 'CSX Transportation & Norfolk Southern (Piedmont Division)',
    note: 'Industrial corridor near active rail lead & runway aggregate haulage zone',
  },
  {
    label: 'Port of Tampa, FL',
    address: '3730 Midtown Drive / Port Sutton, Tampa, FL (27.9045, -82.4180)',
    lat: 27.9045,
    lng: -82.418,
    railroads: 'CSX Transportation (Rockport Lead)',
    note: 'Deepwater industrial rail district with active multi-track spurs',
  },
  {
    label: 'Houston Ship Channel, TX',
    address: 'Houston Ship Channel, TX (29.7340, -95.1220)',
    lat: 29.734,
    lng: -95.122,
    railroads: 'PTRA, Union Pacific & BNSF',
    note: 'Multi-carrier petrochemical & bulk transload corridor',
  },
  {
    label: 'Decatur Ag Hub, IL',
    address: 'Decatur, IL (39.8403, -88.9548)',
    lat: 39.8403,
    lng: -88.9548,
    railroads: 'Norfolk Southern & Canadian National',
    note: 'Midwest agricultural unit-train and boxcar staging corridor',
  },
];

export interface SampleProperty {
  ref: string;
  st: string;
  mx: number;
  my: number;
  name: string;
  region: string;
  loc: string;
  lat: number;
  lng: number;
  commodities: string[];
  corr: {
    cross: string;
    worst: string;
    owners: number;
    water: number;
  };
  rail: {
    dist: number;
    st: string;
    corridor: string;
    text: string;
  };
  infra: {
    st: 'existing' | 'dormant' | 'none';
    trackFt: number;
    turnout: string;
    text: string;
  };
  conn: {
    st: string;
    text: string;
  };
  parcel: {
    acres: number;
    st: string;
    text: string;
  };
  building: {
    sf: number;
    st: string;
    text: string;
  };
  loading: {
    st: string;
    text: string;
  };
  road: {
    hwy: number;
    text: string;
  };
  util: {
    power: string;
    water: string;
    sewer: string;
    gas: string;
    text: string;
  };
  zoning: {
    d: string;
    st: string;
    text: string;
  };
  env: {
    st: string;
    text: string;
  };
  dev: {
    text: string;
  };
  caps: {
    weight: number;
    plate: 'B' | 'C' | 'F';
    switchDays: number;
    switchSt: string;
  };
  verify: string[];
}

export const SAMPLE_PROPERTIES: SampleProperty[] = [
  {
    ref: 'CRC-014',
    corr: { cross: 'None — parcel adjoins the corridor', worst: 'none', owners: 0, water: 0 },
    st: 'SC',
    mx: 758.2,
    my: 375.4,
    lat: 34.8526,
    lng: -82.394,
    name: 'Piedmont Industrial Parcel',
    region: 'Upstate South Carolina',
    loc: 'Greenville County, SC',
    commodities: ['Building materials', 'Lumber and panel products', 'Plastics and resins'],
    rail: {
      dist: 40,
      st: 'existing',
      corridor: 'Class II regional main line',
      text: 'The parcel adjoins the corridor along its northern boundary (~40 ft from track centerline, demonstration baseline).',
    },
    infra: {
      st: 'existing',
      trackFt: 900,
      turnout: 'Existing',
      text: 'Approximately 900 ft of industrial spur shown in records from clearance point to end of track via an existing turnout.',
    },
    conn: {
      st: 'existing',
      text: 'Existing connection present. Continued service, switch frequency, and operating terms are subject to railroad approval.',
    },
    parcel: {
      acres: 22,
      st: 'available',
      text: 'Rectangular parcel with ~1,150 ft of corridor frontage supporting existing track geometry.',
    },
    building: { sf: 0, st: 'none', text: 'No building present — land available for build-to-suit configuration.' },
    loading: { st: 'none', text: 'No loading infrastructure identified. Dock, pit, or conveyor to be designed.' },
    road: { hwy: 2, text: 'Approximately 2 miles to a four-lane highway; 7 miles to interstate.' },
    util: {
      power: 'Existing',
      water: 'Existing',
      sewer: 'Existing',
      gas: 'Existing',
      text: 'Three-phase power, water, sewer, and natural gas shown adjacent to the parcel (capacity unconfirmed).',
    },
    zoning: { d: 'Heavy industrial', st: 'existing', text: 'Zoned for heavy industrial use by right in available records.' },
    env: { st: 'unconfirmed', text: 'No floodplain or wetland identified in preliminary mapping; ESA not provided.' },
    dev: { text: 'Developable for rail-served operations subject to service confirmation and track condition inspection.' },
    caps: { weight: 286, plate: 'F', switchDays: 5, switchSt: 'unconfirmed' },
    verify: [
      'Field inspection of existing spur (rail weight, ties, ballast)',
      'Track ownership & maintenance responsibility past clearance point',
      'Switch frequency & industry track agreement with serving railroad',
    ],
  },
  {
    ref: 'CRC-021',
    corr: { cross: '1 local street (rail-side access road)', worst: 'local', owners: 0, water: 0 },
    st: 'NC',
    mx: 835.5,
    my: 350.7,
    lat: 35.3849,
    lng: -77.9928,
    name: 'Neuse River Terminal Tract',
    region: 'Eastern North Carolina',
    loc: 'Wayne County, NC',
    commodities: ['Agricultural products and feed', 'Building materials', 'Paper and packaging'],
    rail: {
      dist: 85,
      st: 'existing',
      corridor: 'Short line main line',
      text: 'Approximately 85 ft from nearest track centerline on the short line corridor.',
    },
    infra: {
      st: 'dormant',
      trackFt: 620,
      turnout: 'Existing, condition not confirmed',
      text: 'Approximately 620 ft of dormant industry track remains in place; requires field assessment before return to service.',
    },
    conn: {
      st: 'railroad',
      text: 'Physical connection present. Restoration requires railroad inspection, approval, and an active track agreement.',
    },
    parcel: { acres: 31, st: 'available', text: 'Irregular parcel with corridor frontage determining usable car cut length.' },
    building: { sf: 48000, st: 'existing', text: '~48,000 sq ft existing truck-dock warehouse; rail-side loading door conversion unconfirmed.' },
    loading: { st: 'unconfirmed', text: 'Truck docks present; no rail-side dock or pit identified.' },
    road: { hwy: 6, text: 'Approximately 6 miles to a four-lane highway.' },
    util: {
      power: 'Existing',
      water: 'Existing',
      sewer: 'Not Confirmed',
      gas: 'Not Present',
      text: 'Three-phase power and water on site; sewer unconfirmed; natural gas not shown.',
    },
    zoning: { d: 'Light industrial', st: 'existing', text: 'Zoned light industrial; review permitted uses for rail operations.' },
    env: { st: 'verify', text: 'Portion within mapped floodplain — drainage & profile review required.' },
    dev: { text: 'Returning the dormant track to active service is the primary engineering scope.' },
    caps: { weight: 268, plate: 'C', switchDays: 3, switchSt: 'unconfirmed' },
    verify: [
      'Dormant track rehabilitation vs. reconstruction scope',
      'Railroad approval to restore turnout connection',
      'Floodplain boundary impact on drainage and grade',
    ],
  },
  {
    ref: 'CRC-027',
    corr: { cross: 'None identified', worst: 'none', owners: 0, water: 0 },
    st: 'VA',
    mx: 804.6,
    my: 322.6,
    lat: 36.8209,
    lng: -79.4017,
    name: 'Southside Logistics Campus',
    region: 'Southside Virginia',
    loc: 'Pittsylvania County, VA',
    commodities: ['Lumber and panel products', 'Metals and scrap', 'Plastics and resins'],
    rail: {
      dist: 120,
      st: 'existing',
      corridor: 'Class I main line with second-carrier access',
      text: 'Approximately 120 ft from nearest track centerline with reported reciprocal switching access.',
    },
    infra: {
      st: 'existing',
      trackFt: 1120,
      turnout: 'Existing, plus runaround',
      text: 'Approximately 1,120 ft of industry track in place including a runaround loop.',
    },
    conn: { st: 'existing', text: 'Existing connection; service terms and reciprocal switching require confirmation.' },
    parcel: { acres: 48, st: 'available', text: 'Large parcel with substantial tangent frontage supporting spur extension.' },
    building: { sf: 0, st: 'none', text: 'No building present; pad-ready area reported.' },
    loading: { st: 'none', text: 'Supports new construction of enclosed rail docks or open transload pads.' },
    road: { hwy: 1, text: '1 mile to four-lane highway; 12 miles to interstate.' },
    util: { power: 'Existing', water: 'Existing', sewer: 'Existing', gas: 'Existing', text: 'All four utilities shown at parcel.' },
    zoning: { d: 'Heavy industrial', st: 'existing', text: 'Zoned heavy industrial by right.' },
    env: { st: 'unconfirmed', text: 'No floodplain or wetland identified in preliminary mapping.' },
    dev: { text: 'Fewest infrastructure additions among listed parcels for multi-car cuts and runaround switching.' },
    caps: { weight: 286, plate: 'F', switchDays: 5, switchSt: 'unconfirmed' },
    verify: [
      'Reciprocal switching availability and tariff terms',
      'Field condition of track and runaround switches',
      'Utility capacity for intended plant demand',
    ],
  },
  {
    ref: 'CRC-033',
    corr: { cross: '1 local street', worst: 'local', owners: 1, water: 0 },
    st: 'GA',
    mx: 740.5,
    my: 424.5,
    lat: 32.8407,
    lng: -83.6324,
    name: 'Ocmulgee Mill Site',
    region: 'Middle Georgia',
    loc: 'Bibb County, GA',
    commodities: ['Paper and packaging', 'Aggregates and cement', 'Metals and scrap'],
    rail: { dist: 60, st: 'existing', corridor: 'Short line branch', text: '~60 ft from track centerline on short line branch.' },
    infra: {
      st: 'dormant',
      trackFt: 780,
      turnout: 'Former connection, condition not confirmed',
      text: '~780 ft of former mill track remains; partially overgrown in aerial imagery.',
    },
    conn: { st: 'railroad', text: 'Restored connection requires railroad approval and right-of-way verification.' },
    parcel: { acres: 26, st: 'available', text: 'Former mill parcel with hardstand areas; footprint constrains corridor side.' },
    building: { sf: 112000, st: 'existing', text: '~112,000 sq ft former mill building; structural reuse requires inspection.' },
    loading: { st: 'unconfirmed', text: 'Former rail-side openings visible in aerials; condition unconfirmed.' },
    road: { hwy: 9, text: 'Approximately 9 miles to four-lane highway.' },
    util: { power: 'Existing', water: 'Existing', sewer: 'Existing', gas: 'Not Confirmed', text: 'Prior industrial utilities on site.' },
    zoning: { d: 'Heavy industrial', st: 'existing', text: 'Zoned heavy industrial.' },
    env: { st: 'verify', text: 'Prior industrial use warrants Phase I Environmental Site Assessment.' },
    dev: { text: 'Redevelopment site balanced around building reuse, environmental clearance, and track rehab.' },
    caps: { weight: 268, plate: 'C', switchDays: 2, switchSt: 'unconfirmed' },
    verify: ['Phase I ESA environmental review', 'Structural roof & floor review', 'Dormant track & turnout restoration cost'],
  },
  {
    ref: 'CRC-038',
    corr: { cross: '1 local street', worst: 'local', owners: 0, water: 0 },
    st: 'TN',
    mx: 639.8,
    my: 371.2,
    lat: 35.6145,
    lng: -88.8139,
    name: 'Hatchie Distribution Parcel',
    region: 'West Tennessee',
    loc: 'Madison County, TN',
    commodities: ['Agricultural products and feed', 'Building materials'],
    rail: { dist: 150, st: 'existing', corridor: 'Class II regional', text: '~150 ft from track centerline.' },
    infra: {
      st: 'existing',
      trackFt: 420,
      turnout: 'Existing',
      text: '~420 ft of existing industry track limiting single-spot capacity without extension.',
    },
    conn: { st: 'existing', text: 'Existing connection subject to railroad service terms.' },
    parcel: { acres: 14, st: 'available', text: 'Compact parcel suitable for smaller car blocks.' },
    building: { sf: 22000, st: 'existing', text: '~22,000 sq ft building with truck docks; rail compatibility unconfirmed.' },
    loading: { st: 'unconfirmed', text: 'Truck loading present; rail-side loading arrangement needed.' },
    road: { hwy: 3, text: '~3 miles to four-lane highway.' },
    util: { power: 'Existing', water: 'Existing', sewer: 'Existing', gas: 'Not Present', text: 'Power, water, sewer at parcel.' },
    zoning: { d: 'Light industrial', st: 'existing', text: 'Zoned light industrial.' },
    env: { st: 'unconfirmed', text: 'No mapped floodplain identified.' },
    dev: { text: 'Best suited to low-spot-count operations or seasonal storage.' },
    caps: { weight: 286, plate: 'C', switchDays: 3, switchSt: 'unconfirmed' },
    verify: ['Existing track condition', 'Spur extension feasibility inside parcel boundaries'],
  },
  {
    ref: 'CRC-042',
    corr: { cross: 'None — parcel adjoins the corridor', worst: 'none', owners: 0, water: 0 },
    st: 'NC',
    mx: 776.7,
    my: 354.0,
    lat: 35.7344,
    lng: -81.2137,
    name: 'Catawba Aggregate Yard',
    region: 'Piedmont North Carolina',
    loc: 'Catawba County, NC',
    commodities: ['Aggregates and cement', 'Metals and scrap'],
    rail: { dist: 35, st: 'existing', corridor: 'Class I secondary', text: '~35 ft from track centerline with long corridor frontage.' },
    infra: {
      st: 'existing',
      trackFt: 1450,
      turnout: 'Existing, plus runaround',
      text: '~1,450 ft of existing yard track including a runaround configured for bulk unloading.',
    },
    conn: { st: 'existing', text: 'Existing connection subject to Class I switching approval.' },
    parcel: { acres: 37, st: 'available', text: 'Level aggregate yard with substantial stabilized hardstand.' },
    building: { sf: 8000, st: 'existing', text: '~8,000 sq ft shop/office building.' },
    loading: { st: 'existing', text: 'Existing under-track unloading pit and conveyor staging pad.' },
    road: { hwy: 2, text: '~2 miles to four-lane highway.' },
    util: { power: 'Existing', water: 'Existing', sewer: 'Existing', gas: 'Existing', text: 'All utilities shown at parcel.' },
    zoning: { d: 'Heavy industrial', st: 'existing', text: 'Zoned heavy industrial by right.' },
    env: { st: 'unconfirmed', text: 'Prior bulk material handling use — environmental assessment recommended.' },
    dev: { text: 'Turnkey configuration for aggregate, ballast, or heavy bulk transloading.' },
    caps: { weight: 286, plate: 'C', switchDays: 5, switchSt: 'unconfirmed' },
    verify: ['Pit & conveyor mechanical inspection', 'Track & runaround gauge verification'],
  },
  {
    ref: 'CRC-047',
    corr: { cross: '1 arterial road', worst: 'arterial', owners: 1, water: 1 },
    st: 'GA',
    mx: 786.0,
    my: 428.0,
    lat: 32.3324,
    lng: -81.3129,
    name: 'Savannah River Greenfield',
    region: 'Coastal Georgia',
    loc: 'Effingham County, GA',
    commodities: ['Plastics and resins', 'Building materials', 'Lumber and panel products'],
    rail: { dist: 210, st: 'potential', corridor: 'Short line main line', text: '~210 ft from track centerline; no track on parcel.' },
    infra: { st: 'none', trackFt: 0, turnout: 'Not Present', text: 'Greenfield site — requires new turnout and spur construction.' },
    conn: { st: 'railroad', text: 'Requires new turnout approval, DOT crossing review, and corridor easement.' },
    parcel: { acres: 64, st: 'available', text: 'Large 64-acre greenfield site with ample tangent length for long spurs.' },
    building: { sf: 0, st: 'none', text: 'No building present.' },
    loading: { st: 'none', text: 'New rail-side loading infrastructure to be constructed.' },
    road: { hwy: 4, text: '~4 miles to highway; ~30 miles to Port of Savannah.' },
    util: { power: 'Existing', water: 'Not Confirmed', sewer: 'Not Present', gas: 'Not Confirmed', text: 'Three-phase power nearby.' },
    zoning: { d: 'Light industrial', st: 'existing', text: 'Zoned light industrial.' },
    env: { st: 'verify', text: 'Wetland delineation required prior to final track alignment.' },
    dev: { text: 'Greenfield rail development where turnout engineering and permitting drive schedule.' },
    caps: { weight: 286, plate: 'F', switchDays: 3, switchSt: 'unconfirmed' },
    verify: ['New turnout engineering approval', 'Wetland delineation', 'Arterial road crossing permit'],
  },
  {
    ref: 'CRC-051',
    corr: { cross: 'None identified', worst: 'none', owners: 0, water: 0 },
    st: 'SC',
    mx: 809.1,
    my: 385.0,
    lat: 34.1954,
    lng: -79.7626,
    name: 'Pee Dee Transfer Property',
    region: 'Coastal South Carolina',
    loc: 'Florence County, SC',
    commodities: ['Agricultural products and feed', 'Paper and packaging', 'Building materials'],
    rail: {
      dist: 55,
      st: 'existing',
      corridor: 'Short line, connecting to two Class I carriers',
      text: '~55 ft from centerline with reported dual-Class I interchange access.',
    },
    infra: { st: 'existing', trackFt: 1050, turnout: 'Existing, plus runaround', text: '~1,050 ft track in place; minor surfacing needed.' },
    conn: { st: 'existing', text: 'Existing connection subject to railroad restoration approval.' },
    parcel: { acres: 19, st: 'available', text: 'Level parcel with track running full property length.' },
    building: { sf: 34000, st: 'existing', text: '~34,000 sq ft warehouse with rail-side doors.' },
    loading: { st: 'unconfirmed', text: 'Rail-side openings present; door clearances require measurement.' },
    road: { hwy: 2, text: '~2 miles to four-lane highway.' },
    util: { power: 'Existing', water: 'Existing', sewer: 'Existing', gas: 'Existing', text: 'All four utilities shown.' },
    zoning: { d: 'Heavy industrial', st: 'existing', text: 'Zoned heavy industrial by right.' },
    env: { st: 'unconfirmed', text: 'No mapped floodplain or wetlands.' },
    dev: { text: 'Track surfacing & door clearance verification are primary action items.' },
    caps: { weight: 268, plate: 'C', switchDays: 3, switchSt: 'unconfirmed' },
    verify: ['Track surfacing scope', 'Dual-Class I interchange rate structure', 'Interior dock clearance'],
  },
];

export const SERVICE_GROUPS = [
  {
    title: 'I NEED RAIL AT MY FACILITY',
    intro: 'You do not have rail yet and want to know what it would take.',
    items: [
      { id: 'site-served', name: 'Can this site be served?', desc: 'A first look at whether the property can get rail' },
      { id: 'layout-cost', name: 'Track layout and cost', desc: 'Where track would run, how many cars it holds, and the price' },
      { id: 'new-spur', name: 'New spur and connection', desc: 'Track built from the main line to your dock' },
      { id: 'rr-coord', name: 'Railroad coordination', desc: 'The agreements and service terms with the railroad' },
    ],
  },
  {
    title: 'I NEED MORE FROM MY TRACK',
    intro: 'You ship by rail today and the track is holding you back.',
    items: [
      { id: 'more-spots', name: 'More car spaces', desc: 'Longer or additional track at a facility already running' },
      { id: 'loading-track', name: 'Loading and unloading track', desc: 'Track laid out around how your product moves' },
      { id: 'transload', name: 'Transload', desc: 'Move freight between rail and truck without a rail-served plant' },
      { id: 'crossings-drain', name: 'Crossings and drainage', desc: 'Road crossings, ditches and culverts that keep track stable' },
    ],
  },
  {
    title: 'I NEED MY TRACK FIXED',
    intro: 'You have track and need it safe and usable.',
    items: [
      { id: 'repair-rebuild', name: 'Repair or rebuild', desc: 'Bring worn or unused track back into service' },
      { id: 'track-inspection', name: 'Track inspection', desc: 'A look at the condition of your track' },
      { id: 'maint-plan', name: 'Maintenance plan', desc: 'A schedule and budget to keep it in shape' },
    ],
  },
];

export const DEFAULT_SITE_SELECTION_FAQS = [
  {
    id: 'ss-faq-1',
    q: 'What is the difference between physical track proximity and verified rail service?',
    a: 'A property can be located immediately adjacent to railroad tracks without having active rail service. Connection feasibility requires verifying track classification (mainline vs. industrial lead), Class I turnout engineering approval, switch installation cost, maintenance agreements, operating rights-of-way, and local switching frequency.',
  },
  {
    id: 'ss-faq-2',
    q: 'What turnout size (#8, #9, #10, or #11) is standard for an industrial facility spur?',
    a: 'A #9 or #10 turnout is the industry benchmark for industrial spurs and private sidings, accommodating 50-ft/60-ft boxcars, covered hoppers, and standard switching locomotives. Longer 73-ft centerbeam flatcars or high-volume unit cuts often benefit from a #10 or #11 turnout with broader curve radii.',
  },
  {
    id: 'ss-faq-3',
    q: 'How does the Site Selection Tool calculate track length and budget range?',
    a: 'When you sketch a spur or use "Snap It Together", our bounded-curvature alignment solver connects a turnout on the angled mainline parallel to your loading dock using AREMA minimum radius geometry. That total linear footage, turnout count, and road crossing scope feed directly into the construction budget calculator.',
  },
  {
    id: 'ss-faq-4',
    q: 'Can Coast Road Capital assist with Class I railroad switch approvals and sidetrack agreements?',
    a: 'Yes. Coast Road Capital coordinates directly with shippers, civil engineers, and Class I railroad industrial development teams (CSX, Norfolk Southern, Union Pacific, BNSF, CN, CPKC) as well as regional shortline carriers to evaluate operating agreements, sidetrack contracts, and rolling stock placement.',
  },
];

export interface CmsParcelInput {
  ref: string;
  st: string;
  mx: number;
  my: number;
  name: string;
  region: string;
  loc: string;
  lat: number;
  lng: number;
  corridor: string;
  distFt: number;
  infraStatus: 'existing' | 'dormant' | 'none';
  trackFt: number;
  turnout: string;
  acres: number;
  buildingSf: number;
  zoning: string;
  weightK: number;
  plate: 'B' | 'C' | 'F';
  switchDays: number;
  commodities: string[];
  verify?: string[];
  summaryText?: string;
}

export function propertyToCmsParcel(p: SampleProperty): CmsParcelInput {
  return {
    ref: p.ref,
    st: p.st,
    mx: p.mx,
    my: p.my,
    name: p.name,
    region: p.region,
    loc: p.loc,
    lat: p.lat,
    lng: p.lng,
    corridor: p.rail.corridor,
    distFt: p.rail.dist,
    infraStatus: p.infra.st,
    trackFt: p.infra.trackFt,
    turnout: p.infra.turnout,
    acres: p.parcel.acres,
    buildingSf: p.building.sf,
    zoning: p.zoning.d,
    weightK: p.caps.weight,
    plate: p.caps.plate,
    switchDays: p.caps.switchDays,
    commodities: p.commodities,
    verify: p.verify,
    summaryText: p.dev.text,
  };
}

export function mapCmsParcelsToProperties(cmsParcels?: CmsParcelInput[]): SampleProperty[] {
  if (!cmsParcels || cmsParcels.length === 0) return SAMPLE_PROPERTIES;
  const fallbackMap = new Map(SAMPLE_PROPERTIES.map((p) => [p.ref, p]));

  return cmsParcels.map((c) => {
    const base = fallbackMap.get(c.ref);
    const trackFt = Number(c.trackFt) || 0;
    const dist = Number(c.distFt) || 0;
    const sf = Number(c.buildingSf) || 0;
    const acres = Number(c.acres) || 10;

    return {
      ref: c.ref || 'CRC-NEW',
      st: (c.st || 'NC').toUpperCase(),
      mx: Number(c.mx) || 760,
      my: Number(c.my) || 375,
      name: c.name || 'Industrial Rail Parcel',
      region: c.region || 'Southeast US',
      loc: c.loc || 'United States',
      lat: Number(c.lat) || 35.0,
      lng: Number(c.lng) || -80.0,
      commodities: c.commodities && c.commodities.length > 0 ? c.commodities : ['Building materials'],
      corr: base?.corr || { cross: 'Subject to field verification', worst: 'none', owners: 0, water: 0 },
      rail: {
        dist,
        st: c.infraStatus === 'none' ? 'potential' : 'existing',
        corridor: c.corridor || 'Regional rail corridor',
        text: base?.rail.text || `Approximately ${dist} ft from track centerline on ${c.corridor || 'serving corridor'}.`,
      },
      infra: {
        st: c.infraStatus || 'none',
        trackFt,
        turnout: c.turnout || (trackFt > 0 ? 'Existing' : 'Not Present'),
        text:
          base?.infra.text ||
          (trackFt > 0
            ? `Approximately ${trackFt.toLocaleString()} ft of industry track in place.`
            : 'Requires new turnout connection and industrial spur build.'),
      },
      conn: base?.conn || {
        st: c.infraStatus === 'existing' ? 'existing' : 'railroad',
        text: 'Active rail service, switching frequency, and industry track terms subject to serving railroad confirmation.',
      },
      parcel: {
        acres,
        st: 'available',
        text: base?.parcel.text || `${acres}-acre industrial tract evaluated for rail access.`,
      },
      building: {
        sf,
        st: sf > 0 ? 'existing' : 'none',
        text: sf > 0 ? `~${sf.toLocaleString()} sq ft industrial building on site.` : 'Land only — build-to-suit configuration.',
      },
      loading: base?.loading || { st: 'unconfirmed', text: 'Dock or transload pad configuration subject to site design.' },
      road: base?.road || { hwy: 3, text: 'Highway connectivity subject to local DOT route review.' },
      util: base?.util || {
        power: 'Existing',
        water: 'Existing',
        sewer: 'Not Confirmed',
        gas: 'Not Confirmed',
        text: 'Utility service capacities subject to municipal verification.',
      },
      zoning: {
        d: c.zoning || 'Industrial',
        st: 'existing',
        text: `Zoned ${c.zoning || 'Industrial'}.`,
      },
      env: base?.env || { st: 'unconfirmed', text: 'Preliminary environmental and floodplain review recommended.' },
      dev: { text: c.summaryText || base?.dev.text || 'Candidate industrial site for rail service review.' },
      caps: {
        weight: Number(c.weightK) || 286,
        plate: c.plate || 'C',
        switchDays: Number(c.switchDays) || 3,
        switchSt: 'unconfirmed',
      },
      verify:
        c.verify && c.verify.length > 0
          ? c.verify
          : ['Serving railroad industrial development review', 'Site survey & track alignment check'],
    };
  });
}

export const DEFAULT_SITE_SELECTION_CMS = {
  hero: {
    headline: 'Site Selection, Satellite Rail Explorer & Track Planner',
    subheadline:
      'Identify rail-compatible facilities from above, detect or angle nearby mainlines, sketch your dock and industrial track spur, and estimate construction costs in one connected workflow.',
    highlights: [
      'USGS & Google Maps Satellite',
      'Google Earth 3D Explorer',
      'Auto-Detect & Angled Mainline',
      'Interactive Spur & Cost Engine',
    ],
  },
  stepsCopy: {
    step1Eyebrow: 'Step 1 • Aerial Facility & Track Identification',
    step1Title: 'Identify Your Facility & Measure Track Proximity',
    step2Eyebrow: 'Step 2 • Spline Spur Alignment Planner',
    step2Title: 'Pull Spline Track & Straighten Loading Runs',
    step2Desc:
      'Click and drag smooth spline segments right off the mainline, click any track middle to branch a turnout, pull back onto the mainline to tie in a loop, and click Straighten on sections that need dead-straight dock spotting.',
    step3Eyebrow: 'Step 3 • Track Infrastructure Budget Range',
    step3Title: 'Get a Track Construction Range Before You Commit',
    step3Desc:
      'A planning-grade budget based on your drawn layout or custom specifications. Includes engineering, permitting, and railroad review allowances.',
    step4Eyebrow: 'Step 4 • Rail-Compatible Property Directory',
    step4Title: 'Browse Sample Industrial Parcels Near Rail',
    step4Desc:
      'Filter sample industrial parcels by commodity, railcar type, and existing track, or click any parcel to inspect its aerial corridor and construct a track plan.',
  },
  trackCostConstants: { ...TRACK_COST_CONSTANTS },
  quickCorridors: QUICK_CORRIDORS,
  sampleProperties: SAMPLE_PROPERTIES.map(propertyToCmsParcel),
  projectRequest: {
    servicesEyebrow: 'What Can We Help With?',
    servicesTitle: 'Select Your Track & Site Objectives',
    servicesDesc:
      'Check what applies to your facility. Your selections and layout specifications automatically carry into the project inquiry below.',
    eyebrow: 'Project Request',
    title: 'Start a Track & Site Feasibility Review',
    desc: 'Share your location, layout preferences, and commodity details. Coast Road Capital responds with what can be confirmed from rail records, what requires field inspection, and next steps with the serving railroad.',
    imageUrl: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922709/coastroadcapital/crc_services_track-construction-1.webp',
    imageCaption: 'Panel track & industrial siding construction',
  },
  faqsEyebrow: 'Knowledge Base',
  faqsTitle: 'Frequently Asked Siding & Site Questions',
  faqsDesc:
    'Answers to common questions regarding industrial siding agreements, railroad approvals, and facility planning.',
  faqs: DEFAULT_SITE_SELECTION_FAQS,
};

