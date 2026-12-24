import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkForAppUpdates,
  compareSemver,
  loadAutoCheckEnabled,
  saveAutoCheckEnabled,
} from '../utils/updater';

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

describe('Auto-Update Checker', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('compares semantic versions accurately', () => {
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', 'v1.0.1')).toBe(-1);
    expect(compareSemver('1.0.0', '1.2.0')).toBe(-1);
    expect(compareSemver('2.0.0', '1.9.9')).toBe(1);
  });

  it('persists auto-check toggle preference (default enabled)', () => {
    expect(loadAutoCheckEnabled()).toBe(true);
    saveAutoCheckEnabled(false);
    expect(loadAutoCheckEnabled()).toBe(false);
    saveAutoCheckEnabled(true);
    expect(loadAutoCheckEnabled()).toBe(true);
  });

  it('detects newer GitHub release and extracts Setup & Portable assets', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v1.1.0',
          name: 'QR Studio Pro v1.1.0 (NTQ TECH)',
          body: 'Nâng cấp giao diện và tự động cập nhật.',
          html_url: 'https://github.com/ntq-tech-95/qr-studio-pro/releases/tag/v1.1.0',
          published_at: '2026-12-25T00:00:00Z',
          assets: [
            {
              name: 'QR-Studio-Pro-1.1.0-Setup-x64.exe',
              browser_download_url:
                'https://github.com/ntq-tech-95/qr-studio-pro/releases/download/v1.1.0/QR-Studio-Pro-1.1.0-Setup-x64.exe',
            },
            {
              name: 'QR-Studio-Pro-1.1.0-Portable-x64.exe',
              browser_download_url:
                'https://github.com/ntq-tech-95/qr-studio-pro/releases/download/v1.1.0/QR-Studio-Pro-1.1.0-Portable-x64.exe',
            },
          ],
        }),
      })
    );

    const res = await checkForAppUpdates('1.0.0');
    expect(res.status).toBe('update-available');
    expect(res.latestVersion).toBe('1.1.0');
    expect(res.setupDownloadUrl).toContain('Setup-x64.exe');
    expect(res.portableDownloadUrl).toContain('Portable-x64.exe');
  });

  it('reports up-to-date when current version matches latest release', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v1.0.0',
          name: 'QR Studio Pro v1.0.0',
          assets: [],
        }),
      })
    );

    const res = await checkForAppUpdates('1.0.0');
    expect(res.status).toBe('up-to-date');
    expect(res.latestVersion).toBe('1.0.0');
  });
});
