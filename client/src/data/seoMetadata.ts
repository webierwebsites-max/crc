export interface RouteSeoMeta {
  title: string;
  description: string;
  keywords: string;
  canonicalPath?: string;
  noindex?: boolean;
  breadcrumbName?: string;
  schemaType?: 'WebPage' | 'SoftwareApplication' | 'Service' | 'FAQPage' | 'AboutPage' | 'ContactPage';
}

export const DEFAULT_SEO_META: RouteSeoMeta = {
  title: 'Coast Road Capital | Freight Railcar Leasing, Fleet Sourcing & Rail Site Selection',
  description:
    'North American freight railcar leasing, private rolling stock sourcing, industrial rail spur site selection, and Class I & shortline railroad partnerships. Boxcars, covered hoppers, tank cars, gondolas, and centerbeams.',
  keywords:
    'freight railcar leasing, railcar fleet sourcing, covered hopper lease, boxcar leasing, tank car leasing, mill gondola lease, centerbeam flatcar, industrial rail spur planning, rail served site selection, Class I railroad partnerships, full service railcar lease, net railcar lease, Coast Road Capital',
  canonicalPath: '/',
  breadcrumbName: 'Home',
  schemaType: 'WebPage',
};

export const ROUTE_SEO_META: Record<string, RouteSeoMeta> = {
  '/': {
    ...DEFAULT_SEO_META,
  },
  '/railcar-leasing': {
    title: 'Railcar Leasing & Fleet Catalog (Boxcars, Hoppers, Tank Cars) | Coast Road Capital',
    description:
      'Explore 7 AAR-certified freight railcar classes available for full-service and net lease across North America: 50ft/60ft boxcars, covered hoppers, open-top hoppers, mill gondolas, centerbeams, bulkhead flatcars, and tank cars.',
    keywords:
      'railcar catalog, lease covered hopper, 50ft boxcar lease, 60ft high cube boxcar, 73ft centerbeam flatcar, mill gondola railcar, tank car lease North America, AAR Plate F railcar, 286k GRL railcar leasing',
    canonicalPath: '/railcar-leasing',
    breadcrumbName: 'Railcar Leasing',
    schemaType: 'Service',
  },
  '/cost-estimator': {
    title: 'Railcar Lease Cost Estimator & Fleet Budget Calculator | Coast Road Capital',
    description:
      'Calculate monthly per-car and fleet railcar leasing rates across full-service vs. net lease terms, volume tiers, and North American interchange regions with instant truckload displacement estimates.',
    keywords:
      'railcar lease cost, how much does it cost to lease a railcar, railcar lease rates per month, covered hopper lease rate, full service vs net lease calculator, rail vs truck freight calculator',
    canonicalPath: '/cost-estimator',
    breadcrumbName: 'Cost Estimator',
    schemaType: 'SoftwareApplication',
  },
  '/site-selection': {
    title: 'Rail Site Selection Tool, Aerial Explorer & Spline Track Planner | Coast Road Capital',
    description:
      'Evaluate rail-served industrial properties with satellite & topographic imagery, sketch spline track spurs and double-ended sidings, estimate rail construction budgets ($/ft & turnouts), and browse sample parcels.',
    keywords:
      'rail served industrial site selection, rail spur layout planner, railroad siding construction cost per foot, turnout installation cost, industrial track feasibility tool, spline rail planner, rail compatible real estate',
    canonicalPath: '/site-selection',
    breadcrumbName: 'Site Selection Tool',
    schemaType: 'SoftwareApplication',
  },
  '/track-layout': {
    title: 'Rail Site Selection Tool, Aerial Explorer & Spline Track Planner | Coast Road Capital',
    description:
      'Evaluate rail-served industrial properties with satellite & topographic imagery, sketch spline track spurs and double-ended sidings, estimate rail construction budgets ($/ft & turnouts), and browse sample parcels.',
    keywords:
      'rail spur layout planner, railroad siding cost calculator, industrial track layout tool, rail served property search',
    canonicalPath: '/site-selection',
    breadcrumbName: 'Site Selection Tool',
    schemaType: 'SoftwareApplication',
  },
  '/railcar-viewer': {
    title: '3D Railcar Viewer & Loading Capacity Visualizer | Coast Road Capital',
    description:
      'Inspect freight railcar dimensions, Plate clearance profiles, GRL axle load capacity, and commodity loading simulations in our interactive 3D railcar viewer.',
    keywords:
      '3D railcar viewer, freight railcar dimensions, railcar loading simulation, AAR plate clearance diagram, covered hopper unloading animation',
    canonicalPath: '/railcar-viewer',
    breadcrumbName: '3D Railcar Viewer',
    schemaType: 'SoftwareApplication',
  },
  '/railroad-partnerships': {
    title: 'Class I & Shortline Railroad Commercial Partnerships | Coast Road Capital',
    description:
      'Helping Class I, regional, and shortline freight railroads grow online carload traffic through shipper acquisition, industrial site activation, transloading, and private railcar sourcing.',
    keywords:
      'shortline railroad commercial development, Class I railroad partnership, grow online carload volume, industrial rail development, transload freight development, dormant spur reactivation',
    canonicalPath: '/railroad-partnerships',
    breadcrumbName: 'Railroad Partnerships',
    schemaType: 'Service',
  },
  '/about': {
    title: 'About Coast Road Capital | Rail Freight Advisory & Leadership',
    description:
      'Founded in Tampa, Florida, Coast Road Capital bridges industrial shippers and North American freight railroads with practical railcar leasing, equipment sourcing, and siding development.',
    keywords:
      'Coast Road Capital, Samuel Lowe, Ivan Pla, Tampa FL railcar leasing, freight rail advisory, railroad logistics bridge, rail and trucking intermodal strategy',
    canonicalPath: '/about',
    breadcrumbName: 'About Us',
    schemaType: 'AboutPage',
  },
  '/company-values': {
    title: 'Company Values & Operating Principles | Coast Road Capital',
    description:
      'Explore Coast Road Capital operating principles: safety, AAR mechanical reliability, transparent leasing terms, environmental sustainability, and collaborative shipper-railroad execution.',
    keywords:
      'Coast Road Capital values, railcar safety standards, AAR Rule 88 compliance, sustainable freight rail transport, transparent railcar leasing',
    canonicalPath: '/company-values',
    breadcrumbName: 'Company Values',
    schemaType: 'WebPage',
  },
  '/faq': {
    title: 'Railcar Leasing & Industrial Siding FAQs | Coast Road Capital',
    description:
      'Answers to top questions on freight railcar leasing: full-service vs. net leases, minimum car counts, transloading without a rail siding, AAR inspections, and interchange lead times.',
    keywords:
      'railcar leasing FAQ, full service vs net railcar lease, ship by rail without siding, transload vs private spur, AAR Rule 88 railcar inspection, lease 1 railcar',
    canonicalPath: '/faq',
    breadcrumbName: 'FAQ',
    schemaType: 'FAQPage',
  },
  '/quote': {
    title: 'Request a Railcar Lease or Siding Feasibility Quote | Coast Road Capital',
    description:
      'Submit your freight commodity, railcar quantity (or select flexible/unsure), delivery corridor, or track layout specs to receive tailored railcar leasing availability and commercial terms.',
    keywords:
      'railcar lease quote, request railcar availability, industrial spur RFP, private freight car pricing inquiry, Coast Road Capital quote',
    canonicalPath: '/quote',
    breadcrumbName: 'Request a Quote',
    schemaType: 'ContactPage',
  },
  '/contact': {
    title: 'Contact Coast Road Capital | Tampa HQ & Freight Desk',
    description:
      'Reach Coast Road Capital in Tampa, FL for railcar fleet sourcing, industrial siding engineering, shortline partnerships, or consultation scheduling.',
    keywords:
      'contact Coast Road Capital, railcar leasing phone number, Tampa FL freight rail company, industrial siding consultation',
    canonicalPath: '/contact',
    breadcrumbName: 'Contact',
    schemaType: 'ContactPage',
  },
  '/book-a-call': {
    title: 'Schedule a Railcar Leasing & Site Consultation | Coast Road Capital',
    description:
      'Book a direct strategy call with Coast Road Capital to review railcar leasing rates, facility track compatibility, or Class I railroad switch onboarding.',
    keywords:
      'book railcar consultation, schedule rail freight call, industrial siding review call, Coast Road Capital consultation',
    canonicalPath: '/book-a-call',
    breadcrumbName: 'Book a Call',
    schemaType: 'ContactPage',
  },
  '/admin': {
    title: 'Admin Console | Coast Road Capital',
    description: 'Internal administrative console for Coast Road Capital.',
    keywords: 'Coast Road Capital admin',
    canonicalPath: '/admin',
    noindex: true,
  },
  '/portal': {
    title: 'Admin Console | Coast Road Capital',
    description: 'Internal administrative console for Coast Road Capital.',
    keywords: 'Coast Road Capital portal',
    canonicalPath: '/admin',
    noindex: true,
  },
  '/cms': {
    title: 'Admin Console | Coast Road Capital',
    description: 'Internal administrative console for Coast Road Capital.',
    keywords: 'Coast Road Capital CMS',
    canonicalPath: '/admin',
    noindex: true,
  },
};

