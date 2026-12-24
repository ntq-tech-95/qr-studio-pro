import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_AUTHOR,
  assessUrlSafety,
  detectSensitiveQRData,
  loadLegalConsent,
  revokeLegalConsent,
  saveLegalConsent,
} from '../utils/compliance';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Legal Compliance & URL Safety', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('exposes official author NTQ TECH and persists legal consent', () => {
    expect(APP_AUTHOR).toBe('NTQ TECH');
    expect(loadLegalConsent()).toBeNull();

    const saved = saveLegalConsent();
    expect(saved.accepted).toBe(true);
    expect(loadLegalConsent()?.version).toBe(saved.version);

    revokeLegalConsent();
    expect(loadLegalConsent()).toBeNull();
  });

  it('marks standard HTTPS URLs as safe', () => {
    const report = assessUrlSafety('https://thpt-nguyen-du.edu.vn/thong-bao');
    expect(report.allowed).toBe(true);
    expect(report.level).toBe('safe');
    expect(report.warnings).toHaveLength(0);
  });

  it('blocks dangerous executable or local file schemes', () => {
    expect(assessUrlSafety('javascript:alert(1)').allowed).toBe(false);
    expect(assessUrlSafety('file:///C:/Windows/System32/cmd.exe').allowed).toBe(false);
    expect(assessUrlSafety('data:text/html,<script>alert(1)</script>').allowed).toBe(false);
  });

  it('flags HTTP, IP addresses, shorteners, punycode, and executable downloads with caution', () => {
    const httpIp = assessUrlSafety('http://192.168.1.50/setup.exe');
    expect(httpIp.allowed).toBe(true);
    expect(httpIp.level).toBe('caution');
    expect(httpIp.warnings.length).toBeGreaterThanOrEqual(3);

    const shortener = assessUrlSafety('https://bit.ly/3abcXYZ');
    expect(shortener.level).toBe('caution');

    const punycode = assessUrlSafety('https://xn--vietcmbank-84a.com/login');
    expect(punycode.level).toBe('caution');
  });

  it('detects sensitive personal data under Decree 13/2023/ND-CP', () => {
    expect(detectSensitiveQRData('wifi', 'WIFI:T:WPA;S:Office;P:Secret123;;').isSensitive).toBe(true);
    expect(detectSensitiveQRData('vcard', 'BEGIN:VCARD\nFN:An\nEND:VCARD').isSensitive).toBe(true);
    expect(detectSensitiveQRData('text', 'CCCD: 001099012345 - 0912345678').reasons.length).toBeGreaterThanOrEqual(2);
    expect(detectSensitiveQRData('url', 'https://example.com').isSensitive).toBe(false);
  });
});
