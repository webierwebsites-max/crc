import React, { useState } from 'react';
import { Plus, Trash2, MapPin, Calculator, Compass, HelpCircle, ChevronDown } from 'lucide-react';
import { ImageDropzone } from '../ImageDropzone';
import {
  DEFAULT_SITE_SELECTION_CMS,
  COMMODITIES,
} from '../../features/site-selection/siteSelectionData';
import type {
  CmsContentData,
  CmsSiteSelectionData,
  CmsSiteSelectionParcel,
  CmsSiteSelectionCorridor,
} from '../../services/adminApi';

interface SiteSelectionCmsEditorProps {
  cmsData: CmsContentData;
  setCmsData: React.Dispatch<React.SetStateAction<CmsContentData | null>>;
}

export const SiteSelectionCmsEditor: React.FC<SiteSelectionCmsEditorProps> = ({ cmsData, setCmsData }) => {
  const ss: CmsSiteSelectionData = {
    ...DEFAULT_SITE_SELECTION_CMS,
    ...(cmsData.siteSelection || {}),
    hero: { ...DEFAULT_SITE_SELECTION_CMS.hero, ...(cmsData.siteSelection?.hero || {}) },
    stepsCopy: { ...DEFAULT_SITE_SELECTION_CMS.stepsCopy, ...(cmsData.siteSelection?.stepsCopy || {}) },
    trackCostConstants: {
      ...DEFAULT_SITE_SELECTION_CMS.trackCostConstants,
      ...(cmsData.siteSelection?.trackCostConstants || {}),
    },
    quickCorridors:
      cmsData.siteSelection?.quickCorridors && cmsData.siteSelection.quickCorridors.length > 0
        ? cmsData.siteSelection.quickCorridors
        : DEFAULT_SITE_SELECTION_CMS.quickCorridors,
    sampleProperties:
      cmsData.siteSelection?.sampleProperties && cmsData.siteSelection.sampleProperties.length > 0
        ? cmsData.siteSelection.sampleProperties
        : DEFAULT_SITE_SELECTION_CMS.sampleProperties,
    projectRequest: { ...DEFAULT_SITE_SELECTION_CMS.projectRequest, ...(cmsData.siteSelection?.projectRequest || {}) },
    faqs:
      cmsData.siteSelection?.faqs && cmsData.siteSelection.faqs.length > 0
        ? cmsData.siteSelection.faqs
        : DEFAULT_SITE_SELECTION_CMS.faqs,
  };

  const [expandedParcelIdx, setExpandedParcelIdx] = useState<number | null>(0);

  const patchSiteSelection = (patch: Partial<CmsSiteSelectionData>) => {
    setCmsData((prev) =>
      prev
        ? {
            ...prev,
            siteSelection: {
              ...ss,
              ...patch,
            },
          }
        : prev
    );
  };

  const updateCostConstant = (field: keyof NonNullable<CmsSiteSelectionData['trackCostConstants']>, val: number) => {
    patchSiteSelection({
      trackCostConstants: {
        ...ss.trackCostConstants!,
        [field]: val,
      },
    });
  };

  const updateCorridor = (idx: number, field: keyof CmsSiteSelectionCorridor, val: string | number) => {
    const next = (ss.quickCorridors || []).map((c, i) => (i === idx ? { ...c, [field]: val } : c));
    patchSiteSelection({ quickCorridors: next });
  };

  const handleAddCorridor = () => {
    const next: CmsSiteSelectionCorridor[] = [
      ...(ss.quickCorridors || []),
      {
        label: 'New Rail Corridor',
        address: 'Industrial District, City, ST',
        lat: 35.0,
        lng: -80.0,
        railroads: 'CSX / Norfolk Southern',
        note: 'Candidate industrial freight district',
      },
    ];
    patchSiteSelection({ quickCorridors: next });
  };

  const handleDeleteCorridor = (idx: number) => {
    const next = (ss.quickCorridors || []).filter((_, i) => i !== idx);
    patchSiteSelection({ quickCorridors: next });
  };

  const updateParcel = (idx: number, field: keyof CmsSiteSelectionParcel, val: any) => {
    const next = (ss.sampleProperties || []).map((p, i) => (i === idx ? { ...p, [field]: val } : p));
    patchSiteSelection({ sampleProperties: next });
  };

  const handleAddParcel = () => {
    const num = (ss.sampleProperties?.length || 0) + 55;
    const newParcel: CmsSiteSelectionParcel = {
      ref: `CRC-0${num}`,
      st: 'NC',
      mx: 785,
      my: 356,
      name: 'New Industrial Rail Parcel',
      region: 'Piedmont Region',
      loc: 'County, NC',
      lat: 35.5,
      lng: -80.5,
      corridor: 'Regional Class II Mainline',
      distFt: 75,
      infraStatus: 'none',
      trackFt: 0,
      turnout: 'Not Present',
      acres: 25,
      buildingSf: 0,
      zoning: 'Heavy industrial',
      weightK: 286,
      plate: 'F',
      switchDays: 3,
      commodities: [COMMODITIES[0], COMMODITIES[1]],
      summaryText: 'Greenfield parcel adjoining active freight rail corridor.',
    };
    const next = [...(ss.sampleProperties || []), newParcel];
    patchSiteSelection({ sampleProperties: next });
    setExpandedParcelIdx(next.length - 1);
  };

  const handleDeleteParcel = (idx: number) => {
    const next = (ss.sampleProperties || []).filter((_, i) => i !== idx);
    patchSiteSelection({ sampleProperties: next });
    setExpandedParcelIdx(null);
  };

  const updateFaq = (idx: number, field: 'q' | 'a', val: string) => {
    const next = (ss.faqs || []).map((f, i) => (i === idx ? { ...f, [field]: val } : f));
    patchSiteSelection({ faqs: next });
  };

  const handleAddSsFaq = () => {
    const next = [
      ...(ss.faqs || []),
      { id: `ss-faq-${Date.now()}`, q: 'New site selection or siding question?', a: 'Detailed technical answer...' },
    ];
    patchSiteSelection({ faqs: next });
  };

  const handleDeleteSsFaq = (idx: number) => {
    const next = (ss.faqs || []).filter((_, i) => i !== idx);
    patchSiteSelection({ faqs: next });
  };

  return (
    <div className="cms-subtab-pane">
      {/* Studio Overview Card */}
      <div className="cms-card">
        <div className="cms-card-header">
          <div className="cms-card-tag">Site Selection &amp; Track Planner Studio</div>
          <h3>Site Selection Tool Content, Track Pricing &amp; Sample Parcels</h3>
          <p>
            Manage everything displayed on <strong>/site-selection</strong>: hero messaging, track construction budget unit costs, quick satellite corridors, sample rail parcels, project request photo, and siding FAQs. Click <strong>Save All Changes</strong> at the top when finished.
          </p>
        </div>
      </div>

      {/* 1. Hero & Section Headings */}
      <div className="cms-card">
        <div className="cms-card-header">
          <div className="cms-card-tag">Section 01 &bull; Hero &amp; Step Headings</div>
          <h3>Page Hero &amp; Workflow Step Labels</h3>
        </div>

        <div className="cms-field" style={{ marginBottom: '0.9rem' }}>
          <label>Hero Headline</label>
          <input
            type="text"
            value={ss.hero?.headline || ''}
            onChange={(e) => patchSiteSelection({ hero: { ...ss.hero, headline: e.target.value } })}
          />
        </div>

        <div className="cms-field" style={{ marginBottom: '0.9rem' }}>
          <label>Hero Subheadline</label>
          <textarea
            rows={2}
            value={ss.hero?.subheadline || ''}
            onChange={(e) => patchSiteSelection({ hero: { ...ss.hero, subheadline: e.target.value } })}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', marginBottom: '1.1rem' }}>
          {(ss.hero?.highlights || []).map((hl, idx) => (
            <div key={idx} className="cms-field">
              <label>Hero Highlight #{idx + 1}</label>
              <input
                type="text"
                value={hl}
                onChange={(e) => {
                  const next = [...(ss.hero?.highlights || [])];
                  next[idx] = e.target.value;
                  patchSiteSelection({ hero: { ...ss.hero, highlights: next } });
                }}
              />
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem', borderTop: '1px solid #F1F5F9', paddingTop: '1rem' }}>
          <div className="cms-field">
            <label>Step 1 Title (Aerial Review)</label>
            <input
              type="text"
              value={ss.stepsCopy?.step1Title || ''}
              onChange={(e) => patchSiteSelection({ stepsCopy: { ...ss.stepsCopy, step1Title: e.target.value } })}
            />
          </div>
          <div className="cms-field">
            <label>Step 2 Title (Track Planner)</label>
            <input
              type="text"
              value={ss.stepsCopy?.step2Title || ''}
              onChange={(e) => patchSiteSelection({ stepsCopy: { ...ss.stepsCopy, step2Title: e.target.value } })}
            />
          </div>
          <div className="cms-field">
            <label>Step 3 Title (Track Budget Calculator)</label>
            <input
              type="text"
              value={ss.stepsCopy?.step3Title || ''}
              onChange={(e) => patchSiteSelection({ stepsCopy: { ...ss.stepsCopy, step3Title: e.target.value } })}
            />
          </div>
          <div className="cms-field">
            <label>Step 4 Title (Sample Parcels)</label>
            <input
              type="text"
              value={ss.stepsCopy?.step4Title || ''}
              onChange={(e) => patchSiteSelection({ stepsCopy: { ...ss.stepsCopy, step4Title: e.target.value } })}
            />
          </div>
        </div>
      </div>

      {/* 2. Track Construction Budget Constants */}
      <div className="cms-card">
        <div className="cms-card-header">
          <div className="cms-card-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Calculator size={13} /> Step 3 &bull; Track Construction Pricing Engine
          </div>
          <h3>Track Infrastructure Unit Rates ($)</h3>
          <p>These values directly power the Step 3 Track Construction Budget Calculator. (Paired railcar leasing rates come from the Cost Estimator Pricing tab.)</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem' }}>
          <div className="cms-field">
            <label>New Track Low ($ / ft)</label>
            <input type="number" value={ss.trackCostConstants?.newLo ?? 190} onChange={(e) => updateCostConstant('newLo', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>New Track High ($ / ft)</label>
            <input type="number" value={ss.trackCostConstants?.newHi ?? 340} onChange={(e) => updateCostConstant('newHi', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Track Rehab Low ($ / ft)</label>
            <input type="number" value={ss.trackCostConstants?.rehLo ?? 55} onChange={(e) => updateCostConstant('rehLo', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Track Rehab High ($ / ft)</label>
            <input type="number" value={ss.trackCostConstants?.rehHi ?? 130} onChange={(e) => updateCostConstant('rehHi', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Turnout Switch Low ($)</label>
            <input type="number" value={ss.trackCostConstants?.turnLo ?? 115000} onChange={(e) => updateCostConstant('turnLo', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Turnout Switch High ($)</label>
            <input type="number" value={ss.trackCostConstants?.turnHi ?? 235000} onChange={(e) => updateCostConstant('turnHi', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Grade Crossing Low ($)</label>
            <input type="number" value={ss.trackCostConstants?.xLo ?? 45000} onChange={(e) => updateCostConstant('xLo', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Grade Crossing High ($)</label>
            <input type="number" value={ss.trackCostConstants?.xHi ?? 140000} onChange={(e) => updateCostConstant('xHi', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Derail Low ($)</label>
            <input type="number" value={ss.trackCostConstants?.derailLo ?? 9000} onChange={(e) => updateCostConstant('derailLo', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Derail High ($)</label>
            <input type="number" value={ss.trackCostConstants?.derailHi ?? 22000} onChange={(e) => updateCostConstant('derailHi', Number(e.target.value))} />
          </div>
          <div className="cms-field">
            <label>Engineering Soft Cost (% decimal, 0.14 = 14%)</label>
            <input type="number" step="0.01" value={ss.trackCostConstants?.soft ?? 0.14} onChange={(e) => updateCostConstant('soft', Number(e.target.value))} />
          </div>
        </div>
      </div>

      {/* 3. Quick Satellite Corridors */}
      <div className="cms-card">
        <div className="cms-card-header flex-between">
          <div>
            <div className="cms-card-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Compass size={13} /> Step 1 &bull; Quick Corridors
            </div>
            <h3>Satellite Explorer Corridor Presets ({ss.quickCorridors?.length || 0})</h3>
            <p>Quick-jump industrial corridor buttons displayed under the satellite search bar.</p>
          </div>
          <button type="button" onClick={handleAddCorridor} className="btn-add-faq">
            <Plus size={14} />
            <span>Add Corridor</span>
          </button>
        </div>

        <div className="card-editor-grid">
          {(ss.quickCorridors || []).map((cor, idx) => (
            <div key={idx} className="card-editor-item">
              <div className="card-editor-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong className="card-editor-title">{cor.label || `Corridor ${idx + 1}`}</strong>
                <button type="button" onClick={() => handleDeleteCorridor(idx)} className="btn-delete-faq" title="Remove corridor">
                  <Trash2 size={14} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.65rem' }}>
                <div className="cms-field">
                  <label>Button Label</label>
                  <input type="text" value={cor.label} onChange={(e) => updateCorridor(idx, 'label', e.target.value)} />
                </div>
                <div className="cms-field">
                  <label>Latitude</label>
                  <input type="number" step="0.0001" value={cor.lat} onChange={(e) => updateCorridor(idx, 'lat', Number(e.target.value))} />
                </div>
                <div className="cms-field">
                  <label>Longitude</label>
                  <input type="number" step="0.0001" value={cor.lng} onChange={(e) => updateCorridor(idx, 'lng', Number(e.target.value))} />
                </div>
              </div>
              <div className="cms-field" style={{ marginTop: '0.6rem' }}>
                <label>Address / Search Query</label>
                <input type="text" value={cor.address} onChange={(e) => updateCorridor(idx, 'address', e.target.value)} />
              </div>
              <div className="cms-field" style={{ marginTop: '0.6rem' }}>
                <label>Railroads</label>
                <input type="text" value={cor.railroads} onChange={(e) => updateCorridor(idx, 'railroads', e.target.value)} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Sample Parcels Directory */}
      <div className="cms-card">
        <div className="cms-card-header flex-between">
          <div>
            <div className="cms-card-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <MapPin size={13} /> Step 4 &bull; Property Directory
            </div>
            <h3>Sample Industrial Parcels ({ss.sampleProperties?.length || 0})</h3>
            <p>Edit parcel specs, track status, acreage, coordinates, or add new sample parcels.</p>
          </div>
          <button type="button" onClick={handleAddParcel} className="btn-add-faq">
            <Plus size={14} />
            <span>Add Sample Parcel</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {(ss.sampleProperties || []).map((parcel, idx) => {
            const isOpen = expandedParcelIdx === idx;
            return (
              <div key={`${parcel.ref}-${idx}`} className="card-editor-item" style={{ padding: '0.85rem 1rem' }}>
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: '0.75rem' }}
                  onClick={() => setExpandedParcelIdx(isOpen ? null : idx)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <span className="card-editor-badge">{parcel.ref}</span>
                    <strong className="card-editor-title">{parcel.name}</strong>
                    <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
                      {parcel.loc} &bull; {parcel.trackFt} ft &bull; {parcel.acres} ac
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteParcel(idx);
                      }}
                      className="btn-delete-faq"
                      title="Delete parcel"
                    >
                      <Trash2 size={14} />
                    </button>
                    <ChevronDown size={16} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} />
                  </div>
                </div>

                {isOpen && (
                  <div style={{ marginTop: '0.9rem', paddingTop: '0.9rem', borderTop: '1px solid #E2E8F0' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
                      <div className="cms-field">
                        <label>Ref Code</label>
                        <input type="text" value={parcel.ref} onChange={(e) => updateParcel(idx, 'ref', e.target.value)} />
                      </div>
                      <div className="cms-field">
                        <label>Parcel Name</label>
                        <input type="text" value={parcel.name} onChange={(e) => updateParcel(idx, 'name', e.target.value)} />
                      </div>
                      <div className="cms-field">
                        <label>State Code (e.g. NC)</label>
                        <input type="text" maxLength={2} value={parcel.st} onChange={(e) => updateParcel(idx, 'st', e.target.value.toUpperCase())} />
                      </div>
                      <div className="cms-field">
                        <label>County / City</label>
                        <input type="text" value={parcel.loc} onChange={(e) => updateParcel(idx, 'loc', e.target.value)} />
                      </div>
                      <div className="cms-field">
                        <label>Region</label>
                        <input type="text" value={parcel.region} onChange={(e) => updateParcel(idx, 'region', e.target.value)} />
                      </div>
                      <div className="cms-field">
                        <label>Serving Corridor</label>
                        <input type="text" value={parcel.corridor} onChange={(e) => updateParcel(idx, 'corridor', e.target.value)} />
                      </div>
                      <div className="cms-field">
                        <label>Distance to Track (ft)</label>
                        <input type="number" value={parcel.distFt} onChange={(e) => updateParcel(idx, 'distFt', Number(e.target.value))} />
                      </div>
                      <div className="cms-field">
                        <label>Existing Track (ft)</label>
                        <input type="number" value={parcel.trackFt} onChange={(e) => updateParcel(idx, 'trackFt', Number(e.target.value))} />
                      </div>
                      <div className="cms-field">
                        <label>Track Status</label>
                        <select value={parcel.infraStatus} onChange={(e) => updateParcel(idx, 'infraStatus', e.target.value)}>
                          <option value="existing">Existing Active Track</option>
                          <option value="dormant">Dormant / Rehab Needed</option>
                          <option value="none">No Track (Greenfield)</option>
                        </select>
                      </div>
                      <div className="cms-field">
                        <label>Turnout Notes</label>
                        <input type="text" value={parcel.turnout} onChange={(e) => updateParcel(idx, 'turnout', e.target.value)} />
                      </div>
                      <div className="cms-field">
                        <label>Acreage</label>
                        <input type="number" value={parcel.acres} onChange={(e) => updateParcel(idx, 'acres', Number(e.target.value))} />
                      </div>
                      <div className="cms-field">
                        <label>Building Sq Ft (0 = land only)</label>
                        <input type="number" value={parcel.buildingSf} onChange={(e) => updateParcel(idx, 'buildingSf', Number(e.target.value))} />
                      </div>
                      <div className="cms-field">
                        <label>Zoning</label>
                        <input type="text" value={parcel.zoning} onChange={(e) => updateParcel(idx, 'zoning', e.target.value)} />
                      </div>
                      <div className="cms-field">
                        <label>Weight Limit (k lbs)</label>
                        <select value={parcel.weightK} onChange={(e) => updateParcel(idx, 'weightK', Number(e.target.value))}>
                          <option value={268}>268k lb</option>
                          <option value={286}>286k lb</option>
                        </select>
                      </div>
                      <div className="cms-field">
                        <label>AAR Clearance Plate</label>
                        <select value={parcel.plate} onChange={(e) => updateParcel(idx, 'plate', e.target.value)}>
                          <option value="B">Plate B</option>
                          <option value="C">Plate C</option>
                          <option value="F">Plate F</option>
                        </select>
                      </div>
                      <div className="cms-field">
                        <label>Latitude</label>
                        <input type="number" step="0.0001" value={parcel.lat} onChange={(e) => updateParcel(idx, 'lat', Number(e.target.value))} />
                      </div>
                      <div className="cms-field">
                        <label>Longitude</label>
                        <input type="number" step="0.0001" value={parcel.lng} onChange={(e) => updateParcel(idx, 'lng', Number(e.target.value))} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Project Request & Photo */}
      <div className="cms-card">
        <div className="cms-card-header">
          <div className="cms-card-tag">Section 05 &bull; Project Request &amp; Photo</div>
          <h3>Feasibility Request Copy &amp; Track Photo</h3>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
          <div>
            <div className="cms-field" style={{ marginBottom: '0.75rem' }}>
              <label>Request Heading</label>
              <input
                type="text"
                value={ss.projectRequest?.title || ''}
                onChange={(e) => patchSiteSelection({ projectRequest: { ...ss.projectRequest, title: e.target.value } })}
              />
            </div>
            <div className="cms-field" style={{ marginBottom: '0.75rem' }}>
              <label>Request Description</label>
              <textarea
                rows={3}
                value={ss.projectRequest?.desc || ''}
                onChange={(e) => patchSiteSelection({ projectRequest: { ...ss.projectRequest, desc: e.target.value } })}
              />
            </div>
            <div className="cms-field">
              <label>Photo Caption</label>
              <input
                type="text"
                value={ss.projectRequest?.imageCaption || ''}
                onChange={(e) => patchSiteSelection({ projectRequest: { ...ss.projectRequest, imageCaption: e.target.value } })}
              />
            </div>
          </div>

          <div>
            <ImageDropzone
              value={ss.projectRequest?.imageUrl}
              onChange={(url) => patchSiteSelection({ projectRequest: { ...ss.projectRequest, imageUrl: url } })}
              helperText="Upload or swap the track construction photo shown beside the Project Request form."
            />
          </div>
        </div>
      </div>

      {/* 6. Site Selection Siding FAQs */}
      <div className="cms-card">
        <div className="cms-card-header flex-between">
          <div>
            <div className="cms-card-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <HelpCircle size={13} /> Site &amp; Siding Knowledge Base
            </div>
            <h3>Site Selection &amp; Siding FAQs ({ss.faqs?.length || 0})</h3>
          </div>
          <button type="button" onClick={handleAddSsFaq} className="btn-add-faq">
            <Plus size={14} />
            <span>Add Siding FAQ</span>
          </button>
        </div>

        <div className="faq-admin-list">
          {(ss.faqs || []).map((faq, idx) => (
            <div key={faq.id || idx} className="faq-admin-item">
              <div className="faq-item-top">
                <input
                  type="text"
                  value={faq.q}
                  onChange={(e) => updateFaq(idx, 'q', e.target.value)}
                  className="faq-q-editable"
                />
                <button type="button" onClick={() => handleDeleteSsFaq(idx)} className="btn-delete-faq" title="Delete question">
                  <Trash2 size={14} />
                </button>
              </div>
              <textarea
                rows={3}
                value={faq.a}
                onChange={(e) => updateFaq(idx, 'a', e.target.value)}
                className="faq-a-editable"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
