import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_QR_STYLE } from '../types/qr';
import {
  deleteStyleTemplate,
  loadStyleTemplates,
  saveStyleTemplate,
} from '../utils/styleTemplates';
import { applyThemeMode, loadThemeMode } from '../utils/theme';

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

describe('Style Templates & Theme Mode', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('saves, reloads, and deletes custom style templates', () => {
    const list1 = saveStyleTemplate('Mẫu NTQ TECH', {
      ...DEFAULT_QR_STYLE,
      fgColor: '#4f46e5',
      frameStyle: 'badge-bottom',
      frameText: 'NTQ TECH',
    });
    expect(list1).toHaveLength(1);
    expect(loadStyleTemplates()[0].name).toBe('Mẫu NTQ TECH');

    const list2 = deleteStyleTemplate(list1[0].id);
    expect(list2).toHaveLength(0);
  });

  it('persists Light / Dark theme mode and toggles html.dark class', () => {
    expect(loadThemeMode()).toBe('light');
    applyThemeMode('dark');
    expect(loadThemeMode()).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    applyThemeMode('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
