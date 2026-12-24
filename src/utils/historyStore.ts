import * as XLSX from 'xlsx';
import type { HistoryItem } from '../types/qr';
import { CATEGORY_LABELS } from './qrPayload';
import { triggerBrowserDownload } from './batchExport';

const STORAGE_KEY = 'qr_studio_pro_history_v1';
const MAX_HISTORY_ITEMS = 500;

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      platform: string;
      openExternal: (url: string) => Promise<void>;
      loadHistory: () => Promise<HistoryItem[] | null>;
      saveHistory: (items: HistoryItem[]) => Promise<boolean>;
      downloadAndInstallUpdate?: (
        url: string,
        filename: string
      ) => Promise<{ ok: boolean; path?: string; error?: string }>;
      onUpdateProgress?: (
        cb: (info: { percent: number; downloadedBytes: number; totalBytes: number }) => void
      ) => () => void;
    };
  }
}

export function loadHistorySync(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadHistoryAsync(): Promise<HistoryItem[]> {
  if (window.electronAPI?.loadHistory) {
    try {
      const disk = await window.electronAPI.loadHistory();
      if (Array.isArray(disk) && disk.length > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(disk));
        return disk;
      }
    } catch {
      // fallback to localStorage
    }
  }
  return loadHistorySync();
}

export function persistHistory(items: HistoryItem[]): void {
  const trimmed = items.slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota errors
  }
  if (window.electronAPI?.saveHistory) {
    window.electronAPI.saveHistory(trimmed).catch(() => {});
  }
}

export function createHistoryEntry(
  partial: Omit<HistoryItem, 'id' | 'createdAt'>
): HistoryItem {
  return {
    ...partial,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
}

export function formatDateTimeVN(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function exportHistoryToExcel(items: HistoryItem[]): void {
  const rows = items.map((it, idx) => ({
    STT: idx + 1,
    Che_Do: it.mode === 'generated' ? 'Đã tạo' : 'Đã quét',
    Phan_Loai: CATEGORY_LABELS[it.category] || it.category,
    Tieu_De: it.label,
    Noi_Dung_QR: it.content,
    Nguon: it.source || '',
    Thoi_Gian: formatDateTimeVN(it.createdAt),
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 12 },
    { wch: 20 },
    { wch: 30 },
    { wch: 56 },
    { wch: 16 },
    { wch: 22 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'LichSuQR');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `LichSu_QR_${stamp}.xlsx`);
}

function escapeCsvCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function exportHistoryToCsv(items: HistoryItem[]): void {
  const header = ['STT', 'Chế độ', 'Phân loại', 'Tiêu đề', 'Nội dung QR', 'Nguồn', 'Thời gian'];
  const lines = [header.map(escapeCsvCell).join(',')];

  items.forEach((it, idx) => {
    lines.push(
      [
        String(idx + 1),
        it.mode === 'generated' ? 'Đã tạo' : 'Đã quét',
        CATEGORY_LABELS[it.category] || it.category,
        it.label,
        it.content,
        it.source || '',
        formatDateTimeVN(it.createdAt),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  // Add UTF-8 BOM so Microsoft Excel displays Vietnamese characters cleanly
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerBrowserDownload(blob, `LichSu_QR_${stamp}.csv`);
}
