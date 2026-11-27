import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Calculator,
  Calendar,
  Edit3,
  Image as ImageIcon,
  Search,
  CheckCircle2,
  AlertCircle,
  Trash2,
  LogOut,
  ExternalLink,
  Save,
  Download,
  Plus,
  RefreshCw,
  Building2,
  X,
  Menu,
  Phone,
  Mail,
  HelpCircle,
  Copy,
  Check,
  Layers,
  Train,
  Home as HomeIcon,
  Info,
  Award,
  Eye,
  EyeOff,
  ArrowLeft,
} from 'lucide-react';
import {
  adminLoginApi,
  getStoredAdminToken,
  getStoredAdminUser,
  clearAdminSession,
  fetchDashboardStats,
  fetchAdminInquiries,
  updateInquiryStatusApi,
  deleteInquiryApi,
  fetchAdminEstimates,
  fetchAdminBookings,
  updateBookingStatusApi,
  fetchCmsContentApi,
  updateCmsContentApi,
  addMediaAssetApi,
  deleteMediaAssetApi,
  type DashboardStats,
  type InquiryItem,
  type EstimateItem,
  type BookingItem,
  type CmsContentData,
  type AdminUser,
} from '../services/adminApi';
import { useCms } from '../context/CmsContext';
import { ImageDropzone } from '../components/ImageDropzone';
import { SiteSelectionCmsEditor } from '../components/admin/SiteSelectionCmsEditor';
import './Admin.css';

export const Admin: React.FC = () => {
  const { refreshCms } = useCms();

  // Authentication state
  const [token, setToken] = useState<string | null>(getStoredAdminToken());
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(getStoredAdminUser());
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Active navigation tab (Landing on Performance Overview by default)
  type AdminTab = 'inquiries' | 'bookings' | 'estimates' | 'cms' | 'media' | 'overview';
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  // CMS Sub-tab
  type CmsSubTab = 'home' | 'equipment' | 'estimator' | 'siteSelection' | 'partnerships' | 'about' | 'values' | 'contact' | 'faqs';
  const [cmsSubTab, setCmsSubTab] = useState<CmsSubTab>('home');

  // Mobile drawer toggle
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Data states
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [estimates, setEstimates] = useState<EstimateItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [cmsData, setCmsData] = useState<CmsContentData | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  // Inquiry view & filters
  const [inquirySearch, setInquirySearch] = useState<string>('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<string>('all');
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryItem | null>(null);
  const [internalNoteDraft, setInternalNoteDraft] = useState<string>('');

  // CMS Editor form states
  const [cmsSaveSuccess, setCmsSaveSuccess] = useState<boolean>(false);
  const [cmsSaving, setCmsSaving] = useState<boolean>(false);

  // Media Library add form
  const [newMediaTitle, setNewMediaTitle] = useState<string>('');
  const [newMediaUrl, setNewMediaUrl] = useState<string>('');
  const [newMediaCat, setNewMediaCat] = useState<string>('equipment');
  const [mediaAddSuccess, setMediaAddSuccess] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // FAQ Add modal state
  const [newFaqQ, setNewFaqQ] = useState<string>('');
  const [newFaqA, setNewFaqA] = useState<string>('');
  const [showAddFaq, setShowAddFaq] = useState<boolean>(false);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);

    const res = await adminLoginApi(loginEmail, loginPassword);
    setIsLoggingIn(false);

    if (res.success && res.user) {
      setToken(getStoredAdminToken());
      setCurrentUser(res.user);
    } else {
      setLoginError(res.error || 'Authentication failed. Please verify credentials.');
    }
  };

  const handleLogout = () => {
    clearAdminSession();
    setToken(null);
    setCurrentUser(null);
    setLoginEmail('');
    setLoginPassword('');
  };

  // Load active tab data
  const loadTabData = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);

    try {
      if (activeTab === 'overview') {
        const data = await fetchDashboardStats();
        if (data) setStats(data);
      } else if (activeTab === 'inquiries') {
        const list = await fetchAdminInquiries(inquiryStatusFilter, inquirySearch);
        setInquiries(list);
      } else if (activeTab === 'estimates') {
        const list = await fetchAdminEstimates();
        setEstimates(list);
      } else if (activeTab === 'bookings') {
        const list = await fetchAdminBookings();
        setBookings(list);
      } else if (activeTab === 'cms' || activeTab === 'media') {
        const content = await fetchCmsContentApi();
        if (content) setCmsData(content);
      }
    } catch (e) {
      console.error('[Admin Tab Load Error]', e);
    } finally {
      setLoadingData(false);
    }
  }, [token, activeTab, inquiryStatusFilter, inquirySearch]);

  useEffect(() => {
    if (token) {
      loadTabData();
    }
  }, [token, loadTabData]);

  // Update inquiry status
  const handleStatusChange = async (id: string, newStatus: string) => {
    const ok = await updateInquiryStatusApi(id, newStatus, internalNoteDraft);
    if (ok) {
      setInquiries((prev) =>
        prev.map((item) => (item._id === id ? { ...item, status: newStatus as any, internalNote: internalNoteDraft } : item))
      );
      if (selectedInquiry && selectedInquiry._id === id) {
        setSelectedInquiry((prev) => (prev ? { ...prev, status: newStatus as any, internalNote: internalNoteDraft } : null));
      }
    }
  };

  // Delete inquiry
  const handleDeleteInquiry = async (id: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this quote inquiry?')) return;
    const ok = await deleteInquiryApi(id);
    if (ok) {
      setInquiries((prev) => prev.filter((i) => i._id !== id));
      if (selectedInquiry && selectedInquiry._id === id) {
        setSelectedInquiry(null);
      }
    }
  };

  // Update booking status
  const handleBookingStatus = async (id: string, newStatus: string) => {
    const ok = await updateBookingStatusApi(id, newStatus);
    if (ok) {
      setBookings((prev) =>
        prev.map((b) => (b._id === id ? { ...b, status: newStatus as any } : b))
      );
    }
  };

  // Save CMS Content
  const handleSaveCms = async () => {
    if (!cmsData) return;
    setCmsSaving(true);
    setCmsSaveSuccess(false);

    const ok = await updateCmsContentApi(cmsData);
    setCmsSaving(false);

    if (ok) {
      setCmsSaveSuccess(true);
      await refreshCms();
      setTimeout(() => setCmsSaveSuccess(false), 3500);
    } else {
      alert('Failed to save CMS content. Please check server logs.');
    }
  };

  // Add Media Asset
  const handleAddMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMediaTitle || !newMediaUrl) return;

    const ok = await addMediaAssetApi(newMediaTitle, newMediaUrl, newMediaCat);
    if (ok) {
      setMediaAddSuccess(true);
      setNewMediaTitle('');
      setNewMediaUrl('');
      setTimeout(() => setMediaAddSuccess(false), 3000);
      const updated = await fetchCmsContentApi();
      if (updated) setCmsData(updated);
    }
  };

  // Delete Media Asset
  const handleDeleteMedia = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this media asset? If it was uploaded, its file will be removed from disk.')) return;
    const ok = await deleteMediaAssetApi(id);
    if (ok) {
      setCmsData((prev) =>
        prev
          ? {
              ...prev,
              media: (prev.media || []).filter((m) => m.id !== id),
            }
          : null
      );
    }
  };

  // Add FAQ Item
  const handleAddFaq = () => {
    if (!newFaqQ || !newFaqA || !cmsData) return;
    const newItem = {
      id: `faq-${Date.now()}`,
      q: newFaqQ,
      a: newFaqA,
      category: 'general',
    };
    setCmsData({
      ...cmsData,
      faqs: [...(cmsData.faqs || []), newItem],
    });
    setNewFaqQ('');
    setNewFaqA('');
    setShowAddFaq(false);
  };

  const handleDeleteFaq = (id: string) => {
    if (!cmsData) return;
    setCmsData({
      ...cmsData,
      faqs: cmsData.faqs.filter((f) => f.id !== id),
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedUrl(text);
    setTimeout(() => setCopiedUrl(null), 2500);
  };

  // =========================================================================
  // VIEW: LOGIN SCREEN (if not authenticated) - Sleek Minimal Industrial
  // =========================================================================
  if (!token) {
    return (
      <div className="admin-login-wrapper">
        <div className="admin-login-container">
          <div className="admin-login-card">
            {/* Header / Brand */}
            <div className="admin-login-header">
              <img
                src="https://res.cloudinary.com/xnncprxi/image/upload/v1794922680/coastroadcapital/crc_branding_crc-logo-white.webp"
                alt="Coast Road Capital"
                className="admin-login-logo"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <h2>Admin Console</h2>
              <p>Sign in to manage freight fleet, rates &amp; inquiries</p>
            </div>

            {/* Error Message */}
            {loginError && (
              <div className="admin-login-error">
                <AlertCircle size={15} />
                <span>{loginError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleLogin} className="admin-login-form" autoComplete="off">
              <div className="admin-form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  required
                  autoFocus
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@coastroadcapital.com"
                  autoComplete="off"
                />
              </div>

              <div className="admin-form-group">
                <label>Password</label>
                <div className="password-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••••••"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="btn-toggle-password"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoggingIn} className="admin-btn-login">
                {isLoggingIn ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                    <RefreshCw size={15} className="spin-animate" /> Signing In...
                  </span>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            {/* Quick autofill helper */}
            <div className="admin-login-footer">
              <button
                type="button"
                className="btn-quick-fill"
                onClick={() => {
                  setLoginEmail('admin@coastroadcapital.com');
                  setLoginPassword('crc2026!admin');
                }}
              >
                Auto-fill default credentials
              </button>
            </div>
          </div>

          {/* Back to site link */}
          <div className="admin-login-back">
            <Link to="/">
              <ArrowLeft size={14} /> Back to website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW: MAIN ADMIN DASHBOARD (Modern Sidebar + Workspace)
  // =========================================================================
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const pendingBookingsCount = bookings.filter((b) => b.status === 'pending').length;

  return (
    <div className="admin-layout">
      {/* =====================================================================
          LEFT SIDEBAR NAVIGATION
          ===================================================================== */}
      <aside className={`admin-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-logo">
            <div className="admin-brand-badge">CRC</div>
            <div>
              <div className="sidebar-brand-name">Coast Road Capital</div>
              <div className="sidebar-brand-sub">Management Portal</div>
            </div>
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="admin-nav-list">
          {/* Group 1: Executive Overview */}
          <div className="nav-group-label">Executive Overview</div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('overview');
              setMobileMenuOpen(false);
            }}
            className={`admin-nav-item ${activeTab === 'overview' ? 'active' : ''}`}
          >
            <LayoutDashboard size={17} />
            <span className="nav-label">Performance Overview</span>
          </button>

          {/* Group 2: Commercial Inbound */}
          <div className="nav-group-label">Commercial Inbound</div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('inquiries');
              setMobileMenuOpen(false);
            }}
            className={`admin-nav-item ${activeTab === 'inquiries' ? 'active' : ''}`}
          >
            <FileText size={17} />
            <span className="nav-label">Quote Inquiries</span>
            {newInquiriesCount > 0 && (
              <span className="nav-badge-pill">{newInquiriesCount} new</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('bookings');
              setMobileMenuOpen(false);
            }}
            className={`admin-nav-item ${activeTab === 'bookings' ? 'active' : ''}`}
          >
            <Calendar size={17} />
            <span className="nav-label">Consultations</span>
            {pendingBookingsCount > 0 && (
              <span className="nav-badge-pill warning">{pendingBookingsCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('estimates');
              setMobileMenuOpen(false);
            }}
            className={`admin-nav-item ${activeTab === 'estimates' ? 'active' : ''}`}
          >
            <Calculator size={17} />
            <span className="nav-label">Estimator Logs</span>
          </button>

          {/* Group 3: Website Content (CMS) */}
          <div className="nav-group-label">Website Content (CMS)</div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('cms');
              setMobileMenuOpen(false);
            }}
            className={`admin-nav-item ${activeTab === 'cms' ? 'active' : ''}`}
          >
            <Edit3 size={17} />
            <span className="nav-label">Edit Website Copy</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('media');
              setMobileMenuOpen(false);
            }}
            className={`admin-nav-item ${activeTab === 'media' ? 'active' : ''}`}
          >
            <ImageIcon size={17} />
            <span className="nav-label">Media Library</span>
          </button>
        </nav>

        {/* Sidebar Footer User Info */}
        <div className="admin-sidebar-footer">
          <div className="admin-user-profile">
            <div className="user-avatar">
              {currentUser?.name ? currentUser.name[0] : 'S'}
            </div>
            <div className="user-info">
              <span className="user-name">{currentUser?.name || 'Samuel Lowe'}</span>
              <span className="user-role">{currentUser?.title || 'Founder & Principal'}</span>
            </div>
          </div>

          <div className="sidebar-action-row">
            <Link to="/" target="_blank" className="btn-sidebar-link">
              <ExternalLink size={13} />
              <span>Live Website</span>
            </Link>

            <button type="button" onClick={handleLogout} className="btn-sidebar-logout">
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* =====================================================================
          MAIN WORKSPACE
          ===================================================================== */}
      <div className="admin-workspace">
        {/* Top Navbar */}
        <header className="workspace-header">
          <div className="header-left">
            <button
              type="button"
              className="mobile-hamburger"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open Navigation Menu"
            >
              <Menu size={20} />
            </button>

            <div>
              <h1 className="header-title">
                {activeTab === 'inquiries' && 'Quote Inquiries & RFPs'}
                {activeTab === 'bookings' && 'Shipper Consultation Bookings'}
                {activeTab === 'estimates' && 'Cost Estimator Usage Logs'}
                {activeTab === 'cms' && 'Website Content Management (CMS)'}
                {activeTab === 'media' && 'Media & Image Asset Library'}
                {activeTab === 'overview' && 'Commercial Analytics & Overview'}
              </h1>
              <span className="header-sub">
                {activeTab === 'inquiries' && 'Manage quote requests submitted by prospective rail shippers.'}
                {activeTab === 'bookings' && 'Consultations booked for siding reviews and equipment planning.'}
                {activeTab === 'estimates' && 'Calculations run on the public freight cost estimator.'}
                {activeTab === 'cms' && 'Easily update contact information, announcements, FAQs, and equipment specs.'}
                {activeTab === 'media' && 'Browse, add, and copy asset URLs for railcars and facilities.'}
                {activeTab === 'overview' && 'Live operational metrics, demand distribution, and recent activity.'}
              </span>
            </div>
          </div>

          <div className="header-right">
            {activeTab === 'cms' && (
              <button
                type="button"
                onClick={handleSaveCms}
                disabled={cmsSaving}
                className="btn-save-cms"
              >
                <Save size={15} />
                <span>{cmsSaving ? 'Publishing...' : 'Publish to Live Site'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={loadTabData}
              className="btn-refresh"
              title="Refresh Data"
            >
              <RefreshCw size={14} className={loadingData ? 'spin' : ''} />
              <span className="desktop-only">Refresh</span>
            </button>

            <Link to="/" target="_blank" className="btn-visit-site">
              <ExternalLink size={14} />
              <span className="desktop-only">View Live Site</span>
            </Link>
          </div>
        </header>

        {/* Top Dropdown Notification Toast - Clean Minimal */}
        {cmsSaveSuccess && (
          <div className="admin-top-toast" role="alert">
            <CheckCircle2 size={17} className="toast-icon" />
            <span className="toast-text">Changes published successfully</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => setCmsSaveSuccess(false)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Workspace Body */}
        <main className="workspace-main">
          {/* =================================================================
              TAB 1: INQUIRIES & QUOTE REQUESTS
              ================================================================= */}
          {activeTab === 'inquiries' && (
            <div className="tab-container">
              {/* Filter & Search Bar */}
              <div className="inquiry-filter-card">
                <div className="search-input-wrap">
                  <Search size={15} />
                  <input
                    type="text"
                    placeholder="Search by company, contact, or car type..."
                    value={inquirySearch}
                    onChange={(e) => setInquirySearch(e.target.value)}
                  />
                  {inquirySearch && (
                    <button type="button" onClick={() => setInquirySearch('')} className="clear-search">
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="filter-pill-row">
                  {[
                    { id: 'all', label: 'All Inquiries' },
                    { id: 'new', label: 'New' },
                    { id: 'reviewing', label: 'Reviewing' },
                    { id: 'contacted', label: 'Contacted' },
                    { id: 'closed', label: 'Closed' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setInquiryStatusFilter(st.id)}
                      className={`filter-pill ${inquiryStatusFilter === st.id ? 'active' : ''}`}
                    >
                      {st.label}
                    </button>
                  ))}

                  <a
                    href="/api/admin/inquiries/export"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-export-csv"
                    title="Export in CSV format"
                  >
                    <Download size={13} />
                    <span>Export CSV</span>
                  </a>
                </div>
              </div>

              {/* Inquiries Table Card */}
              <div className="admin-card-table">
                {inquiries.length === 0 ? (
                  <div className="empty-state">
                    <FileText size={36} />
                    <h4>No quote requests found</h4>
                    <p>There are currently no customer inquiries matching your filter.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Company / Contact</th>
                          <th>Equipment &amp; Config</th>
                          <th>Quantity</th>
                          <th>Timing</th>
                          <th>Status</th>
                          <th>Received</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inquiries.map((inq) => (
                          <tr
                            key={inq._id}
                            onClick={() => {
                              setSelectedInquiry(inq);
                              setInternalNoteDraft(inq.internalNote || '');
                            }}
                            className="clickable-row"
                          >
                            <td>
                              <div className="table-company">{inq.company}</div>
                              <div className="table-sub">{inq.name} &bull; {inq.email}</div>
                            </td>
                            <td>
                              <div className="table-bold">{inq.category}</div>
                              <div className="table-sub">{inq.configuration || 'Standard'}</div>
                            </td>
                            <td>
                              <span className="car-count-badge">{inq.quantity || '1+'} cars</span>
                            </td>
                            <td className="table-timing">{inq.timing || 'Immediate'}</td>
                            <td>
                              <span className={`status-badge ${inq.status || 'new'}`}>
                                {inq.status || 'new'}
                              </span>
                            </td>
                            <td className="table-date">
                              {new Date(inq.createdAt).toLocaleDateString()}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedInquiry(inq);
                                  setInternalNoteDraft(inq.internalNote || '');
                                }}
                                className="btn-view-row"
                              >
                                View Specs
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Inquiry Detail Drawer / Modal */}
              {selectedInquiry && (
                <div className="modal-backdrop" onClick={() => setSelectedInquiry(null)}>
                  <div className="inquiry-drawer-card" onClick={(e) => e.stopPropagation()}>
                    <div className="drawer-header">
                      <div>
                        <span className="drawer-tag">Inquiry #{selectedInquiry._id}</span>
                        <h3>{selectedInquiry.company}</h3>
                        <div className="drawer-contact-pills">
                          <a href={`mailto:${selectedInquiry.email}`} className="contact-pill">
                            <Mail size={12} />
                            <span>{selectedInquiry.email}</span>
                          </a>
                          {selectedInquiry.phone && (
                            <a href={`tel:${selectedInquiry.phone}`} className="contact-pill">
                              <Phone size={12} />
                              <span>{selectedInquiry.phone}</span>
                            </a>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedInquiry(null)}
                        className="btn-close-drawer"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="drawer-body">
                      {/* 4-Item Spec Matrix */}
                      <div className="spec-matrix-grid">
                        <div className="spec-box">
                          <span className="spec-box-label">Equipment Class</span>
                          <strong className="spec-box-val">{selectedInquiry.category}</strong>
                        </div>
                        <div className="spec-box">
                          <span className="spec-box-label">Configuration</span>
                          <strong className="spec-box-val">{selectedInquiry.configuration || 'Standard'}</strong>
                        </div>
                        <div className="spec-box">
                          <span className="spec-box-label">Fleet Size</span>
                          <strong className="spec-box-val highlight">{selectedInquiry.quantity || '1+'} Cars</strong>
                        </div>
                        <div className="spec-box">
                          <span className="spec-box-label">Commodity</span>
                          <strong className="spec-box-val">{selectedInquiry.commodity || 'General Freight'}</strong>
                        </div>
                      </div>

                      {/* Shipper Message */}
                      <div className="drawer-section">
                        <label className="drawer-label">Shipper Special Instructions / Requirements</label>
                        <div className="shipper-notes-box">
                          {selectedInquiry.message || 'No additional notes provided by shipper.'}
                        </div>
                      </div>

                      {/* Workflow Status Switcher */}
                      <div className="drawer-section">
                        <label className="drawer-label">Update Workflow Status</label>
                        <div className="status-button-group">
                          {['new', 'reviewing', 'contacted', 'closed'].map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleStatusChange(selectedInquiry._id, st)}
                              className={`status-btn-opt ${selectedInquiry.status === st ? 'active' : ''} ${st}`}
                            >
                              {selectedInquiry.status === st && <Check size={12} />}
                              <span>{st}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Internal Notes */}
                      <div className="drawer-section">
                        <label className="drawer-label">Internal CRC Staff Notes</label>
                        <textarea
                          rows={2}
                          value={internalNoteDraft}
                          onChange={(e) => setInternalNoteDraft(e.target.value)}
                          placeholder="Private team notes regarding car availability, rate benchmarks, or interchange discussions..."
                          className="internal-note-input"
                        />
                        <button
                          type="button"
                          onClick={() => handleStatusChange(selectedInquiry._id, selectedInquiry.status)}
                          className="btn-save-note"
                        >
                          Save Internal Note
                        </button>
                      </div>
                    </div>

                    <div className="drawer-footer">
                      <button
                        type="button"
                        onClick={() => handleDeleteInquiry(selectedInquiry._id)}
                        className="btn-delete-record"
                      >
                        <Trash2 size={13} />
                        <span>Delete Record</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedInquiry(null)}
                        className="btn-done"
                      >
                        Close Window
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 2: CONSULTATIONS (BOOKINGS)
              ================================================================= */}
          {activeTab === 'bookings' && (
            <div className="tab-container">
              <div className="admin-card-table">
                {bookings.length === 0 ? (
                  <div className="empty-state">
                    <Calendar size={36} />
                    <h4>No consultation calls booked yet</h4>
                    <p>When shippers schedule consultations via the website booking widget, they appear here.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Client / Company</th>
                          <th>Scheduled Date &amp; Time</th>
                          <th>Topic</th>
                          <th>Notes</th>
                          <th>Status</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((b) => (
                          <tr key={b._id}>
                            <td>
                              <div className="table-company">{b.company}</div>
                              <div className="table-sub">{b.name} &bull; {b.email}</div>
                            </td>
                            <td>
                              <div className="table-bold highlight">{b.preferredDate}</div>
                              <div className="table-sub">{b.preferredTimeSlot}</div>
                            </td>
                            <td className="table-bold">{b.topic}</td>
                            <td className="table-notes">{b.notes || '—'}</td>
                            <td>
                              <span className={`status-badge ${b.status}`}>{b.status}</span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="btn-action-inline">
                                {b.status !== 'confirmed' && (
                                  <button
                                    type="button"
                                    onClick={() => handleBookingStatus(b._id, 'confirmed')}
                                    className="btn-action-confirm"
                                  >
                                    Confirm
                                  </button>
                                )}
                                {b.status !== 'completed' && (
                                  <button
                                    type="button"
                                    onClick={() => handleBookingStatus(b._id, 'completed')}
                                    className="btn-action-complete"
                                  >
                                    Complete
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 3: COST ESTIMATOR LOGS
              ================================================================= */}
          {activeTab === 'estimates' && (
            <div className="tab-container">
              <div className="admin-card-table">
                {estimates.length === 0 ? (
                  <div className="empty-state">
                    <Calculator size={36} />
                    <h4>No estimator calculations run yet</h4>
                    <p>When shippers run pricing calculations on the Freight Cost Estimator, the logs are recorded here.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Reference ID</th>
                          <th>Equipment &amp; Config</th>
                          <th>Lease Term</th>
                          <th>Quantity</th>
                          <th>Indicative Rate</th>
                          <th>Est. Monthly Total</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {estimates.map((est) => (
                          <tr key={est._id || est.estimateReference}>
                            <td>
                              <code className="ref-code">{est.estimateReference}</code>
                            </td>
                            <td>
                              <div className="table-bold">{est.category}</div>
                              <div className="table-sub">{est.configuration}</div>
                            </td>
                            <td className="table-bold">{est.termName || est.leaseType}</td>
                            <td>
                              <span className="car-count-badge">{est.quantity} cars</span>
                            </td>
                            <td>
                              ${est.rates.minMonthlyPerCar} &ndash; ${est.rates.maxMonthlyPerCar}/car
                            </td>
                            <td className="table-bold highlight">
                              ${est.rates.totalMinMonthly?.toLocaleString()} &ndash; ${est.rates.totalMaxMonthly?.toLocaleString()}/mo
                            </td>
                            <td className="table-date">
                              {new Date(est.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 4: WEBSITE CMS STUDIO (COMPREHENSIVE PAGE & SECTION STUDIO)
              ================================================================= */}
          {activeTab === 'cms' && cmsData && (
            <div className="tab-container">
              {/* CMS Navigation Pills */}
              <div className="cms-subtab-bar">
                <button
                  type="button"
                  onClick={() => setCmsSubTab('home')}
                  className={`cms-subtab-pill ${cmsSubTab === 'home' ? 'active' : ''}`}
                >
                  <HomeIcon size={15} />
                  <span>Homepage Studio</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('equipment')}
                  className={`cms-subtab-pill ${cmsSubTab === 'equipment' ? 'active' : ''}`}
                >
                  <Train size={15} />
                  <span>Equipment Fleet (7 Classes)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('estimator')}
                  className={`cms-subtab-pill ${cmsSubTab === 'estimator' ? 'active' : ''}`}
                >
                  <Calculator size={15} />
                  <span>Cost Estimator Pricing</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('siteSelection')}
                  className={`cms-subtab-pill ${cmsSubTab === 'siteSelection' ? 'active' : ''}`}
                >
                  <Train size={15} />
                  <span>Site Selection &amp; Track</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('partnerships')}
                  className={`cms-subtab-pill ${cmsSubTab === 'partnerships' ? 'active' : ''}`}
                >
                  <Layers size={15} />
                  <span>Railroad Partnerships</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('about')}
                  className={`cms-subtab-pill ${cmsSubTab === 'about' ? 'active' : ''}`}
                >
                  <Info size={15} />
                  <span>About Us &amp; Leadership</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('values')}
                  className={`cms-subtab-pill ${cmsSubTab === 'values' ? 'active' : ''}`}
                >
                  <Award size={15} />
                  <span>Company Values (6 Principles)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('contact')}
                  className={`cms-subtab-pill ${cmsSubTab === 'contact' ? 'active' : ''}`}
                >
                  <Building2 size={15} />
                  <span>Contact Info &amp; Ribbon</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCmsSubTab('faqs')}
                  className={`cms-subtab-pill ${cmsSubTab === 'faqs' ? 'active' : ''}`}
                >
                  <HelpCircle size={15} />
                  <span>FAQ Manager</span>
                </button>
              </div>

              {/* =============================================================
                  SUB-PANE 1: HOMEPAGE STUDIO
                  ============================================================= */}
              {cmsSubTab === 'home' && (
                <div className="cms-subtab-pane">
                  {/* Hero Section */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Homepage &bull; Section 01</div>
                      <h3>Hero Banner &amp; Primary Value Proposition</h3>
                      <p>Edit the top hero headline, description, background image, and CTA labels.</p>
                    </div>

                    <div className="cms-form-grid">
                      <div className="cms-field full-width">
                        <label>Hero Eyebrow Super-heading</label>
                        <input
                          type="text"
                          value={cmsData.home?.hero?.eyebrow ?? cmsData.hero?.eyebrow ?? ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                hero: { ...cmsData.home?.hero, eyebrow: e.target.value },
                              },
                              hero: { ...cmsData.hero, eyebrow: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Primary Main Headline (H1)</label>
                        <input
                          type="text"
                          value={cmsData.home?.hero?.headline ?? cmsData.hero?.headline ?? ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                hero: { ...cmsData.home?.hero, headline: e.target.value },
                              },
                              hero: { ...cmsData.hero, headline: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Subheadline Lead Description</label>
                        <textarea
                          rows={3}
                          value={cmsData.home?.hero?.subheadline ?? cmsData.hero?.subheadline ?? ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                hero: { ...cmsData.home?.hero, subheadline: e.target.value },
                              },
                              hero: { ...cmsData.hero, subheadline: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <ImageDropzone
                          label="Hero Background Image (Drag & Drop or Click)"
                          category="hero"
                          value={cmsData.home?.hero?.bgImage ?? cmsData.hero?.bgImage ?? 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg'}
                          onChange={(newUrl) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                hero: { ...cmsData.home?.hero, bgImage: newUrl },
                              },
                              hero: { ...cmsData.hero, bgImage: newUrl },
                            })
                          }
                          helperText="Drop high-resolution train/yard photo. Automatically compressed to WebP. Previous uploaded image will be automatically deleted from disk."
                        />
                      </div>

                      <div className="cms-field">
                        <label>Primary CTA Button Label</label>
                        <input
                          type="text"
                          value={cmsData.home?.hero?.ctaPrimaryText ?? 'Request Equipment Availability'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                hero: { ...cmsData.home?.hero, ctaPrimaryText: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Secondary CTA Button Label</label>
                        <input
                          type="text"
                          value={cmsData.home?.hero?.ctaSecondaryText ?? 'Explore Fleet Catalog'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                hero: { ...cmsData.home?.hero, ctaSecondaryText: e.target.value },
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Services Cards (4 Cards) */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Homepage &bull; Section 02</div>
                      <h3>Core Commercial Services &bull; Section Header &amp; 4 Program Cards</h3>
                      <p>Customize the section title, introductory description, and each of the 4 service program cards.</p>
                    </div>

                    <div className="cms-form-grid" style={{ marginBottom: '1.75rem', paddingBottom: '1.5rem', borderBottom: '1px solid #E2E8F0' }}>
                      <div className="cms-field full-width">
                        <label>Section 02 Main Title</label>
                        <input
                          type="text"
                          value={cmsData.home?.servicesHeader?.title ?? 'Comprehensive Rail Equipment & Sourcing Services'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                servicesHeader: {
                                  ...cmsData.home?.servicesHeader,
                                  title: e.target.value,
                                },
                              },
                            })
                          }
                        />
                      </div>
                      <div className="cms-field full-width">
                        <label>Section 02 Introductory Subtitle / Description</label>
                        <textarea
                          rows={2}
                          value={cmsData.home?.servicesHeader?.desc ?? 'From initial fleet sizing to Class I interchange and routine mechanical maintenance, Coast Road Capital provides end-to-end support for industrial shippers across North America.'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                servicesHeader: {
                                  ...cmsData.home?.servicesHeader,
                                  desc: e.target.value,
                                },
                              },
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="card-editor-grid">
                      {(cmsData.home?.services || []).map((srv, srvIdx) => (
                        <div key={srv.id || srvIdx} className="card-editor-item">
                          <div className="card-editor-header">
                            <span className="card-editor-badge">Card 0{srvIdx + 1} &bull; {srv.id}</span>
                            <strong className="card-editor-title">{srv.title}</strong>
                          </div>

                          <div className="cms-form-grid single-col">
                            <div className="cms-field">
                              <label>Service Title</label>
                              <input
                                type="text"
                                value={srv.title}
                                onChange={(e) => {
                                  const updated = [...(cmsData.home?.services || [])];
                                  updated[srvIdx] = { ...updated[srvIdx], title: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    home: { ...cmsData.home, services: updated },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Subtitle / One-line Summary</label>
                              <input
                                type="text"
                                value={srv.subtitle}
                                onChange={(e) => {
                                  const updated = [...(cmsData.home?.services || [])];
                                  updated[srvIdx] = { ...updated[srvIdx], subtitle: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    home: { ...cmsData.home, services: updated },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Action Link Label</label>
                              <input
                                type="text"
                                value={srv.linkText || ''}
                                onChange={(e) => {
                                  const updated = [...(cmsData.home?.services || [])];
                                  updated[srvIdx] = { ...updated[srvIdx], linkText: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    home: { ...cmsData.home, services: updated },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Bullet Point 1</label>
                              <input
                                type="text"
                                value={srv.points?.[0] || ''}
                                onChange={(e) => {
                                  const updated = [...(cmsData.home?.services || [])];
                                  const pts = [...(updated[srvIdx].points || [])];
                                  pts[0] = e.target.value;
                                  updated[srvIdx] = { ...updated[srvIdx], points: pts };
                                  setCmsData({
                                    ...cmsData,
                                    home: { ...cmsData.home, services: updated },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Bullet Point 2</label>
                              <input
                                type="text"
                                value={srv.points?.[1] || ''}
                                onChange={(e) => {
                                  const updated = [...(cmsData.home?.services || [])];
                                  const pts = [...(updated[srvIdx].points || [])];
                                  pts[1] = e.target.value;
                                  updated[srvIdx] = { ...updated[srvIdx], points: pts };
                                  setCmsData({
                                    ...cmsData,
                                    home: { ...cmsData.home, services: updated },
                                  });
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* =========================================================
                      SECTION 04: WHO WE ARE (BUILT FOR SHIPPERS)
                      ========================================================= */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Homepage &bull; Section 04</div>
                      <h3>Who We Are &bull; Built For Shippers (Tampa HQ)</h3>
                      <p>Customize the eyebrow, headline, story paragraphs, callout cards, CTA buttons, and featured photo.</p>
                    </div>

                    <div className="cms-form-grid">
                      <div className="cms-field">
                        <label>Section Eyebrow Super-heading</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.eyebrow ?? 'Who We Are'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, eyebrow: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Section Headline (H2)</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.title ?? 'Built For Shippers. Anchored in Tampa, Serving North America.'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, title: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Paragraph 1 (Primary Value Narrative)</label>
                        <textarea
                          rows={3}
                          value={cmsData.home?.whoWeAre?.p1 ?? ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, p1: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Paragraph 2 (Tampa HQ &amp; Rail Expertise)</label>
                        <textarea
                          rows={3}
                          value={cmsData.home?.whoWeAre?.p2 ?? ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, p2: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Callout Badge 1 &bull; Title</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.callout1Title ?? 'Operating Values'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, callout1Title: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Callout Badge 1 &bull; Subtitle</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.callout1Sub ?? 'Safety & transparent terms'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, callout1Sub: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Callout Badge 2 &bull; Title</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.callout2Title ?? 'Leasing FAQs'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, callout2Title: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Callout Badge 2 &bull; Subtitle</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.callout2Sub ?? 'Net vs full-service & siding'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, callout2Sub: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Primary Button Label</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.btn1Text ?? 'About Coast Road Capital'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, btn1Text: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Secondary Button Label</label>
                        <input
                          type="text"
                          value={cmsData.home?.whoWeAre?.btn2Text ?? 'Contact Tampa HQ'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, btn2Text: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <ImageDropzone
                          label="Feature Operational Photo (Drag & Drop or Click)"
                          category="operations"
                          value={cmsData.home?.whoWeAre?.image ?? 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922736/coastroadcapital/crc_trains_serving_industries-additional_railcar_images_dsc06309__1_.jpg'}
                          onChange={(newUrl) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                whoWeAre: { ...cmsData.home?.whoWeAre, image: newUrl },
                              },
                            })
                          }
                          helperText="Featured siding/switching operations photo. Auto-compressed to WebP."
                        />
                      </div>
                    </div>
                  </div>

                  {/* =========================================================
                      SECTION 06: COST ESTIMATOR CALLOUT
                      ========================================================= */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Homepage &bull; Section 06</div>
                      <h3>Cost Estimator Callout &bull; Interactive Calculator Teaser</h3>
                      <p>Customize the headline, descriptive copy, 2 feature highlight points, and CTA button labels.</p>
                    </div>

                    <div className="cms-form-grid">
                      <div className="cms-field full-width">
                        <label>Section Headline (H2)</label>
                        <input
                          type="text"
                          value={cmsData.home?.estimatorCallout?.title ?? 'Model Real-Time Equipment Lease Rates Before Committing Capital'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, title: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Narrative Description</label>
                        <textarea
                          rows={3}
                          value={cmsData.home?.estimatorCallout?.desc ?? "Eliminate the guesswork of freight logistics budgeting. Model realistic per-car and fleet monthly lease costs across North America's seven primary equipment classes in seconds — with instant maintenance scope comparisons."}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, desc: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Feature 1 &bull; Headline</label>
                        <input
                          type="text"
                          value={cmsData.home?.estimatorCallout?.feature1Title ?? '7 Railcar Categories & Sizing Specs'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, feature1Title: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Feature 1 &bull; Description</label>
                        <textarea
                          rows={2}
                          value={cmsData.home?.estimatorCallout?.feature1Desc ?? 'Detailed cubic volume, GRL weight limits, and commodity matching across Boxcars, Hoppers, Gondolas, Flatcars, and Tank Cars.'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, feature1Desc: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Feature 2 &bull; Headline</label>
                        <input
                          type="text"
                          value={cmsData.home?.estimatorCallout?.feature2Title ?? 'Full-Service vs. Net Lease Modeling'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, feature2Title: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Feature 2 &bull; Description</label>
                        <textarea
                          rows={2}
                          value={cmsData.home?.estimatorCallout?.feature2Desc ?? 'Compare lessor-managed AAR Rule 88 mechanical maintenance and wheelset renewals against shipper-managed net leases.'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, feature2Desc: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Primary Button Label</label>
                        <input
                          type="text"
                          value={cmsData.home?.estimatorCallout?.btn1Text ?? 'Launch Cost Estimator'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, btn1Text: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Secondary Button Label</label>
                        <input
                          type="text"
                          value={cmsData.home?.estimatorCallout?.btn2Text ?? 'View Full Catalog'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                estimatorCallout: { ...cmsData.home?.estimatorCallout, btn2Text: e.target.value },
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* =========================================================
                      SECTION 07: DELIVERY PROCESS (3 STEPS)
                      ========================================================= */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Homepage &bull; Section 07</div>
                      <h3>Step-by-Step Delivery Workflow (3 Sourcing Milestones)</h3>
                      <p>Customize the section title, eyebrow, and all 3 delivery milestone step cards with their checklist points.</p>
                    </div>

                    <div className="cms-form-grid" style={{ marginBottom: '1.75rem', paddingBottom: '1.5rem', borderBottom: '1px solid #E2E8F0' }}>
                      <div className="cms-field">
                        <label>Section Eyebrow Super-heading</label>
                        <input
                          type="text"
                          value={cmsData.home?.deliveryProcess?.eyebrow ?? 'Step-by-Step Delivery'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                deliveryProcess: { ...cmsData.home?.deliveryProcess, eyebrow: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Section Headline (H2)</label>
                        <input
                          type="text"
                          value={cmsData.home?.deliveryProcess?.title ?? 'How Railcar Equipment Reaches Your Siding'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                deliveryProcess: { ...cmsData.home?.deliveryProcess, title: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Section Introductory Subtitle</label>
                        <textarea
                          rows={2}
                          value={cmsData.home?.deliveryProcess?.desc ?? 'A straightforward, transparent three-step process from initial specification matching to on-track delivery.'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              home: {
                                ...cmsData.home,
                                deliveryProcess: { ...cmsData.home?.deliveryProcess, desc: e.target.value },
                              },
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="card-editor-grid">
                      {[0, 1, 2].map((sIdx) => {
                        const defaultSteps = [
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
                        ];
                        const step = cmsData.home?.deliveryProcess?.steps?.[sIdx] || defaultSteps[sIdx];

                        const updateStepField = (field: 'num' | 'title' | 'desc', val: string) => {
                          const currentSteps = [...(cmsData.home?.deliveryProcess?.steps || defaultSteps)];
                          currentSteps[sIdx] = { ...currentSteps[sIdx], [field]: val };
                          setCmsData({
                            ...cmsData,
                            home: {
                              ...cmsData.home,
                              deliveryProcess: { ...cmsData.home?.deliveryProcess, steps: currentSteps },
                            },
                          });
                        };

                        const updateStepCheck = (chkIdx: number, val: string) => {
                          const currentSteps = [...(cmsData.home?.deliveryProcess?.steps || defaultSteps)];
                          const currentChecks = [...(currentSteps[sIdx]?.checks || defaultSteps[sIdx].checks)];
                          currentChecks[chkIdx] = val;
                          currentSteps[sIdx] = { ...currentSteps[sIdx], checks: currentChecks };
                          setCmsData({
                            ...cmsData,
                            home: {
                              ...cmsData.home,
                              deliveryProcess: { ...cmsData.home?.deliveryProcess, steps: currentSteps },
                            },
                          });
                        };

                        return (
                          <div key={sIdx} className="card-editor-item">
                            <div className="card-editor-header">
                              <span className="card-editor-badge">Milestone Step {step.num || `0${sIdx + 1}`}</span>
                              <strong className="card-editor-title">{step.title}</strong>
                            </div>

                            <div className="cms-form-grid single-col">
                              <div className="cms-field">
                                <label>Step Number Badge</label>
                                <input
                                  type="text"
                                  value={step.num || `0${sIdx + 1}`}
                                  onChange={(e) => updateStepField('num', e.target.value)}
                                />
                              </div>

                              <div className="cms-field">
                                <label>Step Headline</label>
                                <input
                                  type="text"
                                  value={step.title || ''}
                                  onChange={(e) => updateStepField('title', e.target.value)}
                                />
                              </div>

                              <div className="cms-field">
                                <label>Step Narrative Description</label>
                                <textarea
                                  rows={3}
                                  value={step.desc || ''}
                                  onChange={(e) => updateStepField('desc', e.target.value)}
                                />
                              </div>

                              <div className="cms-field">
                                <label>Checklist Point 1</label>
                                <input
                                  type="text"
                                  value={step.checks?.[0] || ''}
                                  onChange={(e) => updateStepCheck(0, e.target.value)}
                                />
                              </div>

                              <div className="cms-field">
                                <label>Checklist Point 2</label>
                                <input
                                  type="text"
                                  value={step.checks?.[1] || ''}
                                  onChange={(e) => updateStepCheck(1, e.target.value)}
                                />
                              </div>

                              <div className="cms-field">
                                <label>Checklist Point 3</label>
                                <input
                                  type="text"
                                  value={step.checks?.[2] || ''}
                                  onChange={(e) => updateStepCheck(2, e.target.value)}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  SUB-PANE: RAILROAD PARTNERSHIPS STUDIO
                  ============================================================= */}
              {cmsSubTab === 'partnerships' && (
                <div className="cms-subtab-pane">
                  {/* Railroad Support Bento Grid (6 Bento Cards) */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Railroad Partnerships &bull; Bento Grid</div>
                      <h3>"How We Can Support Your Railroad" (6 Bento Cards)</h3>
                      <p>Customize each card of the Pinterest-style Bento grid on Railroad Partnerships.</p>
                    </div>

                    <div className="card-editor-grid">
                      {(cmsData.railroadPartnerships?.bentoCards || []).map((card, cIdx) => (
                        <div key={card.id || cIdx} className="card-editor-item">
                          <div className="card-editor-header">
                            <span className="card-editor-badge">Bento 0{cIdx + 1} &bull; {card.label || card.badge}</span>
                            <strong className="card-editor-title">{card.title}</strong>
                          </div>

                          <div className="cms-form-grid single-col">
                            <div className="cms-field">
                              <label>Card Tag / Category Badge</label>
                              <input
                                type="text"
                                value={card.label || card.badge || ''}
                                onChange={(e) => {
                                  const updated = [...(cmsData.railroadPartnerships?.bentoCards || [])];
                                  updated[cIdx] = { ...updated[cIdx], label: e.target.value, badge: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    railroadPartnerships: {
                                      ...cmsData.railroadPartnerships,
                                      bentoCards: updated,
                                    },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Card Headline</label>
                              <input
                                type="text"
                                value={card.title}
                                onChange={(e) => {
                                  const updated = [...(cmsData.railroadPartnerships?.bentoCards || [])];
                                  updated[cIdx] = { ...updated[cIdx], title: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    railroadPartnerships: {
                                      ...cmsData.railroadPartnerships,
                                      bentoCards: updated,
                                    },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Narrative Description</label>
                              <textarea
                                rows={3}
                                value={card.desc}
                                onChange={(e) => {
                                  const updated = [...(cmsData.railroadPartnerships?.bentoCards || [])];
                                  updated[cIdx] = { ...updated[cIdx], desc: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    railroadPartnerships: {
                                      ...cmsData.railroadPartnerships,
                                      bentoCards: updated,
                                    },
                                  });
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Partner Carrier Form Header */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Carrier Form &bull; Introduction</div>
                      <h3>"Partner With Coast Road Capital" Carrier Section</h3>
                      <p>Customize the headline and narrative description for the carrier partnership form.</p>
                    </div>

                    <div className="cms-form-grid single-col">
                      <div className="cms-field">
                        <label>Section Title</label>
                        <input
                          type="text"
                          value={cmsData.railroadPartnerships?.partnerCarrier?.title || 'Partner With Coast Road Capital'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              railroadPartnerships: {
                                ...cmsData.railroadPartnerships,
                                partnerCarrier: {
                                  ...cmsData.railroadPartnerships?.partnerCarrier,
                                  title: e.target.value,
                                },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Introductory Paragraph</label>
                        <textarea
                          rows={3}
                          value={cmsData.railroadPartnerships?.partnerCarrier?.desc || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              railroadPartnerships: {
                                ...cmsData.railroadPartnerships,
                                partnerCarrier: {
                                  ...cmsData.railroadPartnerships?.partnerCarrier,
                                  desc: e.target.value,
                                },
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  SUB-PANE 2: EQUIPMENT CATALOG STUDIO (ALL 7 CAR CLASSES)
                  ============================================================= */}
              {cmsSubTab === 'equipment' && (
                <div className="cms-subtab-pane">
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Fleet Catalog &bull; All 7 Equipment Classes</div>
                      <h3>Railcar Equipment Classes &amp; Rate Configuration</h3>
                      <p>Update names, rates, images, commodities, and availability status for every railcar category.</p>
                    </div>

                    <div className="equipment-overrides-list">
                      {(cmsData.equipmentOverrides || []).map((eq, idx) => (
                        <div key={eq.id || idx} className="equipment-editor-card">
                          <div className="eq-editor-header">
                            <div className="eq-title-wrap">
                              <strong className="eq-name">{eq.name}</strong>
                              <span className="eq-badge">{eq.id}</span>
                            </div>
                            <span className="eq-rate-tag">${eq.baseMonthlyRate}/car/mo</span>
                          </div>

                          <div className="cms-form-grid">
                            <div className="cms-field">
                              <label>Category Display Name</label>
                              <input
                                type="text"
                                value={eq.name}
                                onChange={(e) => {
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], name: e.target.value };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Category Subtitle / Class</label>
                              <input
                                type="text"
                                value={eq.subtitle || ''}
                                onChange={(e) => {
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], subtitle: e.target.value };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Base Monthly Lease Rate ($ / car / mo)</label>
                              <input
                                type="number"
                                value={eq.baseMonthlyRate}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], baseMonthlyRate: val };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Availability Status Badge</label>
                              <input
                                type="text"
                                value={eq.availableStatus}
                                onChange={(e) => {
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], availableStatus: e.target.value };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                              />
                            </div>

                            <div className="cms-field full-width">
                              <ImageDropzone
                                label={`${eq.name} Photo (Drag & Drop or Click)`}
                                category="equipment"
                                value={eq.image || ''}
                                onChange={(newUrl) => {
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], image: newUrl };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                                helperText="Drop freight car photograph. Auto-compressed to WebP."
                              />
                            </div>

                            <div className="cms-field full-width">
                              <label>Primary Technical Description</label>
                              <textarea
                                rows={2}
                                value={eq.description}
                                onChange={(e) => {
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], description: e.target.value };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                              />
                            </div>

                            <div className="cms-field full-width">
                              <label>Typical Commodities (comma separated)</label>
                              <input
                                type="text"
                                value={eq.typicalCommodities}
                                onChange={(e) => {
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], typicalCommodities: e.target.value };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                              />
                            </div>

                            <div className="cms-field full-width">
                              <label>Configurations &amp; Capacities Line</label>
                              <input
                                type="text"
                                value={eq.capacities || ''}
                                onChange={(e) => {
                                  const updated = [...cmsData.equipmentOverrides];
                                  updated[idx] = { ...updated[idx], capacities: e.target.value };
                                  setCmsData({ ...cmsData, equipmentOverrides: updated });
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  SUB-PANE: COST ESTIMATOR PRICING & RATE ENGINE
                  ============================================================= */}
              {cmsSubTab === 'estimator' && (
                <div className="cms-subtab-pane">
                  {/* Studio Banner */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Cost Estimator &bull; Pricing Engine</div>
                      <h3>Cost Estimator &amp; Real-Time Rate Engine</h3>
                      <p>
                        Full administrative control over equipment base lease pricing, duration multipliers, volume discount tiers, and interchange gateways. All changes instantly update the interactive calculator on <strong>/cost-estimator</strong> and the homepage benchmark card.
                      </p>
                    </div>
                  </div>

                  {/* Section 1: Equipment Base Monthly Rates (7 Car Classes) */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Equipment Baseline Pricing</div>
                      <h3>Equipment Base Monthly Lease Rates (All 7 Car Classes)</h3>
                      <p>Configure the baseline Min and Max per-car monthly rates for Net Leases (shipper maintained) vs. Full-Service Leases (CRC maintenance included).</p>
                    </div>

                    <div className="card-editor-grid">
                      {(() => {
                        const defaultCategoryRates = [
                          { id: 'boxcars', name: 'Boxcars', baseNetMin: 475, baseNetMax: 750, baseFullMin: 650, baseFullMax: 980, truckloadEquivalent: 3.5, avgPayloadTons: 90 },
                          { id: 'covered-hoppers', name: 'Covered Hoppers', baseNetMin: 520, baseNetMax: 850, baseFullMin: 700, baseFullMax: 1150, truckloadEquivalent: 4.0, avgPayloadTons: 105 },
                          { id: 'open-top-hoppers', name: 'Open-Top Hoppers', baseNetMin: 420, baseNetMax: 680, baseFullMin: 590, baseFullMax: 890, truckloadEquivalent: 4.2, avgPayloadTons: 105 },
                          { id: 'gondolas', name: 'Gondolas', baseNetMin: 450, baseNetMax: 720, baseFullMin: 620, baseFullMax: 940, truckloadEquivalent: 4.0, avgPayloadTons: 102 },
                          { id: 'centerbeam-flatcars', name: 'Centerbeam Flatcars', baseNetMin: 490, baseNetMax: 780, baseFullMin: 670, baseFullMax: 990, truckloadEquivalent: 3.8, avgPayloadTons: 98 },
                          { id: 'bulkhead-flatcars', name: 'General-Purpose & Bulkhead Flatcars', baseNetMin: 460, baseNetMax: 740, baseFullMin: 630, baseFullMax: 950, truckloadEquivalent: 3.7, avgPayloadTons: 95 },
                          { id: 'tank-cars', name: 'Tank Cars', baseNetMin: 680, baseNetMax: 1150, baseFullMin: 880, baseFullMax: 1480, truckloadEquivalent: 3.5, avgPayloadTons: 110 },
                        ];
                        const currentRates = cmsData.costEstimator?.categoryRates && cmsData.costEstimator.categoryRates.length > 0
                          ? cmsData.costEstimator.categoryRates
                          : defaultCategoryRates;

                        const updateRate = (idx: number, field: string, val: number) => {
                          const updated = currentRates.map((r, i) => (i === idx ? { ...r, [field]: val } : r));
                          setCmsData({
                            ...cmsData,
                            costEstimator: {
                              ...cmsData.costEstimator,
                              categoryRates: updated,
                              termFactors: cmsData.costEstimator?.termFactors || [],
                              volumeTiers: cmsData.costEstimator?.volumeTiers || [],
                              regionFactors: cmsData.costEstimator?.regionFactors || [],
                            },
                          });
                        };

                        return currentRates.map((rate, rIdx) => {
                          const netMin = rate.baseNetMin || 0;
                          const netMax = rate.baseNetMax || 0;
                          const fullMin = rate.baseFullMin || 0;
                          const fullMax = rate.baseFullMax || 0;
                          const spreadMin = fullMin - netMin;
                          const spreadMax = fullMax - netMax;

                          return (
                            <div key={rate.id || rIdx} className="card-editor-item">
                              <div className="card-editor-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <span className="card-editor-badge">Class 0{rIdx + 1}</span>
                                  <strong className="card-editor-title">{rate.name}</strong>
                                </div>
                                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#AA2E1F', backgroundColor: '#FDF2F0', padding: '0.2rem 0.55rem', borderRadius: '4px' }}>
                                  Maint. Delta: +${spreadMin > 0 ? spreadMin : 0} to +${spreadMax > 0 ? spreadMax : 0}/mo
                                </span>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.85rem', marginBottom: '0.75rem' }}>
                                <div className="cms-field">
                                  <label style={{ fontSize: '0.76rem' }}>Net Lease Min ($)</label>
                                  <input
                                    type="number"
                                    value={rate.baseNetMin}
                                    onChange={(e) => updateRate(rIdx, 'baseNetMin', Number(e.target.value))}
                                  />
                                </div>

                                <div className="cms-field">
                                  <label style={{ fontSize: '0.76rem' }}>Net Lease Max ($)</label>
                                  <input
                                    type="number"
                                    value={rate.baseNetMax}
                                    onChange={(e) => updateRate(rIdx, 'baseNetMax', Number(e.target.value))}
                                  />
                                </div>

                                <div className="cms-field">
                                  <label style={{ fontSize: '0.76rem' }}>Full-Service Min ($)</label>
                                  <input
                                    type="number"
                                    value={rate.baseFullMin}
                                    onChange={(e) => updateRate(rIdx, 'baseFullMin', Number(e.target.value))}
                                  />
                                </div>

                                <div className="cms-field">
                                  <label style={{ fontSize: '0.76rem' }}>Full-Service Max ($)</label>
                                  <input
                                    type="number"
                                    value={rate.baseFullMax}
                                    onChange={(e) => updateRate(rIdx, 'baseFullMax', Number(e.target.value))}
                                  />
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', paddingTop: '0.65rem', borderTop: '1px dashed #E2E8F0' }}>
                                <div className="cms-field">
                                  <label style={{ fontSize: '0.74rem', color: '#64748B' }}>Avg Payload (Tons)</label>
                                  <input
                                    type="number"
                                    value={rate.avgPayloadTons || 100}
                                    onChange={(e) => updateRate(rIdx, 'avgPayloadTons', Number(e.target.value))}
                                  />
                                </div>
                                <div className="cms-field">
                                  <label style={{ fontSize: '0.74rem', color: '#64748B' }}>Truckload Ratio (x/car)</label>
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={rate.truckloadEquivalent || 3.5}
                                    onChange={(e) => updateRate(rIdx, 'truckloadEquivalent', Number(e.target.value))}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  {/* Section 2: Term Duration Factors & Volume Tiers (Side-by-Side) */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                    {/* Lease Term Multipliers */}
                    <div className="cms-card" style={{ margin: 0 }}>
                      <div className="cms-card-header">
                        <div className="cms-card-tag">Term Durations</div>
                        <h3>Lease Term Multipliers</h3>
                        <p>Adjust multiplier factors applied to monthly lease rates based on commitment duration.</p>
                      </div>

                      <div className="cms-form-grid single-col">
                        {(() => {
                          const defaultTerms = [
                            { id: 'short', name: 'Short-Term / Surge (3–12 Mos)', factor: 1.12, note: 'Higher monthly rate for seasonal peaks or bridge capacity' },
                            { id: 'medium', name: 'Medium-Term (1–3 Years)', factor: 1.0, note: 'Standard commercial leasing market baseline' },
                            { id: 'long', name: 'Long-Term (3–5+ Years)', factor: 0.9, note: 'Discounted monthly rate for multi-year capital commitment' },
                          ];
                          const currentTerms = cmsData.costEstimator?.termFactors && cmsData.costEstimator.termFactors.length > 0
                            ? cmsData.costEstimator.termFactors
                            : defaultTerms;

                          const updateTermFactor = (idx: number, val: number) => {
                            const updated = currentTerms.map((t, i) => (i === idx ? { ...t, factor: val } : t));
                            setCmsData({
                              ...cmsData,
                              costEstimator: {
                                ...cmsData.costEstimator,
                                categoryRates: cmsData.costEstimator?.categoryRates || [],
                                termFactors: updated,
                                volumeTiers: cmsData.costEstimator?.volumeTiers || [],
                                regionFactors: cmsData.costEstimator?.regionFactors || [],
                              },
                            });
                          };

                          return currentTerms.map((term, tIdx) => (
                            <div key={term.id} className="cms-field">
                              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span>{term.name}</span>
                                <span style={{ fontSize: '0.78rem', color: term.factor > 1 ? '#B45309' : term.factor < 1 ? '#047857' : '#64748B', fontWeight: 600 }}>
                                  {term.factor > 1 ? `+${Math.round((term.factor - 1) * 100)}% Surge` : term.factor < 1 ? `-${Math.round((1 - term.factor) * 100)}% Discount` : '1.0 Baseline'}
                                </span>
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={term.factor}
                                onChange={(e) => updateTermFactor(tIdx, Number(e.target.value))}
                              />
                              <span className="field-hint">{term.note || ''} (e.g. 1.12 for 12% premium, 0.90 for 10% discount)</span>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>

                    {/* Fleet Volume Discount Tiers */}
                    <div className="cms-card" style={{ margin: 0 }}>
                      <div className="cms-card-header">
                        <div className="cms-card-tag">Volume Scaling</div>
                        <h3>Fleet Volume Discount Tiers</h3>
                        <p>Configure percentage discounts automatically awarded as shipper fleet car count increases.</p>
                      </div>

                      <div className="cms-form-grid single-col">
                        {(() => {
                          const defaultTiers = [
                            { minQty: 5, discountPercent: 2 },
                            { minQty: 10, discountPercent: 4 },
                            { minQty: 20, discountPercent: 7 },
                            { minQty: 50, discountPercent: 10 },
                          ];
                          const currentTiers = cmsData.costEstimator?.volumeTiers && cmsData.costEstimator.volumeTiers.length > 0
                            ? cmsData.costEstimator.volumeTiers
                            : defaultTiers;

                          const updateTier = (idx: number, val: number) => {
                            const updated = currentTiers.map((tier, i) => (i === idx ? { ...tier, discountPercent: val } : tier));
                            setCmsData({
                              ...cmsData,
                              costEstimator: {
                                ...cmsData.costEstimator,
                                categoryRates: cmsData.costEstimator?.categoryRates || [],
                                termFactors: cmsData.costEstimator?.termFactors || [],
                                volumeTiers: updated,
                                regionFactors: cmsData.costEstimator?.regionFactors || [],
                              },
                            });
                          };

                          return currentTiers.map((tier, tierIdx) => (
                            <div key={tier.minQty} className="cms-field">
                              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span>{tier.minQty}+ Cars Fleet Tier</span>
                                <span style={{ fontSize: '0.78rem', color: '#047857', fontWeight: 600 }}>
                                  {tier.discountPercent}% Discount
                                </span>
                              </label>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <input
                                  type="number"
                                  min="0"
                                  max="50"
                                  value={tier.discountPercent}
                                  onChange={(e) => updateTier(tierIdx, Number(e.target.value))}
                                />
                                <span style={{ fontSize: '0.9rem', color: '#64748B', fontWeight: 600 }}>%</span>
                              </div>
                              <span className="field-hint">Shippers with {tier.minQty} or more cars receive a {tier.discountPercent}% discount</span>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Interchange Regions & Gateways */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Interchange Gateways</div>
                      <h3>Delivery Region &amp; Interchange Routing Factors</h3>
                      <p>Adjust geographic repositioning multipliers based on continental gateway and Class I carrier clearance costs.</p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                      {(() => {
                        const defaultRegions = [
                          { id: 'gulf-coast', name: 'Gulf Coast / Houston Rail Hub (Class I Trunklines)', factor: 1.0 },
                          { id: 'midwest', name: 'Midwest / Chicago Gateway', factor: 1.02 },
                          { id: 'southeast', name: 'Southeast / Atlanta & Jacksonville Corridors', factor: 1.03 },
                          { id: 'southwest-west', name: 'Southwest / Western Siding', factor: 1.05 },
                          { id: 'pnw', name: 'Pacific Northwest Corridors', factor: 1.06 },
                          { id: 'canada-border', name: 'Canada / Cross-Border Transits', factor: 1.08 },
                        ];
                        const currentRegions = cmsData.costEstimator?.regionFactors && cmsData.costEstimator.regionFactors.length > 0
                          ? cmsData.costEstimator.regionFactors
                          : defaultRegions;

                        const updateRegion = (idx: number, val: number) => {
                          const updated = currentRegions.map((r, i) => (i === idx ? { ...r, factor: val } : r));
                          setCmsData({
                            ...cmsData,
                            costEstimator: {
                              ...cmsData.costEstimator,
                              categoryRates: cmsData.costEstimator?.categoryRates || [],
                              termFactors: cmsData.costEstimator?.termFactors || [],
                              volumeTiers: cmsData.costEstimator?.volumeTiers || [],
                              regionFactors: updated,
                            },
                          });
                        };

                        return currentRegions.map((region, rIdx) => (
                          <div key={region.id} style={{ padding: '1rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
                            <strong style={{ display: 'block', fontSize: '0.88rem', color: '#0A0A09', marginBottom: '0.5rem' }}>
                              {region.name}
                            </strong>
                            <div className="cms-field" style={{ margin: 0 }}>
                              <label style={{ fontSize: '0.74rem' }}>Multiplier Factor</label>
                              <input
                                type="number"
                                step="0.01"
                                value={region.factor}
                                onChange={(e) => updateRegion(rIdx, Number(e.target.value))}
                              />
                              <span className="field-hint">e.g. 1.00 = parity, 1.05 = +5% positioning fee</span>
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  SUB-PANE 3: ABOUT US & LEADERSHIP STUDIO
                  ============================================================= */}
              {cmsSubTab === 'about' && (
                <div className="cms-subtab-pane">
                  {/* Hero */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">About Page &bull; Header</div>
                      <h3>About Page Hero &amp; Background Image</h3>
                      <p>Customize the headline and introduction shown at the top of /about.</p>
                    </div>

                    <div className="cms-form-grid single-col">
                      <div className="cms-field">
                        <label>Hero Eyebrow</label>
                        <input
                          type="text"
                          value={cmsData.about?.hero?.eyebrow || 'Corporate Heritage • Leadership • Operating Philosophy'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                hero: { ...cmsData.about?.hero, eyebrow: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Main Headline</label>
                        <input
                          type="text"
                          value={cmsData.about?.hero?.headline || 'About Coast Road Capital'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                hero: { ...cmsData.about?.hero, headline: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Subtitle Description</label>
                        <textarea
                          rows={2}
                          value={cmsData.about?.hero?.subheadline || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                hero: { ...cmsData.about?.hero, subheadline: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <ImageDropzone
                          label="About Hero Background Image (Drag & Drop or Click)"
                          category="hero"
                          value={cmsData.about?.hero?.bgImage || 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922698/coastroadcapital/crc_hero_dsc_0004.jpg'}
                          onChange={(newUrl) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                hero: { ...cmsData.about?.hero, bgImage: newUrl },
                              },
                            })
                          }
                          helperText="Header banner photo for /about. Auto-compressed to WebP."
                        />
                      </div>
                    </div>
                  </div>

                  {/* Our History & Identity Narrative */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">About Page &bull; Section 01</div>
                      <h3>Our History &amp; Identity Narrative</h3>
                      <p>Edit the three foundational storytelling paragraphs regarding railroad heritage.</p>
                    </div>

                    <div className="cms-form-grid single-col">
                      <div className="cms-field">
                        <label>Section Headline</label>
                        <input
                          type="text"
                          value={cmsData.about?.heritage?.headline || 'Our History & Identity'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                heritage: { ...cmsData.about?.heritage, headline: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Paragraph 1: Historic Railroad Inspiration</label>
                        <textarea
                          rows={3}
                          value={cmsData.about?.heritage?.p1 || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                heritage: { ...cmsData.about?.heritage, p1: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Paragraph 2: Visual Identity &amp; Speed Lettering</label>
                        <textarea
                          rows={3}
                          value={cmsData.about?.heritage?.p2 || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                heritage: { ...cmsData.about?.heritage, p2: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Paragraph 3: Modern Freight Mission</label>
                        <textarea
                          rows={3}
                          value={cmsData.about?.heritage?.p3 || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                heritage: { ...cmsData.about?.heritage, p3: e.target.value },
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Leadership & Founder Profile */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">About Page &bull; Leadership</div>
                      <h3>Founder Profile &amp; Executive Perspective</h3>
                      <p>Customize the bio narrative, quote, and photo for Samuel Lowe.</p>
                    </div>

                    <div className="cms-form-grid">
                      <div className="cms-field">
                        <label>Executive Name</label>
                        <input
                          type="text"
                          value={cmsData.about?.leadership?.name || 'Samuel Lowe'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                leadership: { ...cmsData.about?.leadership, name: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Corporate Title / Role</label>
                        <input
                          type="text"
                          value={cmsData.about?.leadership?.role || 'Founder & Principal'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                leadership: { ...cmsData.about?.leadership, role: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Biography Narrative</label>
                        <textarea
                          rows={3}
                          value={cmsData.about?.leadership?.bio || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                leadership: { ...cmsData.about?.leadership, bio: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Executive Leadership Quote</label>
                        <textarea
                          rows={2}
                          value={cmsData.about?.leadership?.quote || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                leadership: { ...cmsData.about?.leadership, quote: e.target.value },
                              },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <ImageDropzone
                          label="Founder Photo / Badge Image (Drag & Drop or Click)"
                          category="leadership"
                          value={cmsData.about?.leadership?.image || 'https://res.cloudinary.com/xnncprxi/image/upload/v1794922674/coastroadcapital/crc_branding_crc-badge.webp'}
                          onChange={(newUrl) =>
                            setCmsData({
                              ...cmsData,
                              about: {
                                ...cmsData.about,
                                leadership: { ...cmsData.about?.leadership, image: newUrl },
                              },
                            })
                          }
                          helperText="Founder portrait or brand badge. Auto-compressed to WebP."
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  SUB-PANE 4: COMPANY VALUES STUDIO (6 PRINCIPLES)
                  ============================================================= */}
              {cmsSubTab === 'values' && (
                <div className="cms-subtab-pane">
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Company Values &bull; Six Core Principles</div>
                      <h3>Operating Principles &amp; Standards</h3>
                      <p>Customize the 6 foundational commitments shown on /company-values.</p>
                    </div>

                    <div className="card-editor-grid">
                      {(cmsData.companyValues?.values || []).map((val, vIdx) => (
                        <div key={val.id || vIdx} className="card-editor-item">
                          <div className="card-editor-header">
                            <span className="card-editor-badge">Principle 0{vIdx + 1}</span>
                            <strong className="card-editor-title">{val.title}</strong>
                          </div>

                          <div className="cms-form-grid single-col">
                            <div className="cms-field">
                              <label>Value Name</label>
                              <input
                                type="text"
                                value={val.title}
                                onChange={(e) => {
                                  const updated = [...(cmsData.companyValues?.values || [])];
                                  updated[vIdx] = { ...updated[vIdx], title: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    companyValues: { ...cmsData.companyValues, values: updated },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Operational Description</label>
                              <textarea
                                rows={3}
                                value={val.text}
                                onChange={(e) => {
                                  const updated = [...(cmsData.companyValues?.values || [])];
                                  updated[vIdx] = { ...updated[vIdx], text: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    companyValues: { ...cmsData.companyValues, values: updated },
                                  });
                                }}
                              />
                            </div>

                            <div className="cms-field">
                              <label>Stat Line / Verification Note</label>
                              <input
                                type="text"
                                value={val.statLine || ''}
                                onChange={(e) => {
                                  const updated = [...(cmsData.companyValues?.values || [])];
                                  updated[vIdx] = { ...updated[vIdx], statLine: e.target.value };
                                  setCmsData({
                                    ...cmsData,
                                    companyValues: { ...cmsData.companyValues, values: updated },
                                  });
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  SUB-PANE 5: CONTACT INFORMATION & RIBBON
                  ============================================================= */}
              {cmsSubTab === 'contact' && (
                <div className="cms-subtab-pane">
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Corporate Info &bull; Contact Details</div>
                      <h3>Official Contact &amp; Office Information</h3>
                      <p>Synced dynamically to header, footer, contact page, and carrier forms.</p>
                    </div>

                    <div className="cms-form-grid">
                      <div className="cms-field">
                        <label>Corporate Legal Name</label>
                        <input
                          type="text"
                          value={cmsData.companyInfo.name || 'Coast Road Capital'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              companyInfo: { ...cmsData.companyInfo, name: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Main Corporate Phone</label>
                        <input
                          type="text"
                          value={cmsData.companyInfo.phone}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              companyInfo: { ...cmsData.companyInfo, phone: e.target.value },
                            })
                          }
                        />
                        <span className="field-hint">e.g. 919-670-7979</span>
                      </div>

                      <div className="cms-field">
                        <label>24/7 Priority Emergency Dispatch Phone</label>
                        <input
                          type="text"
                          value={cmsData.companyInfo.emergencyPhone || '415-890-6644'}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              companyInfo: { ...cmsData.companyInfo, emergencyPhone: e.target.value },
                            })
                          }
                        />
                        <span className="field-hint">e.g. (415) 890-6644 (Shown on top ribbon &amp; book call)</span>
                      </div>

                      <div className="cms-field">
                        <label>Inquiries Email</label>
                        <input
                          type="email"
                          value={cmsData.companyInfo.email}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              companyInfo: { ...cmsData.companyInfo, email: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field full-width">
                        <label>Physical Office Address</label>
                        <input
                          type="text"
                          value={cmsData.companyInfo.address}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              companyInfo: { ...cmsData.companyInfo, address: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Business Operating Hours</label>
                        <input
                          type="text"
                          value={cmsData.companyInfo.hours}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              companyInfo: { ...cmsData.companyInfo, hours: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="cms-field">
                        <label>Google Maps Direction URL</label>
                        <input
                          type="text"
                          value={cmsData.companyInfo.googleMapsUrl}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              companyInfo: { ...cmsData.companyInfo, googleMapsUrl: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Top Announcement Ribbon */}
                  <div className="cms-card">
                    <div className="cms-card-header">
                      <div className="cms-card-tag">Website Header &bull; Banner</div>
                      <h3>Top Announcement Ribbon Bar</h3>
                      <p>Enable/disable the global ribbon at the very top of the public website.</p>
                    </div>

                    <div className="announcement-config-box">
                      <div className="announcement-toggle-row">
                        <strong>Global Announcement Ribbon</strong>
                        <label className="toggle-switch">
                          <input
                            type="checkbox"
                            checked={cmsData.announcement?.active ?? true}
                            onChange={(e) =>
                              setCmsData({
                                ...cmsData,
                                announcement: { ...cmsData.announcement, active: e.target.checked },
                              })
                            }
                          />
                          <span>Visible on public site</span>
                        </label>
                      </div>

                      <div className="announcement-inputs">
                        <input
                          type="text"
                          placeholder="Announcement message..."
                          value={cmsData.announcement?.text || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              announcement: { ...cmsData.announcement, text: e.target.value },
                            })
                          }
                        />
                        <input
                          type="text"
                          placeholder="Link path (e.g. /quote)"
                          value={cmsData.announcement?.link || ''}
                          onChange={(e) =>
                            setCmsData({
                              ...cmsData,
                              announcement: { ...cmsData.announcement, link: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  SUB-PANE: SITE SELECTION & TRACK PLANNER STUDIO
                  ============================================================= */}
              {cmsSubTab === 'siteSelection' && (
                <SiteSelectionCmsEditor cmsData={cmsData} setCmsData={setCmsData} />
              )}

              {/* =============================================================
                  SUB-PANE 6: FAQS MANAGER
                  ============================================================= */}
              {cmsSubTab === 'faqs' && (
                <div className="cms-subtab-pane">
                  <div className="cms-card">
                    <div className="cms-card-header flex-between">
                      <div>
                        <div className="cms-card-tag">FAQ Studio &bull; Knowledge Base</div>
                        <h3>Frequently Asked Questions (FAQ) Manager</h3>
                        <p>Add, edit, or remove questions shown to prospective shippers on the FAQ and About pages.</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowAddFaq(true)}
                        className="btn-add-faq"
                      >
                        <Plus size={14} />
                        <span>Add New Question</span>
                      </button>
                    </div>

                    {/* Add FAQ Form Modal */}
                    {showAddFaq && (
                      <div className="add-faq-box">
                        <h4>New FAQ Entry</h4>
                        <input
                          type="text"
                          placeholder="Question title (e.g. What are typical lease term lengths?)..."
                          value={newFaqQ}
                          onChange={(e) => setNewFaqQ(e.target.value)}
                          className="faq-q-input"
                        />
                        <textarea
                          rows={3}
                          placeholder="Comprehensive answer explanation..."
                          value={newFaqA}
                          onChange={(e) => setNewFaqA(e.target.value)}
                          className="faq-a-input"
                        />
                        <div className="faq-action-row">
                          <button type="button" onClick={handleAddFaq} className="btn-save-faq">
                            Add Question
                          </button>
                          <button type="button" onClick={() => setShowAddFaq(false)} className="btn-cancel-faq">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="faq-admin-list">
                      {(cmsData.faqs || []).map((faq, fIdx) => (
                        <div key={faq.id || fIdx} className="faq-admin-item">
                          <div className="faq-item-top">
                            <input
                              type="text"
                              value={faq.q}
                              onChange={(e) => {
                                const updated = [...(cmsData.faqs || [])];
                                updated[fIdx] = { ...updated[fIdx], q: e.target.value };
                                setCmsData({ ...cmsData, faqs: updated });
                              }}
                              className="faq-q-editable"
                            />
                            <button
                              type="button"
                              onClick={() => handleDeleteFaq(faq.id)}
                              className="btn-delete-faq"
                              title="Delete this question"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <textarea
                            rows={3}
                            value={faq.a}
                            onChange={(e) => {
                              const updated = [...(cmsData.faqs || [])];
                              updated[fIdx] = { ...updated[fIdx], a: e.target.value };
                              setCmsData({ ...cmsData, faqs: updated });
                            }}
                            className="faq-a-editable"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 5: MEDIA ASSET LIBRARY
              ================================================================= */}
          {activeTab === 'media' && cmsData && (
            <div className="tab-container">
              {/* Direct Drag & Drop Auto-Compress Uploader */}
              <div className="cms-card">
                <div className="cms-card-header">
                  <div className="cms-card-tag">Instant Drag &amp; Drop</div>
                  <h3>Upload &amp; Auto-Compress Media Asset</h3>
                  <p>Drop any high-resolution JPG/PNG/WebP image here. The backend automatically compresses it to high-performance WebP and registers it in your library.</p>
                </div>
                <ImageDropzone
                  onChange={async () => {
                    const fresh = await fetchCmsContentApi();
                    if (fresh) setCmsData(fresh);
                    refreshCms();
                  }}
                  helperText="Drop an image here to upload and compress directly to WebP. No manual path typing required."
                />
              </div>

              {/* Register Media Asset Form */}
              <div className="cms-card">
                <div className="cms-card-header">
                  <h3>Manual Asset Registration</h3>
                  <p>Or manually register existing image file paths to make them easily accessible and copyable for website pages.</p>
                </div>

                <form onSubmit={handleAddMedia} className="media-register-form">
                  <div className="cms-field" style={{ flex: 1, minWidth: '220px' }}>
                    <label>Asset Title</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Modern Centerbeam Flatcar"
                      value={newMediaTitle}
                      onChange={(e) => setNewMediaTitle(e.target.value)}
                    />
                  </div>

                  <div className="cms-field" style={{ flex: 1, minWidth: '240px' }}>
                    <label>Relative URL or Image Path</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. https://res.cloudinary.com/xnncprxi/image/upload/v1794922684/coastroadcapital/crc_equipment_category-boxcars.webp"
                      value={newMediaUrl}
                      onChange={(e) => setNewMediaUrl(e.target.value)}
                    />
                  </div>

                  <div className="cms-field" style={{ minWidth: '160px' }}>
                    <label>Category</label>
                    <select
                      value={newMediaCat}
                      onChange={(e) => setNewMediaCat(e.target.value)}
                    >
                      <option value="equipment">Railcar Equipment</option>
                      <option value="branding">Brand &amp; Logos</option>
                      <option value="services">Services &amp; Track</option>
                    </select>
                  </div>

                  <button type="submit" className="btn-register-media">
                    <Plus size={15} />
                    <span>Register Asset</span>
                  </button>
                </form>

                {mediaAddSuccess && (
                  <div className="admin-alert-banner success" style={{ marginTop: '1rem' }}>
                    <CheckCircle2 size={16} />
                    <span>Asset registered successfully!</span>
                  </div>
                )}
              </div>

              {/* Media Visual Grid */}
              <div className="media-grid">
                {(cmsData.media || []).map((m) => (
                  <div key={m.id} className="media-card">
                    <div className="media-thumb-wrap">
                      <img
                        src={m.url}
                        alt={m.title}
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <div className="media-card-body">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="media-cat-tag">{m.category || 'Asset'}</span>
                        {m.url.startsWith('/uploads/') && (
                          <span style={{ fontSize: '0.62rem', background: '#AA2E1F', color: '#FFF', padding: '0.1rem 0.35rem', borderRadius: '3px', fontWeight: 700 }}>
                            WEBP
                          </span>
                        )}
                      </div>
                      <strong className="media-title">{m.title}</strong>
                      <code className="media-path">{m.url}</code>

                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.6rem' }}>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(m.url)}
                          className={`btn-copy-path ${copiedUrl === m.url ? 'copied' : ''}`}
                          style={{ flex: 1 }}
                        >
                          {copiedUrl === m.url ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copiedUrl === m.url ? 'Copied!' : 'Copy Path'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMedia(m.id)}
                          style={{
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            color: '#EF4444',
                            borderRadius: '6px',
                            padding: '0 0.6rem',
                            cursor: 'pointer',
                          }}
                          title="Delete asset from library"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 6: EXECUTIVE OVERVIEW & METRICS
              ================================================================= */}
          {activeTab === 'overview' && (
            <div className="tab-container">
              {/* 3 Metric Cards */}
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-header">
                    <span className="kpi-label">Quote Requests</span>
                    <FileText size={18} className="kpi-icon red" />
                  </div>
                  <div className="kpi-number">{stats?.summary.totalInquiries ?? inquiries.length ?? 0}</div>
                  <div className="kpi-sub">
                    <span className="kpi-badge red">{stats?.summary.newInquiries ?? 0} New</span>
                    <span>{stats?.summary.reviewingInquiries ?? 0} in review</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-header">
                    <span className="kpi-label">Consultations</span>
                    <Calendar size={18} className="kpi-icon amber" />
                  </div>
                  <div className="kpi-number">{stats?.summary.totalBookings ?? bookings.length ?? 0}</div>
                  <div className="kpi-sub">
                    <span className="kpi-badge amber">{stats?.summary.pendingBookings ?? 0} Pending</span>
                    <span>Scheduled reviews</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-header">
                    <span className="kpi-label">Estimator Runs</span>
                    <Calculator size={18} className="kpi-icon green" />
                  </div>
                  <div className="kpi-number">{stats?.summary.totalEstimates ?? estimates.length ?? 0}</div>
                  <div className="kpi-sub">
                    <span className="kpi-badge green">{stats?.summary.totalEstimatedCars ?? 0} Total Cars</span>
                    <span>Indicative pricing runs</span>
                  </div>
                </div>
              </div>

              {/* 2-Column Split: Equipment Demand + Activity Log */}
              <div className="overview-split-grid">
                <div className="cms-card">
                  <div className="cms-card-header">
                    <h3>Equipment Class Sourcing Demand</h3>
                    <p>Breakdown of equipment requests submitted by commercial shippers.</p>
                  </div>

                  {((stats?.summary.totalInquiries ?? inquiries.length ?? 0) === 0) ? (
                    <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                      <Train size={32} style={{ color: '#475569', margin: '0 auto 0.75rem auto', display: 'block' }} />
                      <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.88rem', fontWeight: 600, color: '#CBD5E1' }}>
                        No equipment requests received yet
                      </p>
                      <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                        Inbound quote requests from the public website will populate demand distribution in real time.
                      </span>
                    </div>
                  ) : (
                    <div className="demand-bars-list">
                      {(() => {
                        const total = stats?.summary.totalInquiries || inquiries.length || 1;
                        const categories = [
                          'Boxcars',
                          'Covered Hoppers',
                          'Open-Top Hoppers',
                          'Gondolas',
                          'Centerbeams',
                          'Bulkhead Flatcars',
                          'Tank Cars',
                        ];
                        return categories.map((name, i) => {
                          const count = stats?.categoryDemand?.[name] || 0;
                          const pct = Math.round((count / total) * 100);
                          return (
                            <div key={i} className="demand-bar-item">
                              <div className="demand-info">
                                <span>{name}</span>
                                <strong>{count} {count === 1 ? 'request' : 'requests'} ({pct}%)</strong>
                              </div>
                              <div className="bar-track">
                                <div
                                  className="bar-fill"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: pct > 0 ? '#AA2E1F' : '#334155',
                                  }}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>

                <div className="cms-card">
                  <div className="cms-card-header">
                    <h3>Recent Commercial Inbound Activity</h3>
                    <p>Latest inquiries and scheduled consultation calls.</p>
                  </div>
                  <div className="activity-list">
                    {(stats?.recentActivity || []).length === 0 ? (
                      <p className="no-activity">No recent activity logged yet.</p>
                    ) : (
                      (stats?.recentActivity || []).map((act, idx) => (
                        <div key={idx} className="activity-item">
                          <div className={`activity-icon-wrap ${act.type}`}>
                            {act.type === 'inquiry' ? <FileText size={15} /> : <Calendar size={15} />}
                          </div>
                          <div className="activity-details">
                            <strong>{act.title}</strong>
                            <span>{act.subtitle}</span>
                          </div>
                          <div className="activity-meta">
                            <span className={`status-pill-small ${act.status}`}>{act.status}</span>
                            <span className="activity-time">{new Date(act.time).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
