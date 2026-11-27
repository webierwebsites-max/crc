import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { CmsContentData } from '../services/adminApi';
import { fetchCmsContentApi } from '../services/adminApi';
import { DEFAULT_SITE_SELECTION_CMS } from '../features/site-selection/siteSelectionData';

const DEFAULT_FALLBACK_CONTENT: CmsContentData = {
  companyInfo: {
    name: 'Coast Road Capital',
    phone: '919-670-7979',
    emergencyPhone: '415-890-6644',
    email: 'contact@coastroadcapital.com',
    address: '3730 Midtown Drive, #1228, Tampa, Florida',
    googleMapsUrl: 'https://www.google.com/maps/search/3730+Midtown+Drive,+%231228+Tampa,+Florida',
    hours: 'Mon – Fri: 8:00 AM – 6:00 PM EST',
  },
  hero: {
    eyebrow: 'Coast Road Capital • Industrial Freight & Rail Solutions',
    headline: 'Railcar Leasing & Fleet Sourcing Built Around Your Operation.',
    subheadline:
      'Coast Road Capital connects industrial shippers with verified railcar equipment and flexible lease frameworks across North America.',
    bgImage: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg',
    ctaPrimaryText: 'Request Equipment Availability',
    ctaSecondaryText: 'Explore Fleet Catalog',
  },
  announcement: {
    active: true,
    text: 'Now accepting inquiries for 2026/2027 railcar fleet sourcing and industrial spur feasibility.',
    link: '/quote',
  },
  home: {
    hero: {
      eyebrow: 'Coast Road Capital • Industrial Freight & Rail Solutions',
      headline: 'Railcar Leasing & Fleet Sourcing Built Around Your Operation.',
      subheadline:
        'Coast Road Capital connects industrial shippers with verified railcar equipment and flexible lease frameworks across North America.',
      bgImage: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg',
      ctaPrimaryText: 'Request Equipment Availability',
      ctaSecondaryText: 'Explore Fleet Catalog',
    },
    servicesHeader: {
      title: 'Comprehensive Rail Equipment & Sourcing Services',
      desc: 'From initial fleet sizing to Class I interchange and routine mechanical maintenance, Coast Road Capital provides end-to-end support for industrial shippers across North America.',
    },
    services: [
      {
        id: 'full-service',
        title: 'Full-Service Operating Leases',
        subtitle: 'Turnkey fleet maintenance & capital budgeting',
        points: [
          'AAR Rule 88 maintenance, repairs & wheelset renewals covered',
          'Periodic tank qualification & FRA safety inspections included',
          'Predictable fixed monthly budgeting with zero surprise repair bills',
        ],
        linkTo: '/cost-estimator',
        linkText: 'Model Full-Service Rates',
      },
      {
        id: 'net-leases',
        title: 'Net Leases & Capital Leases',
        subtitle: 'Lower base lease expense for captive loops',
        points: [
          'Substantially lower monthly base rental expense',
          'Shipper manages routine maintenance & authorized shop network',
          'Engineered for high-volume dedicated private carrier loops',
        ],
        linkTo: '/cost-estimator',
        linkText: 'Compare Net vs Full-Service',
      },
      {
        id: 'fleet-sourcing',
        title: 'Fleet Sourcing & Acquisition',
        subtitle: 'Direct access to Class I interchange-ready cars',
        points: [
          'Access to covered hoppers, boxcars, gondolas & tank cars',
          'Thorough pre-lease mechanical inspections & qualification records',
          'Rapid positioning from continental staging locations',
        ],
        linkTo: '/railcar-leasing',
        linkText: 'View Fleet Availability',
      },
      {
        id: 'logistics-advisory',
        title: 'Siding & Interchange Logistics Advisory',
        subtitle: 'Facility track geometry & Class I carrier clearance',
        points: [
          'Track curvature radius & AAR Plate B/C/F clearance verification',
          '263,000 lbs vs 286,000 lbs Gross Rail Load (GRL) siding match',
          'Continental interchange coordination across all 6 Class I carriers',
        ],
        linkTo: '/faq',
        linkText: 'Review Siding & Delivery FAQs',
      },
    ],
    whoWeAre: {
      eyebrow: 'Who We Are',
      title: 'Built For Shippers. Anchored in Tampa, Serving North America.',
      p1: 'Coast Road Capital connects industrial enterprises with verified freight rail equipment solutions. Whether expanding an active private fleet, managing seasonal harvest surges, or transitioning high-volume freight from highway to rail, we provide transparent car matching and dependable lease terms.',
      p2: 'Our commercial desk operates from Tampa, Florida — connecting shippers directly with experienced equipment specialists who understand track curvature, draft gear, and interchange logistics across North American rail corridors.',
      callout1Title: 'Operating Values',
      callout1Sub: 'Safety & transparent terms',
      callout2Title: 'Leasing FAQs',
      callout2Sub: 'Net vs full-service & siding',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922736/coastroadcapital/crc_trains_serving_industries-additional_railcar_images_dsc06309__1_.jpg',
      btn1Text: 'About Coast Road Capital',
      btn2Text: 'Contact Tampa HQ',
    },
    estimatorCallout: {
      title: 'Model Real-Time Equipment Lease Rates Before Committing Capital',
      desc: "Eliminate the guesswork of freight logistics budgeting. Model realistic per-car and fleet monthly lease costs across North America's seven primary equipment classes in seconds — with instant maintenance scope comparisons.",
      feature1Title: '7 Railcar Categories & Sizing Specs',
      feature1Desc: 'Detailed cubic volume, GRL weight limits, and commodity matching across Boxcars, Hoppers, Gondolas, Flatcars, and Tank Cars.',
      feature2Title: 'Full-Service vs. Net Lease Modeling',
      feature2Desc: 'Compare lessor-managed AAR Rule 88 mechanical maintenance and wheelset renewals against shipper-managed net leases.',
      btn1Text: 'Launch Cost Estimator',
      btn2Text: 'View Full Catalog',
    },
    deliveryProcess: {
      eyebrow: 'Step-by-Step Delivery',
      title: 'How Railcar Equipment Reaches Your Siding',
      desc: 'A straightforward, transparent three-step process from initial specification matching to on-track delivery.',
      steps: [
        {
          num: '01',
          title: 'Match & Verify Equipment',
          desc: 'We analyze your commodity, loading rack clearances, and siding curvature against AAR dimensions and weight limits.',
          checks: ['Clearance & dock alignment', 'Payload density optimization', 'Discharge interface matching'],
        },
        {
          num: '02',
          title: 'Sourcing & Terms',
          desc: 'We secure the car set from verified regional pools and prepare flexible full-service or net lease structures.',
          checks: ['Regional car set sourcing', 'Full-service vs. net lease options', 'Delivery timeline commitment'],
        },
        {
          num: '03',
          title: 'Inspection & Delivery',
          desc: 'Pre-trip mechanical certification is completed and Class I interchange routing delivers the cars directly to your facility siding.',
          checks: ['Pre-trip mechanical sign-off', 'Class I interchange dispatch', 'Dedicated commercial contact throughout'],
        },
      ],
    },
    railroadSupportBento: [
      {
        id: 'bento-1',
        badge: 'Fleet Marshalling',
        title: 'Short-Line & Regional Railroad Car Sourcing',
        desc: 'We collaborate directly with short-line and regional carriers to source, stage, and marshal qualified rolling stock, helping you capture new on-line industrial carload business without capital strain.',
      },
      {
        id: 'bento-2',
        badge: 'Track & Site',
        title: 'Strategic Industrial Siding & Terminal Feasibility',
        desc: 'Advising shippers on siding turnouts, track curvature, 286k-lb axle load clearance, and transload facility layouts to expand your rail-served customer base.',
      },
      {
        id: 'bento-3',
        badge: 'AAR Rule 88',
        title: 'Certified Carrier Equipment Interchange',
        desc: 'All CRC equipment arrives fully qualified under AAR mechanical standards and FRA 49 CFR safety regulations, ensuring zero interchange rejection delays.',
      },
      {
        id: 'bento-4',
        badge: 'Flexible Terms',
        title: 'Flexible Equipment Financing & Master Leases',
        desc: 'Structuring seasonal, medium-term, and multi-year master lease arrangements tailored to carrier and shipper volume cycles.',
      },
      {
        id: 'bento-5',
        badge: 'Carload Growth',
        title: 'Dedicated Customer Growth & Siding Reactivation',
        desc: 'Working side-by-side with your commercial development team to bring dormant sidings back to life and convert truck freight to rail.',
      },
      {
        id: 'bento-6',
        badge: 'Direct Access',
        title: 'Direct Railroad Contact & Fast Proposal Turnaround',
        desc: 'Direct access to decision-makers with expedited 48-hour equipment proposals and transparent commercial terms.',
      },
    ],
    partnerCarrier: {
      title: 'Partner With Coast Road Capital',
      subtitle: 'Carrier & Short-Line Collaboration',
      desc: 'Are you a short-line railroad, regional carrier, or Class I commercial development team seeking rolling stock capacity or rail-served customer development? Connect directly with our commercial leasing team.',
    },
  },
  railroadPartnerships: {
    hero: {
      headline: 'Connecting Railroads With New Business Opportunities',
      subheadline:
        'Coast Road Capital works to bridge the gap between freight railroads and the businesses they serve — serving as an external commercial development and customer relations resource.',
      bgImage: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg',
    },
    bentoCards: [
      {
        id: 'bento-1',
        number: '01',
        label: 'Lead Generation',
        title: 'Customer Acquisition & Commercial Development',
        desc: 'Actively identify businesses that could benefit from rail service, introduce them to the advantages of rail transportation, and connect them with your railroad to grow on-line carload traffic.',
      },
      {
        id: 'bento-2',
        number: '02',
        label: 'Shipper Advisory',
        title: 'Shipper Education & Guidance',
        desc: 'Help prospective shippers understand rail operations, equipment types, loading requirements, and private leasing frameworks to remove the intimidation factor from adopting rail.',
      },
      {
        id: 'bento-3',
        number: '03',
        label: 'Site Planning',
        title: 'Industrial Site Development',
        desc: 'Identify rail-served industrial real estate, evaluate inactive spurs for conversion, and explore track-side property development to unlock new carload originations.',
      },
      {
        id: 'bento-4',
        number: '04',
        label: 'Rolling Stock',
        title: 'Railcar & Equipment Sourcing',
        desc: 'Source and structure private equipment solutions for emerging shippers — covering hoppers, boxcars, gondolas, and tank cars — with zero capital expenditure required from your railroad.',
      },
      {
        id: 'bento-5',
        number: '05',
        label: 'Intermodal & Drayage',
        title: 'Transloading & First/Last-Mile Solutions',
        desc: 'Connect off-line industrial shippers directly to your rail network by establishing transload partnerships, utilizing regional team tracks, and coordinating first/last-mile truck delivery programs to capture highway freight.',
      },
      {
        id: 'bento-6',
        number: '06',
        label: 'Execution',
        title: 'Project Coordination',
        desc: 'Facilitate the complete onboarding journey from initial siding reconnaissance and track alignment review to railroad engineering coordination and switch submission.',
      },
    ],
    partnerCarrier: {
      title: 'Partner With Coast Road Capital',
      desc: 'Whether your railroad is looking to develop new freight business, reconnect with potential customers, or explore industrial development opportunities along your network, we welcome the opportunity to discuss how Coast Road Capital can support your commercial development efforts.',
    },
  },
  about: {
    hero: {
      eyebrow: 'Corporate Heritage • Leadership • Operating Philosophy',
      headline: 'About Coast Road Capital',
      subheadline:
        'Founded on an appreciation for the history of American railroading and a belief in its future — bridging the gap between freight railroads and the commercial enterprises they serve.',
      bgImage: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg',
    },
    heritage: {
      headline: 'Our History & Identity',
      p1: 'Coast Road Capital was founded on an appreciation for the history of American railroading and a belief in its future. Our name and identity draw inspiration from two historic railroads, the Seaboard Coast Line and the Milwaukee Road, whose legacies reflect the importance of connecting industries, communities, and markets.',
      p2: "The visual identity of Coast Road Capital draws from the bold lettering and distinctive branding of these historic railroads, combining a respect for the industry's past with a forward-looking approach to its future.",
      p3: 'While the railroads that inspired our identity belong to an earlier era, we believe the opportunities they helped create remain just as relevant today. Our objective is to carry that same spirit of industrial development, connectivity, and commercial opportunity into the modern freight transportation industry.',
    },
    leadership: {
      name: 'Samuel Lowe',
      role: 'Founder & Principal',
      bio: 'With a lifelong passion for American freight rail and extensive experience in commercial railcar leasing and logistics, Samuel founded Coast Road Capital to deliver high-touch, dependable fleet solutions to industrial shippers and short-line railroads across North America.',
      quote:
        'Our mission is simple: provide shippers with reliable, well-maintained equipment and straightforward lease terms so they can focus on growing their core business.',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922674/coastroadcapital/crc_branding_crc-badge.webp',
    },
  },
  companyValues: {
    hero: {
      eyebrow: 'Operating Principles & Standards',
      headline: 'Built on Railroad Heritage, Driven by Modern Rigor',
      subheadline:
        'Six core commitments guide every lease agreement, mechanical inspection, and carrier partnership across North America.',
    },
    values: [
      {
        id: 'safety',
        number: '01',
        title: 'Safety',
        text: 'Rail safety protects cargo, crew, and community. Every car undergoes thorough mechanical qualification and pre-trip inspection before interchange.',
        statLine: 'AAR Rule 88 · FRA 49 CFR · Pre-trip inspection',
      },
      {
        id: 'clear-deals',
        number: '02',
        title: 'Clear Deals',
        text: 'Predictable capital budgeting with transparent commercial ledgers, itemized maintenance scopes, verified car availability, and zero hidden per-diem fees.',
        statLine: 'Line-item maintenance scope · No hidden per-diem fees',
      },
      {
        id: 'flexibility',
        number: '03',
        title: 'Flexibility',
        text: 'Lease structures engineered around your specific production and harvest cycles, with tailored terms from seasonal surge to multi-year master leases.',
        statLine: '1-to-7 year leases · Seasonal surge relief',
      },
      {
        id: 'shipper-first',
        number: '04',
        title: 'Shipper-First Partnership',
        text: 'We act as an extension of your logistics department, assisting with siding evaluations, carrier clearances, transload siting, and fleet right-sizing.',
        statLine: 'Siding reviews · Continental logistics advisory',
      },
      {
        id: 'environmental',
        number: '05',
        title: 'Environmental Stewardship',
        text: 'Moving freight by rail is 3 to 4 times more fuel-efficient than highway trucking, reducing greenhouse gas emissions by up to 75% per ton-mile.',
        statLine: '75% lower GHG emissions · 3–4x fuel efficiency',
      },
      {
        id: 'swift-response',
        number: '06',
        title: 'Swift Commercial Response',
        text: 'Fast decision-making and rapid proposal turnaround within 24–48 hours, so you never miss an industrial contract or harvest shipping window.',
        statLine: '24–48hr turnaround · Direct principal access',
      },
    ],
  },
  costEstimator: {
    categoryRates: [
      {
        id: 'boxcars',
        name: 'Boxcars',
        baseNetMin: 475,
        baseNetMax: 750,
        baseFullMin: 650,
        baseFullMax: 980,
        truckloadEquivalent: 3.5,
        avgPayloadTons: 90,
      },
      {
        id: 'covered-hoppers',
        name: 'Covered Hoppers',
        baseNetMin: 520,
        baseNetMax: 850,
        baseFullMin: 700,
        baseFullMax: 1150,
        truckloadEquivalent: 4.0,
        avgPayloadTons: 105,
      },
      {
        id: 'open-top-hoppers',
        name: 'Open-Top Hoppers',
        baseNetMin: 420,
        baseNetMax: 680,
        baseFullMin: 590,
        baseFullMax: 890,
        truckloadEquivalent: 4.2,
        avgPayloadTons: 105,
      },
      {
        id: 'gondolas',
        name: 'Gondolas',
        baseNetMin: 450,
        baseNetMax: 720,
        baseFullMin: 620,
        baseFullMax: 940,
        truckloadEquivalent: 4.0,
        avgPayloadTons: 102,
      },
      {
        id: 'centerbeam-flatcars',
        name: 'Centerbeam Flatcars',
        baseNetMin: 490,
        baseNetMax: 780,
        baseFullMin: 670,
        baseFullMax: 990,
        truckloadEquivalent: 3.8,
        avgPayloadTons: 98,
      },
      {
        id: 'bulkhead-flatcars',
        name: 'General-Purpose & Bulkhead Flatcars',
        baseNetMin: 460,
        baseNetMax: 740,
        baseFullMin: 630,
        baseFullMax: 950,
        truckloadEquivalent: 3.7,
        avgPayloadTons: 95,
      },
      {
        id: 'tank-cars',
        name: 'Tank Cars',
        baseNetMin: 680,
        baseNetMax: 1150,
        baseFullMin: 880,
        baseFullMax: 1480,
        truckloadEquivalent: 3.5,
        avgPayloadTons: 110,
      },
    ],
    termFactors: [
      { id: 'short', name: 'Short-Term / Surge (3–12 Mos)', factor: 1.12, note: 'Higher monthly rate for seasonal peaks or bridge capacity' },
      { id: 'medium', name: 'Medium-Term (1–3 Years)', factor: 1.0, note: 'Standard commercial leasing market baseline' },
      { id: 'long', name: 'Long-Term (3–5+ Years)', factor: 0.9, note: 'Discounted monthly rate for multi-year capital commitment' },
    ],
    volumeTiers: [
      { minQty: 50, discountPercent: 10 },
      { minQty: 20, discountPercent: 7 },
      { minQty: 10, discountPercent: 4 },
      { minQty: 5, discountPercent: 2 },
    ],
    regionFactors: [
      { id: 'gulf-coast', name: 'Gulf Coast / Houston Rail Hub (Class I Trunklines)', factor: 1.0 },
      { id: 'midwest', name: 'Midwest / Chicago Gateway', factor: 1.02 },
      { id: 'southeast', name: 'Southeast / Atlanta & Jacksonville Corridors', factor: 1.03 },
      { id: 'southwest-west', name: 'Southwest / Western Siding', factor: 1.05 },
      { id: 'pnw', name: 'Pacific Northwest Corridors', factor: 1.06 },
      { id: 'canada-border', name: 'Canada / Cross-Border Transits', factor: 1.08 },
    ],
  },
  equipmentOverrides: [
    {
      id: 'boxcars',
      name: 'Boxcars',
      subtitle: 'Standard & High-Cube Dry Freight Equipment',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922683/coastroadcapital/crc_equipment_category-boxcars.jpg',
      description:
        'Standard 50-ft & 60-ft high-cube boxcars engineered for dry commodities, paper rolls, auto parts, and packaged building products.',
      typicalCommodities: 'Paper Rolls, Lumber, Food Products, Auto Parts, Canned Goods',
      baseMonthlyRate: 650,
      availableStatus: 'Available for Inquiries',
      capacities: '5,200 – 7,300 cu ft • 70T to 100T Payload',
    },
    {
      id: 'covered-hoppers',
      name: 'Covered Hoppers',
      subtitle: 'Gravity & Pneumatic Dry Bulk Railcars',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922688/coastroadcapital/crc_equipment_category-covered-hoppers.jpg',
      description:
        'Gravity-discharge and pneumatic covered hoppers from 3,281 to 5,400 cu ft for grain, cement, frac sand, and plastic pellets.',
      typicalCommodities: 'Grain, Cement, Frac Sand, Plastic Pellets, Fertilizer',
      baseMonthlyRate: 720,
      availableStatus: 'High Demand • Inquire Ahead',
      capacities: '3,281 – 5,400 cu ft • 3 to 4 Discharge Bays',
    },
    {
      id: 'open-top-hoppers',
      name: 'Open-Top Hoppers',
      subtitle: 'Heavy Aggregate, Ballast & Mineral Rolling Stock',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922692/coastroadcapital/crc_equipment_category-open-top-hoppers.jpg',
      description:
        'Heavy aggregate and mineral cars with rapid bottom discharge doors for quarry stone, ballast, coal, and heavy industrial scrap.',
      typicalCommodities: 'Railroad Ballast, Crushed Stone, Coal, Ore, Aggregate',
      baseMonthlyRate: 590,
      availableStatus: 'Available for Sourcing',
      capacities: '2,800 – 4,000 cu ft • Longitudinal & Transverse Doors',
    },
    {
      id: 'gondolas',
      name: 'Gondolas',
      subtitle: 'Mill Gondolas & Coil Cars for Heavy Materials',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922690/coastroadcapital/crc_equipment_category-gondolas.jpg',
      description:
        'Mill gondolas (52-ft & 65-ft) and coil cars built for structural steel, pipe, ties, and heavy industrial scrap metal.',
      typicalCommodities: 'Structural Steel, Rebar, Coiled Steel, Industrial Scrap, Ties',
      baseMonthlyRate: 640,
      availableStatus: 'Available for Inquiries',
      capacities: '52-ft & 65-ft Lengths • 100-Ton Truck Assemblies',
    },
    {
      id: 'centerbeam-flatcars',
      name: 'Centerbeam Flatcars',
      subtitle: 'Partitioned Flatcars for Weather-Wrapped Lumber',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922687/coastroadcapital/crc_equipment_category-centerbeam.jpg',
      description:
        '65-ft and 73-ft partitioned flatcars optimized for bundled dimensional lumber, plywood, wallboard, and engineered wood products.',
      typicalCommodities: 'Dimensional Lumber, Plywood, Wallboard, Building Products',
      baseMonthlyRate: 780,
      availableStatus: 'Available for Inquiries',
      capacities: '73-ft AAR Plate F • 286,000 lbs Gross Rail Load',
    },
    {
      id: 'bulkhead-flatcars',
      name: 'General-Purpose & Bulkhead Flatcars',
      subtitle: 'Heavy Deck Rolling Stock for Machinery & Steel',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922685/coastroadcapital/crc_equipment_category-bulkhead.jpg',
      description:
        'Heavy-duty flat decks with fixed end bulkheads for steel plate, oversized machinery, utility poles, and defense freight.',
      typicalCommodities: 'Steel Plate, Heavy Machinery, Poles, Prefab Concrete',
      baseMonthlyRate: 690,
      availableStatus: 'Available for Inquiries',
      capacities: '60-ft to 68-ft Decks • Fixed Steel Bulkheads',
    },
    {
      id: 'tank-cars',
      name: 'Tank Cars',
      subtitle: 'General-Service & DOT-117 Liquid Tank Cars',
      image: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922694/coastroadcapital/crc_equipment_category-tank-cars.jpg',
      description:
        'General-service and hazardous material tank cars (13k to 30k gal) for ethanol, biofuels, chemicals, and agricultural food-grade oils.',
      typicalCommodities: 'Biofuels, Industrial Chemicals, Agricultural Oils, Lube Oil',
      baseMonthlyRate: 850,
      availableStatus: 'Active Portfolio',
      capacities: '13,000 – 30,000 Gal • Coiled / Insulated / Non-Coiled',
    },
  ],
  siteSelection: DEFAULT_SITE_SELECTION_CMS,
  faqs: [
    {
      id: 'faq-1',
      q: "I don't have a rail siding. Can I still use railcars?",
      a: 'Yes. Three common ways: 1) Transloading at a nearby truck-to-rail transfer facility, 2) Team tracks owned by local railroads for public loading, or 3) Reactivating dormant spur track or building a new rail connection with CRC engineering support.',
      category: 'infrastructure',
    },
    {
      id: 'faq-2',
      q: 'What is the difference between a Full-Service Lease and a Net Lease?',
      a: 'Under a Full-Service Lease, Coast Road Capital covers all routine maintenance, AAR-mandated inspections, wheel replacements, and mechanical compliance. Under a Net Lease, the lessee manages day-to-day operations and maintenance in exchange for a lower baseline monthly rental rate.',
      category: 'leasing',
    },
    {
      id: 'faq-3',
      q: 'How fast can Coast Road Capital source equipment for a project?',
      a: 'Standard equipment classes (boxcars, covered hoppers, gondolas) can typically be marshaled and deployed within 30 to 60 days. Specialty or custom-modified equipment timelines depend on interchange staging and shop scheduling.',
      category: 'sourcing',
    },
    {
      id: 'faq-4',
      q: 'What Class I railroads does Coast Road Capital coordinate with?',
      a: 'We work across the entire North American railroad network, interfacing with BNSF Railway, Union Pacific, CSX Transportation, Norfolk Southern, Canadian National (CN), and Canadian Pacific Kansas City (CPKC), plus regional and short-line carriers.',
      category: 'partnerships',
    },
  ],
  media: [
    {
      id: 'img-1',
      title: 'Angular CRC Railroad Badge Logo',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922674/coastroadcapital/crc_branding_crc-badge.webp',
      category: 'branding',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-2',
      title: 'Coast Road Capital Monogram Header Logo',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922680/coastroadcapital/crc_branding_crc-logo-white.webp',
      category: 'branding',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-3',
      title: 'Hero Railroad Photography (DSC_0004)',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg',
      category: 'hero',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-4',
      title: 'Covered Hoppers Category Image',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922688/coastroadcapital/crc_equipment_category-covered-hoppers.jpg',
      category: 'equipment',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-5',
      title: 'Boxcars Category Image',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922683/coastroadcapital/crc_equipment_category-boxcars.jpg',
      category: 'equipment',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-6',
      title: 'Open-Top Hoppers Category Image',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922692/coastroadcapital/crc_equipment_category-open-top-hoppers.jpg',
      category: 'equipment',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-7',
      title: 'Tank Cars Category Image',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922694/coastroadcapital/crc_equipment_category-tank-cars.jpg',
      category: 'equipment',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-8',
      title: 'Gondolas Category Image',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922690/coastroadcapital/crc_equipment_category-gondolas.jpg',
      category: 'equipment',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-9',
      title: 'Centerbeam Flatcars Category Image',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922687/coastroadcapital/crc_equipment_category-centerbeam.jpg',
      category: 'equipment',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-10',
      title: 'Bulkhead Flatcars Category Image',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922685/coastroadcapital/crc_equipment_category-bulkhead.jpg',
      category: 'equipment',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-11',
      title: 'Transload & Siding Operations',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922736/coastroadcapital/crc_trains_serving_industries-additional_railcar_images_dsc06309__1_.jpg',
      category: 'gallery',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
    {
      id: 'img-12',
      title: 'Freight Train Heavy Haul',
      url: 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922738/coastroadcapital/crc_trains_serving_industries-additional_railcar_images_dsc09750_1_.jpg',
      category: 'gallery',
      dateAdded: new Date('2026-10-21').toISOString(),
    },
  ],
};

interface CmsContextValue {
  cms: CmsContentData;
  isLoading: boolean;
  refreshCms: () => Promise<void>;
}

const CmsContext = createContext<CmsContextValue>({
  cms: DEFAULT_FALLBACK_CONTENT,
  isLoading: false,
  refreshCms: async () => {},
});

export const CmsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cms, setCms] = useState<CmsContentData>(DEFAULT_FALLBACK_CONTENT);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadContent = useCallback(async () => {
    try {
      const data = await fetchCmsContentApi();
      if (data) {
        // Deep merge with fallback so missing keys don't break components
        setCms({
          ...DEFAULT_FALLBACK_CONTENT,
          ...data,
          companyInfo: { ...DEFAULT_FALLBACK_CONTENT.companyInfo, ...(data.companyInfo || {}) },
          hero: { ...DEFAULT_FALLBACK_CONTENT.hero, ...(data.hero || {}) },
          announcement: { ...DEFAULT_FALLBACK_CONTENT.announcement, ...(data.announcement || {}) },
          home: {
            ...DEFAULT_FALLBACK_CONTENT.home,
            ...(data.home || {}),
            hero: { ...DEFAULT_FALLBACK_CONTENT.home?.hero, ...(data.home?.hero || {}) },
            servicesHeader: { ...DEFAULT_FALLBACK_CONTENT.home?.servicesHeader, ...(data.home?.servicesHeader || {}) },
            services: data.home?.services || DEFAULT_FALLBACK_CONTENT.home?.services,
            whoWeAre: { ...DEFAULT_FALLBACK_CONTENT.home?.whoWeAre, ...(data.home?.whoWeAre || {}) },
            estimatorCallout: { ...DEFAULT_FALLBACK_CONTENT.home?.estimatorCallout, ...(data.home?.estimatorCallout || {}) },
            deliveryProcess: {
              ...DEFAULT_FALLBACK_CONTENT.home?.deliveryProcess,
              ...(data.home?.deliveryProcess || {}),
              steps:
                data.home?.deliveryProcess?.steps && data.home.deliveryProcess.steps.length > 0
                  ? data.home.deliveryProcess.steps
                  : DEFAULT_FALLBACK_CONTENT.home?.deliveryProcess?.steps,
            },
            railroadSupportBento: data.home?.railroadSupportBento || DEFAULT_FALLBACK_CONTENT.home?.railroadSupportBento,
            partnerCarrier: { ...DEFAULT_FALLBACK_CONTENT.home?.partnerCarrier, ...(data.home?.partnerCarrier || {}) },
          },
          about: {
            ...DEFAULT_FALLBACK_CONTENT.about,
            ...(data.about || {}),
            hero: { ...DEFAULT_FALLBACK_CONTENT.about?.hero, ...(data.about?.hero || {}) },
            heritage: { ...DEFAULT_FALLBACK_CONTENT.about?.heritage, ...(data.about?.heritage || {}) },
            leadership: { ...DEFAULT_FALLBACK_CONTENT.about?.leadership, ...(data.about?.leadership || {}) },
          },
          companyValues: {
            ...DEFAULT_FALLBACK_CONTENT.companyValues,
            ...(data.companyValues || {}),
            hero: { ...DEFAULT_FALLBACK_CONTENT.companyValues?.hero, ...(data.companyValues?.hero || {}) },
            values: data.companyValues?.values || DEFAULT_FALLBACK_CONTENT.companyValues?.values,
          },
          railroadPartnerships: {
            ...DEFAULT_FALLBACK_CONTENT.railroadPartnerships,
            ...(data.railroadPartnerships || {}),
            hero: { ...DEFAULT_FALLBACK_CONTENT.railroadPartnerships?.hero, ...(data.railroadPartnerships?.hero || {}) },
            bentoCards: data.railroadPartnerships?.bentoCards || DEFAULT_FALLBACK_CONTENT.railroadPartnerships?.bentoCards,
            partnerCarrier: { ...DEFAULT_FALLBACK_CONTENT.railroadPartnerships?.partnerCarrier, ...(data.railroadPartnerships?.partnerCarrier || {}) },
          },
          costEstimator: {
            ...DEFAULT_FALLBACK_CONTENT.costEstimator,
            ...(data.costEstimator || {}),
            categoryRates:
              data.costEstimator?.categoryRates && data.costEstimator.categoryRates.length > 0
                ? data.costEstimator.categoryRates
                : DEFAULT_FALLBACK_CONTENT.costEstimator?.categoryRates || [],
            termFactors:
              data.costEstimator?.termFactors && data.costEstimator.termFactors.length > 0
                ? data.costEstimator.termFactors
                : DEFAULT_FALLBACK_CONTENT.costEstimator?.termFactors || [],
            volumeTiers:
              data.costEstimator?.volumeTiers && data.costEstimator.volumeTiers.length > 0
                ? data.costEstimator.volumeTiers
                : DEFAULT_FALLBACK_CONTENT.costEstimator?.volumeTiers || [],
            regionFactors:
              data.costEstimator?.regionFactors && data.costEstimator.regionFactors.length > 0
                ? data.costEstimator.regionFactors
                : DEFAULT_FALLBACK_CONTENT.costEstimator?.regionFactors || [],
          },
          siteSelection: {
            ...DEFAULT_SITE_SELECTION_CMS,
            ...(data.siteSelection || {}),
            hero: { ...DEFAULT_SITE_SELECTION_CMS.hero, ...(data.siteSelection?.hero || {}) },
            stepsCopy: { ...DEFAULT_SITE_SELECTION_CMS.stepsCopy, ...(data.siteSelection?.stepsCopy || {}) },
            trackCostConstants: {
              ...DEFAULT_SITE_SELECTION_CMS.trackCostConstants,
              ...(data.siteSelection?.trackCostConstants || {}),
            },
            quickCorridors:
              data.siteSelection?.quickCorridors && data.siteSelection.quickCorridors.length > 0
                ? data.siteSelection.quickCorridors
                : DEFAULT_SITE_SELECTION_CMS.quickCorridors,
            sampleProperties:
              data.siteSelection?.sampleProperties && data.siteSelection.sampleProperties.length > 0
                ? data.siteSelection.sampleProperties
                : DEFAULT_SITE_SELECTION_CMS.sampleProperties,
            projectRequest: { ...DEFAULT_SITE_SELECTION_CMS.projectRequest, ...(data.siteSelection?.projectRequest || {}) },
            faqs:
              data.siteSelection?.faqs && data.siteSelection.faqs.length > 0
                ? data.siteSelection.faqs
                : DEFAULT_SITE_SELECTION_CMS.faqs,
          },
          equipmentOverrides:
            data.equipmentOverrides && data.equipmentOverrides.length > 0
              ? data.equipmentOverrides
              : DEFAULT_FALLBACK_CONTENT.equipmentOverrides,
          faqs: data.faqs && data.faqs.length > 0 ? data.faqs : DEFAULT_FALLBACK_CONTENT.faqs,
          media: data.media && data.media.length > 0 ? data.media : DEFAULT_FALLBACK_CONTENT.media,
        });
      }
    } catch {
      // Graceful fallback to static defaults
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  return (
    <CmsContext.Provider value={{ cms, isLoading, refreshCms: loadContent }}>
      {children}
    </CmsContext.Provider>
  );
};

export const useCms = () => useContext(CmsContext);
