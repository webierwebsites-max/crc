import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ShieldCheck,
  FileText,
  PhoneCall,
} from 'lucide-react';
import { SatelliteSitePlanner } from '../features/track-layout/SatelliteSitePlanner';

export const TrackLayout: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const engineeringFaqs = [
    {
      q: 'What is the difference between physical track proximity and verified rail service?',
      a: 'A property can be located immediately adjacent to railroad tracks without having active rail service. Connection feasibility requires verifying track classification (mainline vs. industrial lead), Class I turnout engineering approval, switch installation cost, track maintenance agreements, operating rights-of-way, and local railroad switching frequency. Coast Road Capital conducts full commercial siding reviews to confirm active service eligibility.',
    },
    {
      q: 'What turnout size (#8, #10, or #11) is standard for an industrial facility spur?',
      a: 'A standard #10 turnout is the industry benchmark for industrial spurs and private sidings, accommodating 60-ft high-cube boxcars, 65-ft covered hoppers, and standard switching locomotives at up to 15 mph. If handling long-wheelbase 89-ft specialty flatcars or 6-axle road units, a #11 or #12 turnout with broader curve radii is recommended.',
    },
    {
      q: 'What is a fouling point and why is a safety buffer required?',
      a: 'The fouling point is where two converging tracks approach within 13 to 14 feet between track centerlines. Railcars must never be parked within the 110-ft safety fouling lead buffer so that passing trains on the adjacent track maintain full operating clearance under FRA Part 213 safety rules.',
    },
    {
      q: 'Can Coast Road Capital assist with Class I railroad switch approvals and sidetrack agreements?',
      a: 'Yes. Coast Road Capital coordinates directly with shippers, civil engineers, and Class I railroad industrial development teams (BNSF, UP, CSX, Norfolk Southern, Canadian National, and CPKC) as well as regional shortline carriers to evaluate operating agreements, sidetrack contracts, and rolling stock delivery timing.',
    },
  ];

  return (
    <div className="track-layout-page">
      {/* =========================================================================
          HERO BANNER (Executive Style with Red Accent Border)
          ========================================================================= */}
      <section
        className="track-hero-section"
        style={{
          backgroundColor: '#0A0A09',
          color: '#EDE6D4',
          padding: '4.75rem 0 3.75rem',
          borderBottom: '3px solid #AA2E1F',
        }}
      >
        <div className="container">
          <div style={{ maxWidth: '880px' }}>
            <h1
              style={{
                fontSize: 'clamp(2.1rem, 4.8vw, 3.85rem)',
                fontWeight: 800,
                color: '#FFFFFF',
                lineHeight: 1.15,
                letterSpacing: '-0.03em',
                marginBottom: '1.25rem',
              }}
            >
              Interactive Site Selection &amp; Google Earth Rail Explorer
            </h1>
            <p style={{ fontSize: '1.18rem', color: '#CBD5E1', lineHeight: 1.7, marginBottom: '2rem' }}>
              Evaluate prospective industrial properties, explore high-resolution satellite imagery in Google Earth,
              verify nearby Class I railroad infrastructure, and model siding capacity using live logistics tools.
            </p>

            {/* Highlights */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1.75rem',
                alignItems: 'center',
                paddingTop: '1.5rem',
                borderTop: '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#AA2E1F', flexShrink: 0 }} />
                <span style={{ fontSize: '0.88rem', color: '#E2E8F0', fontWeight: 500 }}>High-Res Satellite Imagery</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#AA2E1F', flexShrink: 0 }} />
                <span style={{ fontSize: '0.88rem', color: '#E2E8F0', fontWeight: 500 }}>Google Earth 3D Exploration</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#AA2E1F', flexShrink: 0 }} />
                <span style={{ fontSize: '0.88rem', color: '#E2E8F0', fontWeight: 500 }}>Class I Carrier Identification</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#AA2E1F', flexShrink: 0 }} />
                <span style={{ fontSize: '0.88rem', color: '#E2E8F0', fontWeight: 500 }}>AREMA Clearance &amp; Spotting</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          MAIN INTERACTIVE WORKSPACE (Satellite Planner - Bright Clean Theme)
          ========================================================================= */}
      <section className="section section-white" style={{ paddingTop: '2.5rem', paddingBottom: '4.5rem' }}>
        <div className="container">
          <SatelliteSitePlanner />
        </div>
      </section>

      {/* ===============================       ==========================================
          ENGINEERING & REGULATORY CRITERIA BREAKDOWN
          ========================================================================= */}
      <section className="section section-subtle" style={{ borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0' }}>
        <div className="container">
          <div style={{ maxWidth: '820px', margin: '0 auto', textAlign: 'center', marginBottom: '3rem' }}>
            <span className="eyebrow" style={{ justifyContent: 'center' }}>Engineering Standards</span>
            <h2 style={{ color: '#0A0A09', marginBottom: '0.75rem' }}>
              Commercial Siding Feasibility &amp; Sidetrack Guidelines
            </h2>
            <p style={{ color: '#475569', fontSize: '1.02rem', lineHeight: 1.7 }}>
              Key technical parameters reviewed by Coast Road Capital and Class I railroad engineering teams during industrial siding evaluations.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '1.5rem',
              maxWidth: '1040px',
              margin: '0 auto',
            }}
          >
            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '1.5rem',
                boxShadow: '0 2px 6px -1px rgba(15, 23, 42, 0.05)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <ShieldCheck size={20} style={{ color: '#AA2E1F' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0A0A09', margin: 0 }}>
                  Turnout &amp; Switch Angle
                </h3>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: 1.65 }}>
                Industrial turnouts connecting to active leads require an approved angle (#10 standard). Switch points must meet railroad maintenance standards with electric switch point locks where required.
              </p>
            </div>

            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '1.5rem',
                boxShadow: '0 2px 6px -1px rgba(15, 23, 42, 0.05)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <ShieldCheck size={20} style={{ color: '#AA2E1F' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0A0A09', margin: 0 }}>
                  Clearance &amp; Track Centers
                </h3>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: 1.65 }}>
                Track centers must maintain a minimum 13 to 14 feet spacing. Building structures, high platforms, and overhead conveyors must respect AAR Plate F envelopes with minimum 17-ft lateral and 23-ft overhead clearances.
              </p>
            </div>

            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '1.5rem',
                boxShadow: '0 2px 6px -1px rgba(15, 23, 42, 0.05)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <ShieldCheck size={20} style={{ color: '#AA2E1F' }} />
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0A0A09', margin: 0 }}>
                  Grade &amp; Roll Safety
                </h3>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: 1.65 }}>
                Spotting tracks require grades under 0.20% (preferably 0.10% or dished inward) to prevent rolling equipment hazards. Derails must be installed before the switch fouling point to protect mainline operations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FAQ ACCORDION
          ========================================================================= */}
      <section className="section section-white" style={{ borderBottom: '1px solid #E2E8F0' }}>
        <div className="container">
          <div style={{ maxWidth: '780px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
              <span className="eyebrow" style={{ justifyContent: 'center' }}>Knowledge Base</span>
              <h2 style={{ color: '#0A0A09', marginBottom: '0.75rem' }}>
                Frequently Asked Siding &amp; Site Questions
              </h2>
              <p style={{ color: '#64748B', fontSize: '1.02rem', lineHeight: 1.65 }}>
                Answers to common questions regarding industrial siding agreements, railroad approvals, and facility planning.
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
                      onClick={() => toggleFaq(index)}
                      aria-expanded={isOpen}
                    >
                      <span className="faq-question-text">{faq.q}</span>
                      <ChevronDown
                        size={20}
                        className={`faq-arrow-icon ${isOpen ? 'open' : ''}`}
                      />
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
          CLOSING CTA
          ========================================================================= */}
      <section
        style={{
          backgroundColor: '#0A0A09',
          color: '#FFFFFF',
          padding: '4.5rem 0',
          borderTop: '3px solid #AA2E1F',
        }}
      >
        <div className="container" style={{ textAlign: 'center' }}>
          <div style={{ maxWidth: '680px', margin: '0 auto' }}>
            <h2
              style={{
                fontSize: 'clamp(2rem, 3.8vw, 2.75rem)',
                color: '#FFFFFF',
                marginBottom: '1rem',
                lineHeight: 1.2,
                fontWeight: 800,
              }}
            >
              You bring the freight. We’ll find the way.
            </h2>
            <p
              style={{
                color: '#94A3B8',
                fontSize: '1.08rem',
                lineHeight: 1.7,
                marginBottom: '2rem',
              }}
            >
              Our team evaluates prospective siding locations, coordinates directly with Class I rail carriers,
              and structures flexible equipment leases tailored to your facility footprint.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1rem' }}>
              <Link to="/quote" className="btn btn-primary btn-lg">
                <FileText size={18} />
                Submit Siding Quote RFP
              </Link>
              <Link to="/contact?tab=booking" className="btn btn-outline-white btn-lg">
                <PhoneCall size={18} />
                Book Siding Consultation
              </Link>
            </div>
          </div>
        </div>
      </section>

      <style>{`
        @media (max-width: 640px) {
          .track-hero-section {
            padding: 3.25rem 0 2.25rem !important;
          }
        }
      `}</style>
    </div>
  );
};
