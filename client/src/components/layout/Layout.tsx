import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Header } from '../common/Header';
import { Footer } from '../common/Footer';
import { ROUTE_SEO_META } from '../../data/seoMetadata';

interface LayoutProps {
  children: React.ReactNode;
}

const upsertMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
  let tag = document.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
};

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { pathname, hash } = useLocation();

  // Restore standard browser scrolling without artificial inertia
  useEffect(() => {
    if (hash) {
      const timer = setTimeout(() => {
        const target = document.querySelector(hash);
        if (target) {
          const headerOffset = 110;
          const elementPosition = target.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
          window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth',
          });
        }
      }, 60);
      return () => clearTimeout(timer);
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname, hash]);

  // Synchronize title, meta description, keywords, robots, Open Graph, canonical, and Breadcrumb JSON-LD per route
  useEffect(() => {
    const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    const routeMeta = ROUTE_SEO_META[cleanPath];
    const isUnknown = !routeMeta;
    const meta = routeMeta || {
      title: 'Page Not Found | Coast Road Capital',
      description: 'Coast Road Capital — North American railcar leasing, fleet sourcing, and industrial rail site selection.',
      keywords: 'Coast Road Capital, freight railcar leasing, rail site selection',
      canonicalPath: cleanPath,
      noindex: true,
      breadcrumbName: 'Page Not Found',
      schemaType: 'WebPage' as const,
    };

    const origin =
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      !window.location.hostname.endsWith('.vercel.app') &&
      window.location.hostname !== 'localhost'
        ? window.location.origin
        : 'https://crcrailsolutions.com';

    const targetPath = meta.canonicalPath || cleanPath || '/';
    const canonicalUrl = `${origin}${targetPath === '/' ? '/' : targetPath}`;

    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'keywords', meta.keywords);

    const robotsValue =
      meta.noindex || isUnknown
        ? 'noindex, nofollow'
        : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
    upsertMetaTag('name', 'robots', robotsValue);
    upsertMetaTag('name', 'googlebot', robotsValue);
    upsertMetaTag('name', 'bingbot', robotsValue);

    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('name', 'twitter:title', meta.title);
    upsertMetaTag('name', 'twitter:description', meta.description);

    const upsertHreflang = (lang: string, href: string) => {
      let link = document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`);
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'alternate');
        link.setAttribute('hreflang', lang);
        document.head.appendChild(link);
      }
      link.setAttribute('href', href);
    };
    upsertHreflang('en-us', canonicalUrl);
    upsertHreflang('x-default', canonicalUrl);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    // Dynamic Route Breadcrumb & WebPage Structured Data
    const ldId = 'crc-route-ld';
    let ldScript = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!meta.noindex && !isUnknown) {
      if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.id = ldId;
        ldScript.type = 'application/ld+json';
        document.head.appendChild(ldScript);
      }
      const breadcrumbs = [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        ...(targetPath !== '/'
          ? [{ '@type': 'ListItem', position: 2, name: meta.breadcrumbName || meta.title, item: canonicalUrl }]
          : []),
      ];

      ldScript.text = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': meta.schemaType || 'WebPage',
            '@id': `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: meta.title,
            description: meta.description,
            inLanguage: 'en-US',
            isPartOf: { '@id': `${origin}/#website` },
            ...(meta.schemaType === 'SoftwareApplication'
              ? { applicationCategory: 'BusinessApplication', operatingSystem: 'Web' }
              : {}),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: breadcrumbs,
          },
        ],
      });
    } else if (ldScript) {
      ldScript.remove();
    }
  }, [pathname]);

  // Isolate Admin Portal: Do NOT render public header (with announcement bar) or footer
  const isAdminRoute =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/portal' ||
    pathname.startsWith('/portal/') ||
    pathname === '/cms' ||
    pathname.startsWith('/cms/');

  if (isAdminRoute) {
    return <main style={{ minHeight: '100vh', width: '100%', margin: 0, padding: 0 }}>{children}</main>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ flex: 1 }}>{children}</main>
      <Footer />
    </div>
  );
};
