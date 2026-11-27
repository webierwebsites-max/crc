import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { PageLoadingFallback } from './components/common/LoadingFallback';
import { CmsProvider } from './context/CmsContext';

// Primary homepage direct import for instant First Contentful Paint without route suspension
import { Home } from './pages/Home';

// Lazy-loaded routes for code-splitting and isolating heavy dependencies (e.g. Three.js)
const About = lazy(() => import('./pages/About').then((m) => ({ default: m.About })));
const CompanyValues = lazy(() => import('./pages/CompanyValues').then((m) => ({ default: m.CompanyValues })));
const FAQ = lazy(() => import('./pages/FAQ').then((m) => ({ default: m.FAQ })));
const RailcarLeasing = lazy(() => import('./pages/RailcarLeasing').then((m) => ({ default: m.RailcarLeasing })));
const CostEstimator = lazy(() => import('./pages/CostEstimator').then((m) => ({ default: m.CostEstimator })));
const SiteSelection = lazy(() => import('./pages/SiteSelection').then((m) => ({ default: m.SiteSelection })));
const RailcarViewer = lazy(() => import('./pages/RailcarViewer').then((m) => ({ default: m.RailcarViewer })));
const Quote = lazy(() => import('./pages/Quote').then((m) => ({ default: m.Quote })));
const Contact = lazy(() => import('./pages/Contact').then((m) => ({ default: m.Contact })));
const RailroadPartnerships = lazy(() => import('./pages/RailroadPartnerships').then((m) => ({ default: m.RailroadPartnerships })));
const BookCall = lazy(() => import('./pages/BookCall').then((m) => ({ default: m.BookCall })));
const Admin = lazy(() => import('./pages/Admin').then((m) => ({ default: m.Admin })));
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })));

export const App: React.FC = () => {
  // Idle prefetching for critical equipment & fleet images so all tab/page transitions are instant
  useEffect(() => {
    const criticalImages = [
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922699/coastroadcapital/crc_hero_dsc_0004.webp',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922688/coastroadcapital/crc_equipment_category-covered-hoppers.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922683/coastroadcapital/crc_equipment_category-boxcars.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922692/coastroadcapital/crc_equipment_category-open-top-hoppers.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922694/coastroadcapital/crc_equipment_category-tank-cars.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922690/coastroadcapital/crc_equipment_category-gondolas.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922687/coastroadcapital/crc_equipment_category-centerbeam.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922685/coastroadcapital/crc_equipment_category-bulkhead.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922736/coastroadcapital/crc_trains_serving_industries-additional_railcar_images_dsc06309__1_.jpg',
      'https://res.cloudinary.com/xnncprxi/image/upload/v1794922738/coastroadcapital/crc_trains_serving_industries-additional_railcar_images_dsc09750_1_.jpg',
    ];

    const prefetch = () => {
      criticalImages.forEach((src) => {
        const img = new Image();
        img.src = src;
      });
    };

    if ('requestIdleCallback' in window) {
      (window as unknown as { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(prefetch);
    } else {
      setTimeout(prefetch, 1000);
    }

    // Background pre-warm ping to keep Vercel serverless function & MongoDB connection active
    try {
      const apiBase = (import.meta as unknown as { env: { VITE_API_URL?: string } }).env.VITE_API_URL || '/api';
      fetch(`${apiBase}/health`).catch(() => {});
    } catch {
      // Non-blocking fire-and-forget
    }
  }, []);

  return (
    <CmsProvider>
      <BrowserRouter>
        <Layout>
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/company-values" element={<CompanyValues />} />
              <Route path="/values" element={<Navigate to="/company-values" replace />} />
              <Route path="/faq" element={<FAQ />} />
              <Route path="/faqs" element={<Navigate to="/faq" replace />} />
              <Route path="/railcar-leasing" element={<RailcarLeasing />} />
              <Route path="/catalog" element={<Navigate to="/railcar-leasing" replace />} />
              <Route path="/cost-estimator" element={<CostEstimator />} />
              <Route path="/estimator" element={<Navigate to="/cost-estimator" replace />} />
              <Route path="/railcar-viewer" element={<RailcarViewer />} />
              <Route path="/3d-viewer" element={<Navigate to="/railcar-viewer" replace />} />
              <Route path="/viewer" element={<Navigate to="/railcar-viewer" replace />} />
              <Route path="/railroad-partnerships" element={<RailroadPartnerships />} />
              <Route path="/partnerships" element={<Navigate to="/railroad-partnerships" replace />} />
              <Route path="/track-layout" element={<SiteSelection />} />
              <Route path="/site-selection" element={<SiteSelection />} />
              <Route path="/site-planner" element={<Navigate to="/site-selection" replace />} />
              <Route path="/quote" element={<Quote />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/book-a-call" element={<BookCall />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/portal" element={<Navigate to="/admin" replace />} />
              <Route path="/cms" element={<Navigate to="/admin" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </CmsProvider>
  );
};

export default App;
