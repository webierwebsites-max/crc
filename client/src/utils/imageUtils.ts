/**
 * Optimizes Cloudinary asset URLs for fast Core Web Vitals (LCP & bandwidth savings)
 * using automatic format negotiation (AVIF/WebP via f_auto), quality compression (q_auto),
 * and capped responsive display width (w_...,c_limit).
 */
export function optimizeImageUrl(url?: string, maxWidth = 1000): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com/') || !url.includes('/image/upload/')) {
    return url;
  }
  if (url.includes('/f_auto') || url.includes('/q_auto')) {
    return url;
  }
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${maxWidth},c_limit/`);
}

export function getCloudinarySrcSet(url?: string, widths: number[] = [640, 1024, 1600]): string | undefined {
  if (!url || !url.includes('res.cloudinary.com/') || !url.includes('/image/upload/')) {
    return undefined;
  }
  return widths.map((w) => `${optimizeImageUrl(url, w)} ${w}w`).join(', ');
}
