import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createHistoryEntry,
  formatDateTimeVN,
  loadHistorySync,
  persistHistory,
} from '../utils/historyStore';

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

describe('History Store', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('creates, persists, and reloads history entries', () => {
    const entry = createHistoryEntry({
      mode: 'generated',
      category: 'url',
      label: 'Trang chủ',
      content: 'https://example.com',
      source: 'Xuất PNG',
    });

    persistHistory([entry]);
    const loaded = loadHistorySync();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].label).toBe('Trang chủ');
    expect(loaded[0].content).toBe('https://example.com');
  });

  it('formats Vietnamese date-time strings', () => {
    const formatted = formatDateTimeVN('2026-12-24T13:30:00.000Z');
    expect(formatted).toMatch(/\d{2}\/\d{2}\/2026/);
  });
});
