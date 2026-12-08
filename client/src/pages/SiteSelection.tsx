import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  FileText,
  PhoneCall,
  CheckCircle2,
  Send,
} from 'lucide-react';
import '../features/site-selection/SiteSelection.css';
import { useCms } from '../context/CmsContext';
import { optimizeImageUrl } from '../utils/imageUtils';
import { AerialSiteReview, type AerialSiteHandoff } from '../features/site-selection/AerialSiteReview';
import { SpurAlignmentPlanner, type PlannerSyncState } from '../features/site-selection/SpurAlignmentPlanner';
import { TrackCostCalculator } from '../features/site-selection/TrackCostCalculator';
import { PropertyLocatorSection } from '../features/site-selection/PropertyLocatorSection';
import {
  SERVICE_GROUPS,
  DEFAULT_SITE_SELECTION_FAQS,
  type SampleProperty,
} from '../features/site-selection/siteSelectionData';
import { submitInquiry } from '../services/api';
import { nf } from '../features/site-selection/trackMath';

export const SiteSelection: React.FC = () => {
  const { cms } = useCms();
  const ssCms = cms.siteSelection;

  const [activeSite, setActiveSite] = useState<AerialSiteHandoff | null>(null);
  const [externalFocusSite, setExternalFocusSite] = useState<{
    name: string;
    address: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [syncedLayout, setSyncedLayout] = useState<PlannerSyncState | null>(null);

  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [reqName, setReqName] = useState<string>('');
  const [reqCompany, setReqCompany] = useState<string>('');
  const [reqEmail, setReqEmail] = useState<string>('');
  const [reqPhone, setReqPhone] = useState<string>('');
  const [reqLocation, setReqLocation] = useState<string>('');
  const [reqRailroad, setReqRailroad] = useState<string>('');
  const [reqStage, setReqStage] = useState<string>('Evaluating feasibility');
  const [reqNotes, setReqNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitRef, setSubmitRef] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const plannerSecRef = useRef<HTMLElement | null>(null);
  const calcSecRef = useRef<HTMLElement | null>(null);
  const locatorSecRef = useRef<HTMLElement | null>(null);
  const aerialSecRef = useRef<HTMLElement | null>(null);
  const requestFormRef = useRef<HTMLElement | null>(null);

  const handleAerialToPlanner = (handoff: AerialSiteHandoff) => {
    setActiveSite(handoff);
    setReqLocation(handoff.address);
    if (handoff.detectedRailName) setReqRailroad(handoff.detectedRailName);
    setTimeout(() => plannerSecRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const handleSyncToCalculator = (state: PlannerSyncState) => {
    setSyncedLayout(state);
    setTimeout(() => calcSecRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const handleSendLayoutToForm = (state: PlannerSyncState) => {
    setSyncedLayout(state);
    setReqNotes((prev) => (prev ? `${prev}\n\n${state.summaryText}` : state.summaryText));
    setTimeout(() => requestFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const handleAddEstimateToRequest = (estimateSummary: string) => {
    setReqNotes((prev) => (prev ? `${prev}\n\n${estimateSummary}` : estimateSummary));
    setTimeout(() => requestFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const handlePropertyToPlanner = (prop: SampleProperty) => {
    setActiveSite({
      name: prop.name,
      address: `${prop.loc} (${prop.lat.toFixed(4)}, ${prop.lng.toFixed(4)})`,
      lat: prop.lat,
      lng: prop.lng,
      distanceFt: prop.rail.dist,
      detectedBearingDeg: 0,
      detectedRailName: prop.rail.corridor,
      routeFt: prop.infra.trackFt || null,
    });
    setReqLocation(`${prop.name} — ${prop.loc}`);
    setReqRailroad(prop.rail.corridor);
    setTimeout(() => plannerSecRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const handlePropertyToAerial = (prop: SampleProperty) => {
    setExternalFocusSite({
      name: prop.name,
      address: prop.loc,
      lat: prop.lat,
      lng: prop.lng,
    });
    setTimeout(() => aerialSecRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const toggleService = (name: string) => {
    setSelectedServices((prev) => (prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]));
  };

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!reqName.trim() || !reqCompany.trim() || !reqEmail.trim() || !reqLocation.trim()) {
      setSubmitError('Please enter your name, company, email address, and site location.');
      return;
    }

    setSubmitting(true);
    try {
      const combinedNotes = [
        selectedServices.length ? `Selected Services: ${selectedServices.join('; ')}` : null,
        `Project Stage: ${reqStage}`,
        reqRailroad ? `Adjacent / Serving Railroad: ${reqRailroad}` : null,
        reqNotes.trim() || null,
      ]
        .filter(Boolean)
        .join('\n\n');

      const res = await submitInquiry({
        name: reqName.trim(),
        company: reqCompany.trim(),
        email: reqEmail.trim(),
        phone: reqPhone.trim() || undefined,
        category: 'Site Selection & Track Engineering',
        configuration: reqRailroad || undefined,
        quantity: syncedLayout?.unsureCars
          ? "I'm not sure"
          : syncedLayout
          ? `${syncedLayout.carsHeld} cars (${nf(syncedLayout.totalTrackFt)} ft siding)`
          : undefined,
        message: `Site Location: ${reqLocation.trim()}\n\n${combinedNotes}`,
        type: 'quote',
        sourceUrl: window.location.href,
      });

      setSubmitRef(res.referenceId || res.referenceNumber || 'CRC-INQ');
    } catch {
      setSubmitError('Unable to submit right now. Please try again or email leasing@coastroadcapital.com.');
    } finally {
      setSubmitting(false);
    }
  };

  const engineeringFaqs =
    ssCms?.faqs && ssCms.faqs.length > 0 ? ssCms.faqs : DEFAULT_SITE_SELECTION_FAQS;

  const heroHighlights =
    ssCms?.hero?.highlights && ssCms.hero.highlights.length > 0
      ? ssCms.hero.highlights
      : [
          'USGS & Google Maps Satellite',
          'Google Earth 3D Explorer',
          'Auto-Detect & Angled Mainline',
          'Interactive Spur & Cost Engine',
        ];

  return (
    <div className="ss-page">
      {/* =========================================================================
          BRIGHT HERO BANNER
          ========================================================================= */}
      <section className="ss-hero">
        <div className="container">
          <div style={{ maxWidth: '880px' }}>
            <h1 className="ss-hero-title">
              {ssCms?.hero?.headline || 'Site Selection, Satellite Rail Explorer & Track Planner'}
            </h1>
            <p className="ss-hero-sub">
              {ssCms?.hero?.subheadline ||
                'Identify rail-compatible facilities from above, detect or angle nearby mainlines, sketch your dock and industrial track spur, and estimate construction costs in one connected workflow.'}
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1.25rem',
                alignItems: 'center',
                paddingTop: '1.15rem',
                borderTop: '1px solid #E2E8F0',
              }}
            >
              {heroHighlights.map((item) => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#AA2E1F', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 600 }}>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          STEP 1: AERIAL SITE REVIEW
          ========================================================================= */}
      <section ref={aerialSecRef} className="section section-white" style={{ paddingTop: '2rem', paddingBottom: '3.25rem' }}>
        <div className="container">
          <AerialSiteReview onSendToPlanner={handleAerialToPlanner} externalFocusSite={externalFocusSite} />
        </div>
      </section>

      {/* =========================================================================
          STEP 2: INTERACTIVE SPUR ALIGNMENT PLANNER
          ========================================================================= */}
      <section
        ref={plannerSecRef}
        className="section section-subtle"
        style={{ paddingTop: '3.25rem', paddingBottom: '3.25rem', borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0' }}
      >
        <div className="container">
          <SpurAlignmentPlanner
            activeSite={activeSite}
            onClearSite={() => setActiveSite(null)}
            onSyncCostCalculator={handleSyncToCalculator}
            onSendLayoutToForm={handleSendLayoutToForm}
          />
        </div>
      </section>

      {/* =========================================================================
          STEP 3: TRACK CONSTRUCTION BUDGET CALCULATOR
          ========================================================================= */}
      <section ref={calcSecRef} className="section section-white" style={{ paddingTop: '3.25rem', paddingBottom: '3.25rem' }}>
        <div className="container">
          <TrackCostCalculator syncedLayout={syncedLayout} onAddEstimateToRequest={handleAddEstimateToRequest} />
        </div>
      </section>

      {/* =========================================================================
          STEP 4: SAMPLE RAIL-COMPATIBLE PROPERTY LOCATOR
          ========================================================================= */}
      <section
        ref={locatorSecRef}
        className="section section-subtle"
        style={{ paddingTop: '3.25rem', paddingBottom: '3.25rem', borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0' }}
      >
        <div className="container">
          <PropertyLocatorSection
            onPlanTrackForProperty={handlePropertyToPlanner}
            onFocusOnAerialMap={handlePropertyToAerial}
          />
        </div>
      </section>

      {/* =========================================================================
          SERVICES CHECKLIST & PROJECT REQUEST FORM
          ========================================================================= */}
      <section ref={requestFormRef} id="track-project-request" className="section section-white">
        <div className="container">
          <div style={{ marginBottom: '2.25rem' }}>
            <span className="eyebrow">{ssCms?.projectRequest?.servicesEyebrow || 'What Can We Help With?'}</span>
            <h2 style={{ marginBottom: '0.5rem', color: '#0A0A09' }}>
              {ssCms?.projectRequest?.servicesTitle || 'Select Your Track & Site Objectives'}
            </h2>
            <p style={{ color: '#64748B', maxWidth: '680px' }}>
              {ssCms?.projectRequest?.servicesDesc ||
                'Check what applies to your facility. Your selections and layout specifications automatically carry into the project inquiry below.'}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(265px, 1fr))', gap: '1.35rem', marginBottom: '3rem' }}>
            {SERVICE_GROUPS.map((grp) => (
              <div key={grp.title} className="ss-card" style={{ padding: '1.3rem' }}>
                <h4
                  style={{
                    fontFamily: 'var(--font-railroad)',
                    fontStyle: 'italic',
                    fontWeight: 700,
                    fontSize: '1.08rem',
                    letterSpacing: '0.05em',
                    color: 'var(--color-red)',
                    marginBottom: '0.35rem',
                  }}
                >
                  {grp.title}
                </h4>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginBottom: '0.9rem' }}>{grp.intro}</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', borderTop: '1px solid #F1F5F9', paddingTop: '0.8rem' }}>
                  {grp.items.map((item) => {
                    const checked = selectedServices.includes(item.name);
                    return (
                      <label
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.6rem',
                          cursor: 'pointer',
                          padding: '0.45rem 0.5rem',
                          borderRadius: '6px',
                          backgroundColor: checked ? 'var(--color-red-light)' : 'transparent',
                          transition: 'background 140ms ease',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleService(item.name)}
                          style={{ marginTop: '3px', accentColor: 'var(--color-red)', width: '16px', height: '16px', flexShrink: 0 }}
                        />
                        <div>
                          <strong style={{ fontSize: '0.88rem', color: checked ? 'var(--color-red)' : '#0A0A09', display: 'block' }}>
                            {item.name}
                          </strong>
                          <span style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.4, display: 'block' }}>
                            {item.desc}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Project Submission Form */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '2rem', alignItems: 'start' }}>
            <div>
              <span className="eyebrow">{ssCms?.projectRequest?.eyebrow || 'Project Request'}</span>
              <h2 style={{ marginBottom: '0.75rem', color: '#0A0A09' }}>
                {ssCms?.projectRequest?.title || 'Start a Track & Site Feasibility Review'}
              </h2>
              <p style={{ color: '#475569', lineHeight: 1.7, marginBottom: '1.35rem' }}>
                {ssCms?.projectRequest?.desc ||
                  'Share your location, layout preferences, and commodity details. Coast Road Capital responds with what can be confirmed from rail records, what requires field inspection, and next steps with the serving railroad.'}
              </p>

              <figure
                className="ss-card"
                style={{
                  margin: 0,
                  overflow: 'hidden',
                  borderRadius: '10px',
                  border: '1px solid #E2E8F0',
                  backgroundColor: '#FFFFFF',
                }}
              >
                <img
                  src={optimizeImageUrl(
                    ssCms?.projectRequest?.imageUrl ||
                    'https://res.cloudinary.com/xnncprxi/image/upload/v1794922709/coastroadcapital/crc_services_track-construction-1.webp',
                    800
                  )}
                  alt="Panel track construction and industrial rail siding installation"
                  width={580}
                  height={220}
                  loading="lazy"
                  decoding="async"
                  style={{
                    width: '100%',
                    height: '220px',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
                <figcaption
                  style={{
                    padding: '0.65rem 0.9rem',
                    fontSize: '0.78rem',
                    color: '#475569',
                    fontFamily: 'var(--font-mono)',
                    borderTop: '1px solid #E2E8F0',
                    backgroundColor: '#FAF9F7',
                  }}
                >
                  {ssCms?.projectRequest?.imageCaption || 'Panel track & industrial siding construction'}
                </figcaption>
              </figure>
            </div>

            <div className="ss-card" style={{ padding: '1.65rem' }}>
              {submitRef ? (
                <div style={{ padding: '1.5rem', textAlign: 'center' }}>
                  <CheckCircle2 size={42} style={{ color: 'var(--color-emerald)', margin: '0 auto 0.85rem' }} />
                  <h3 style={{ marginBottom: '0.5rem', color: '#0A0A09' }}>Project Request Received</h3>
                  <div
                    style={{
                      display: 'inline-block',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      backgroundColor: '#F1F5F9',
                      color: '#0A0A09',
                      padding: '0.4rem 0.85rem',
                      borderRadius: '6px',
                      marginBottom: '1rem',
                    }}
                  >
                    Reference {submitRef}
                  </div>
                  <p style={{ fontSize: '0.92rem', color: '#64748B', marginBottom: '1.25rem' }}>
                    We have logged your site and track engineering inquiry. Our team will evaluate rail records and contact you within one business day.
                  </p>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setSubmitRef(null);
                      setReqNotes('');
                    }}
                  >
                    Submit Another Site Inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleProjectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                  {submitError && (
                    <div style={{ padding: '0.7rem 0.9rem', borderRadius: '6px', backgroundColor: 'var(--color-red-light)', color: 'var(--color-red)', fontSize: '0.84rem', fontWeight: 600 }}>
                      {submitError}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
                    <div>
                      <label htmlFor="req-name" className="form-label" style={{ fontSize: '0.82rem' }}>Name *</label>
                      <input id="req-name" type="text" required className="form-control" value={reqName} onChange={(e) => setReqName(e.target.value)} />
                    </div>
                    <div>
                      <label htmlFor="req-co" className="form-label" style={{ fontSize: '0.82rem' }}>Company *</label>
                      <input id="req-co" type="text" required className="form-control" value={reqCompany} onChange={(e) => setReqCompany(e.target.value)} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
                    <div>
                      <label htmlFor="req-em" className="form-label" style={{ fontSize: '0.82rem' }}>Work Email *</label>
                      <input id="req-em" type="email" required className="form-control" value={reqEmail} onChange={(e) => setReqEmail(e.target.value)} />
                    </div>
                    <div>
                      <label htmlFor="req-ph" className="form-label" style={{ fontSize: '0.82rem' }}>Phone</label>
                      <input id="req-ph" type="tel" className="form-control" value={reqPhone} onChange={(e) => setReqPhone(e.target.value)} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
                    <div>
                      <label htmlFor="req-loc" className="form-label" style={{ fontSize: '0.82rem' }}>Site Location / Parcel *</label>
                      <input id="req-loc" type="text" required placeholder="City, ST or address" className="form-control" value={reqLocation} onChange={(e) => setReqLocation(e.target.value)} />
                    </div>
                    <div>
                      <label htmlFor="req-rr" className="form-label" style={{ fontSize: '0.82rem' }}>Adjacent Railroad</label>
                      <input id="req-rr" type="text" placeholder="If known (e.g. CSX, NS, UP)" className="form-control" value={reqRailroad} onChange={(e) => setReqRailroad(e.target.value)} />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="req-stage" className="form-label" style={{ fontSize: '0.82rem' }}>Project Stage</label>
                    <select id="req-stage" className="form-control" value={reqStage} onChange={(e) => setReqStage(e.target.value)}>
                      <option>Evaluating feasibility</option>
                      <option>Property under review</option>
                      <option>Property controlled</option>
                      <option>Design underway</option>
                      <option>Existing facility — expansion or repair</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="req-notes" className="form-label" style={{ fontSize: '0.82rem' }}>
                      Layout Specifications &amp; Notes
                    </label>
                    <textarea
                      id="req-notes"
                      rows={4}
                      className="form-control"
                      placeholder="Describe commodity, annual volume, or sync your layout/estimate from Steps 2 & 3..."
                      value={reqNotes}
                      onChange={(e) => setReqNotes(e.target.value)}
                    />
                  </div>

                  <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                    <Send size={15} />
                    {submitting ? 'Submitting Project Request...' : 'Submit Site & Track Request'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FAQ ACCORDION
          ========================================================================= */}
      <section className="section section-subtle" style={{ borderTop: '1px solid #E2E8F0' }}>
        <div className="container">
          <div style={{ maxWidth: '780px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '2.25rem' }}>
              <span className="eyebrow" style={{ justifyContent: 'center' }}>
                {ssCms?.faqsEyebrow || 'Knowledge Base'}
              </span>
              <h2 style={{ color: '#0A0A09', marginBottom: '0.75rem' }}>
                {ssCms?.faqsTitle || 'Frequently Asked Siding & Site Questions'}
              </h2>
              <p style={{ color: '#64748B', fontSize: '1rem', lineHeight: 1.65 }}>
                {ssCms?.faqsDesc ||
                  'Answers to common questions regarding industrial siding agreements, railroad approvals, and facility planning.'}
              </p>
            </div>

            <div className="faq-list">
              {engineeringFaqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <div key={index} className={`faq-card ${isOpen ? 'active' : ''}`}>
                    <button
                      type="button"
                      className="faq-question-btn"
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      aria-expanded={isOpen}
                    >
                      <span className="faq-question-text">{faq.q}</span>
                      <ChevronDown size={20} className={`faq-arrow-icon ${isOpen ? 'open' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="faq-answer-panel">
                        <p className="faq-answer-text">{faq.a}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          BRIGHT CLOSING CTA
          ========================================================================= */}
      <section
        style={{
          backgroundColor: '#FAF9F7',
          color: '#0A0A09',
          padding: '4rem 0',
          borderTop: '2px solid #AA2E1F',
        }}
      >
        <div className="container" style={{ textAlign: 'center' }}>
          <div style={{ maxWidth: '680px', margin: '0 auto' }}>
            <h2
              style={{
                fontSize: 'clamp(1.85rem, 3.6vw, 2.55rem)',
                color: '#0A0A09',
                marginBottom: '0.9rem',
                lineHeight: 1.2,
                fontWeight: 800,
              }}
            >
              You bring the freight. We’ll find the way.
            </h2>
            <p style={{ color: '#475569', fontSize: '1.03rem', lineHeight: 1.7, marginBottom: '1.85rem' }}>
              Our team evaluates prospective siding locations, coordinates directly with Class I rail carriers, and structures flexible equipment leases tailored to your facility footprint.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.9rem' }}>
              <Link to="/quote" className="btn btn-primary btn-lg">
                <FileText size={18} />
                Submit Siding Quote RFP
              </Link>
              <Link to="/contact?tab=booking" className="btn btn-outline btn-lg">
                <PhoneCall size={18} />
                Book Siding Consultation
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Structured Data (FAQPage JSON-LD) for Siding & Site Selection Search Indexing */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: engineeringFaqs.map((faq) => ({
              '@type': 'Question',
              name: faq.q,
              acceptedAnswer: {
                '@type': 'Answer',
                text: faq.a,
              },
            })),
          }),
        }}
      />
    </div>
  );
};
