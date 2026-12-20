import { describe, expect, it } from 'vitest';
import { checkGoogleMapsUrl } from '@/lib/validations/maps';

describe('checkGoogleMapsUrl', () => {
  it.each([
    'https://maps.app.goo.gl/AbCdEf123456',
    'https://goo.gl/maps/AbCdEf123456',
    'https://www.google.com/maps/place/Kochi/@9.9312,76.2673,12z',
    'https://google.com/maps?q=9.9312,76.2673',
    'https://www.google.co.in/maps/place/Mumbai',
    'https://maps.google.com/?q=Chennai',
    'https://www.google.com/maps/search/?api=1&query=12.97,77.59',
    '  https://maps.app.goo.gl/AbCdEf123456  ',
  ])('accepts %j', (u) => {
    expect(checkGoogleMapsUrl(u).ok).toBe(true);
  });

  it('returns the URL trimmed but otherwise byte-for-byte unchanged', () => {
    const original = 'https://www.google.com/maps/place/Kochi/@9.9312,76.2673,12z/data=!4m6!3m5';
    const r = checkGoogleMapsUrl(`  ${original}\n`);
    expect(r).toEqual({ ok: true, url: original });
  });

  it.each([
    ['', 'empty'],
    ['not a url', 'garbage'],
    ['http://maps.app.goo.gl/abc', 'plain http'],
    ['https://maps.app.goo.gl/', 'short link without id'],
    ['https://evil.com/maps/place/x', 'other domain with /maps path'],
    ['https://google.com.evil.com/maps/x', 'lookalike domain'],
    ['https://maps.google.com.evil.com/x', 'lookalike subdomain'],
    ['https://www.google.com/search?q=maps', 'google but not maps'],
    ['https://user:pass@www.google.com/maps/x', 'credentials in URL'],
    ['javascript:alert(1)', 'javascript scheme'],
    ['https://goo.gl/other/abc', 'goo.gl non-maps'],
    ['https://notgoogle.com/maps', 'not google'],
    ['https://www.openstreetmap.org/#map=10/12/77', 'other map provider'],
  ])('rejects %j (%s)', (u) => {
    expect(checkGoogleMapsUrl(u).ok).toBe(false);
  });
});
