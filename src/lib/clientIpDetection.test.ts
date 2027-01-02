import { describe, expect, it } from 'vitest';
import { detectedLocation, trustedClientIp } from '../../supabase/functions/detect-client-currency/rules';

describe('IP-detected currency', () => {
  it.each([['SG', 'SGD'], ['US', 'USD'], ['GB', 'GBP'], ['FR', 'EUR'], ['CH', 'CHF'], ['AE', 'AED']])('maps %s to %s', (country, currency) => {
    expect(detectedLocation(country)).toEqual({ country, currency });
  });
  it('leaves unknown locations unavailable, never defaults to EUR', () => {
    expect(detectedLocation('ZZ')).toBeNull();
    expect(detectedLocation(undefined)).toBeNull();
  });
});

describe('trusted visitor address', () => {
  const h = (values: Record<string, string>) => new Headers(values);
  it('uses the address recorded by the platform edge', () => {
    expect(trustedClientIp(h({ 'cf-connecting-ip': '81.85.115.96', 'x-forwarded-for': '81.85.115.96,81.85.115.96, 3.2.48.215' }))).toBe('81.85.115.96');
    expect(trustedClientIp(h({ 'cf-connecting-ip': '2A01:4F8::1', 'x-forwarded-for': '2a01:4f8::1' }))).toBe('2a01:4f8::1');
  });
  it('never follows a forwarded address the edge did not record', () => {
    expect(trustedClientIp(h({ 'x-forwarded-for': '8.8.8.8' }))).toBeNull();
    expect(trustedClientIp(h({ 'cf-connecting-ip': '81.85.115.96', 'x-forwarded-for': '8.8.8.8, 81.85.115.96' }))).toBeNull();
    expect(trustedClientIp(h({ 'cf-connecting-ip': '81.85.115.96' }))).toBeNull();
    expect(trustedClientIp(h({ 'true-client-ip': '8.8.8.8', 'x-real-ip': '8.8.8.8' }))).toBeNull();
  });
  it('refuses private, malformed and path-like values', () => {
    for (const ip of ['10.0.0.1', '127.0.0.1', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', '999.1.1.1', '8.8.8.8/json', 'abc']) {
      expect(trustedClientIp(h({ 'cf-connecting-ip': ip, 'x-forwarded-for': ip }))).toBeNull();
    }
  });
});
