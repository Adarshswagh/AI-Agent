export function detectDeviceType(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet';
  }
  if (
    /Mobile|iP(hone|od)|Android|BlackBerry|IEMobile|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/i.test(
      ua
    )
  ) {
    return 'mobile';
  }
  return 'desktop';
}

export function detectBrowser(): string {
  if (typeof window === 'undefined') return 'Unknown';
  const ua = navigator.userAgent;
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Chrome/')) return 'Chrome';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  if (ua.includes('OPR/') || ua.includes('Opera/')) return 'Opera';
  return 'Other';
}

export function detectOS(): string {
  if (typeof window === 'undefined') return 'Unknown';
  const ua = navigator.userAgent;
  if (ua.includes('Win')) return 'Windows';
  if (ua.includes('Mac')) return 'macOS';
  if (ua.includes('Linux')) return 'Linux';
  if (ua.includes('Android')) return 'Android';
  if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
  return 'Other';
}

export function parseUtmParams(): { source?: string; medium?: string; campaign?: string } {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      source: params.get('utm_source') || undefined,
      medium: params.get('utm_medium') || undefined,
      campaign: params.get('utm_campaign') || undefined,
    };
  } catch {
    return {};
  }
}

export function detectTrafficSource(referrer: string): string {
  if (!referrer) return 'direct';
  try {
    const refUrl = new URL(referrer);
    const host = refUrl.hostname.toLowerCase();
    if (host.includes('google')) return 'google';
    if (host.includes('bing')) return 'bing';
    if (host.includes('yahoo')) return 'yahoo';
    if (host.includes('linkedin')) return 'linkedin';
    if (host.includes('twitter') || host.includes('t.co') || host.includes('x.com')) return 'twitter';
    if (host.includes('facebook') || host.includes('fb.com')) return 'facebook';
    if (host.includes('instagram')) return 'instagram';
    if (host.includes('youtube')) return 'youtube';
    if (host.includes('reddit')) return 'reddit';
    return host;
  } catch {
    return 'referral';
  }
}

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'wp_' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
}

export function detectTimezone(): string | undefined {
  if (typeof Intl === 'undefined' || !Intl.DateTimeFormat) return undefined;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function describeElement(el: HTMLElement | null): { tag: string; label: string; selector: string } {
  if (!el) return { tag: 'unknown', label: '', selector: '' };
  const tag = (el.tagName || 'unknown').toLowerCase();
  const trackAttr = el.getAttribute('data-wp-track');
  const ariaLabel = el.getAttribute('aria-label');
  const inputVal =
    el instanceof HTMLInputElement && (el.type === 'submit' || el.type === 'button') ? el.value : '';
  const text = (trackAttr || ariaLabel || el.innerText || inputVal || el.getAttribute('title') || '')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 80);

  let selector = tag;
  if (el.id) {
    selector += `#${el.id.substring(0, 40)}`;
  } else if (typeof el.className === 'string' && el.className.trim()) {
    const firstClasses = el.className
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .join('.');
    if (firstClasses) selector += `.${firstClasses.substring(0, 60)}`;
  }

  return { tag, label: text || selector, selector: selector.substring(0, 120) };
}

