/**
 * Google Maps link validation. We never build or rewrite URLs — we only decide whether the text the
 * user pasted is a genuine Google Maps link, and store it exactly as entered (trimmed).
 *
 * Accepted:
 *   https://maps.app.goo.gl/<id>              (Share → Copy link on mobile)
 *   https://goo.gl/maps/<id>                  (legacy short links)
 *   https://www.google.com/maps/...           (and google.co.in, google.co.uk … any google ccTLD/gTLD)
 *   https://maps.google.com/...               (and maps.google.<tld>)
 */
const GOOGLE_HOST = /^(?:www\.)?google\.(?:com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/i;
const MAPS_SUBDOMAIN = /^maps\.google\.(?:com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/i;

export type MapsUrlCheck = { ok: true; url: string } | { ok: false; reason: string };

export function checkGoogleMapsUrl(raw: string): MapsUrlCheck {
  const input = raw.trim();
  if (!input) return { ok: false, reason: 'Enter a Google Maps link' };
  if (input.length > 2048) return { ok: false, reason: 'That link is too long' };
  let u: URL;
  try {
    u = new URL(input);
  } catch {
    return { ok: false, reason: 'That is not a valid link' };
  }
  if (u.protocol !== 'https:') return { ok: false, reason: 'The link must start with https://' };
  if (u.username || u.password) return { ok: false, reason: 'That is not a valid Google Maps link' };
  const host = u.hostname.toLowerCase();
  const path = u.pathname;

  if (host === 'maps.app.goo.gl') {
    return path.length > 1 ? { ok: true, url: input } : { ok: false, reason: 'This Google Maps short link is incomplete' };
  }
  if (host === 'goo.gl' && /^\/maps(\/|$)/i.test(path)) return { ok: true, url: input };
  if (MAPS_SUBDOMAIN.test(host)) return { ok: true, url: input };
  if (GOOGLE_HOST.test(host) && /^\/maps(\/|$)/i.test(path)) return { ok: true, url: input };
  return { ok: false, reason: 'Enter a Google Maps link (e.g. from Share → Copy link in Google Maps)' };
}

export function isGoogleMapsUrl(raw: string): boolean {
  return checkGoogleMapsUrl(raw).ok;
}
