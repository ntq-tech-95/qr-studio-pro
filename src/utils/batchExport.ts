import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type { BatchRow, QRStyleConfig } from '../types/qr';
import { renderQRToBlob, renderQRToCanvas, renderQRToSVG } from './qrRenderer';

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Parse an uploaded .xlsx, .xls, or .csv file into headers and stringified rows.
 */
export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheet> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    return { headers: [], rows: [] };
  }
  const sheet = workbook.Sheets[firstSheet];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (rawMatrix.length === 0) {
    return { headers: [], rows: [] };
  }

  const headerRow = rawMatrix[0].map((cell, idx) => {
    const s = String(cell ?? '').trim();
    return s || `Cột ${idx + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < rawMatrix.length; i++) {
    const line = rawMatrix[i];
    if (!line || line.every((c) => String(c ?? '').trim() === '')) continue;
    const obj: Record<string, string> = {};
    headerRow.forEach((h, idx) => {
      obj[h] = String(line[idx] ?? '').trim();
    });
    rows.push(obj);
  }

  return { headers: headerRow, rows };
}

/**
 * Download a ready-to-use Excel template for general batch QR generation.
 */
export function downloadBatchTemplate(): void {
  const sampleData = [
    {
      Noi_Dung_QR: 'https://thpt-nguyen-du.edu.vn/hoc-sinh/HS001',
      Nhan_Hien_Thi: 'Nguyễn Văn An - 12A1',
      Ten_File: 'HS001_NguyenVanAn',
    },
    {
      Noi_Dung_QR: 'https://thpt-nguyen-du.edu.vn/hoc-sinh/HS002',
      Nhan_Hien_Thi: 'Trần Thị Bình - 12A1',
      Ten_File: 'HS002_TranThiBinh',
    },
    {
      Noi_Dung_QR: 'TB-MAYCHIEU-P201 | Phòng Tin Học 1',
      Nhan_Hien_Thi: 'Máy chiếu P.201',
      Ten_File: 'TB_MayChieu_P201',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  ws['!cols'] = [{ wch: 46 }, { wch: 28 }, { wch: 24 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DanhSachQR');
  XLSX.writeFile(wb, 'Mau_Tao_QR_Hang_Loat.xlsx');
}

/**
 * Download a ready-to-use Excel template for Batch VietQR (tuition, class fund, invoices).
 */
export function downloadVietQRBatchTemplate(): void {
  const sampleData = [
    {
      Ho_Ten_Nhan: 'Nguyễn Văn An - 12A1',
      So_Tien: 250000,
      Noi_Dung_CK: 'Dong quy lop 12A1 Nguyen Van An',
      Ten_File: 'VietQR_01_NguyenVanAn',
    },
    {
      Ho_Ten_Nhan: 'Trần Thị Bình - 12A1',
      So_Tien: 250000,
      Noi_Dung_CK: 'Dong quy lop 12A1 Tran Thi Binh',
      Ten_File: 'VietQR_02_TranThiBinh',
    },
    {
      Ho_Ten_Nhan: 'Lê Hoàng Cường - 12A1',
      So_Tien: 300000,
      Noi_Dung_CK: 'Dong quy lop va tai lieu Le Hoang Cuong',
      Ten_File: 'VietQR_03_LeHoangCuong',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  ws['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 42 }, { wch: 26 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DanhSachVietQR');
  XLSX.writeFile(wb, 'Mau_VietQR_Hang_Loat.xlsx');
}

function sanitizeFilename(name: string, fallbackIndex: number): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return cleaned || `QR_${String(fallbackIndex + 1).padStart(3, '0')}`;
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Export batch QR codes to a single ZIP archive (PNG or SVG).
 */
export async function exportBatchToZip(
  items: BatchRow[],
  baseStyle: QRStyleConfig,
  format: 'png' | 'svg',
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.content.trim()) continue;

    const itemStyle: QRStyleConfig = {
      ...baseStyle,
      frameText:
        baseStyle.frameStyle !== 'none'
          ? item.label.trim() || baseStyle.frameText
          : baseStyle.frameText,
    };

    const baseName = sanitizeFilename(item.filename || item.label, i);
    const count = usedNames.get(baseName) || 0;
    usedNames.set(baseName, count + 1);
    const finalName = count === 0 ? baseName : `${baseName}_${count + 1}`;

    if (format === 'svg') {
      const svgStr = renderQRToSVG(item.content, itemStyle);
      zip.file(`${finalName}.svg`, svgStr);
    } else {
      const pngBlob = await renderQRToBlob(item.content, itemStyle);
      zip.file(`${finalName}.png`, pngBlob);
    }

    onProgress?.(i + 1, items.length);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerBrowserDownload(content, `QR_HangLoat_${stamp}_${format.toUpperCase()}.zip`);
}

export interface PdfLayoutPreset {
  id: string;
  label: string;
  cols: number;
  rows: number;
}

export const PDF_LAYOUT_PRESETS: PdfLayoutPreset[] = [
  { id: '2x3', label: 'Lớn — 2 × 3 (6 mã/trang A4)', cols: 2, rows: 3 },
  { id: '3x4', label: 'Vừa — 3 × 4 (12 mã/trang A4)', cols: 3, rows: 4 },
  { id: '4x5', label: 'Nhỏ — 4 × 5 (20 mã/trang A4)', cols: 4, rows: 5 },
];

export interface PdfExportOptions {
  headerTitle?: string;
  showFooterMeta?: boolean;
}

/**
 * Render Vietnamese text banner to canvas Data URL so jsPDF renders crisp Unicode Vietnamese diacritics.
 */
function renderVietnameseStrip(
  text: string,
  subtext: string,
  widthPx = 1600,
  heightPx = 120,
  align: 'center' | 'between' = 'center'
): string {
  const c = document.createElement('canvas');
  c.width = widthPx;
  c.height = heightPx;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  if (align === 'center') {
    let fontSize = subtext ? 42 : 48;
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    while (ctx.measureText(text).width > widthPx * 0.94 && fontSize > 22) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    }
    ctx.fillText(text, widthPx / 2, subtext ? heightPx * 0.36 : heightPx * 0.5);

    if (subtext) {
      ctx.fillStyle = '#475569';
      ctx.font = `500 26px "Segoe UI", system-ui, -apple-system, sans-serif`;
      ctx.fillText(subtext, widthPx / 2, heightPx * 0.78);
    }

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, heightPx - 3);
    ctx.lineTo(widthPx - 20, heightPx - 3);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#64748b';
    ctx.textBaseline = 'middle';
    ctx.font = `500 26px "Segoe UI", system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(text, 10, heightPx / 2);
    ctx.textAlign = 'right';
    ctx.fillText(subtext, widthPx - 10, heightPx / 2);
  }

  return c.toDataURL('image/png');
}

/**
 * Render a single QR tile with crisp Vietnamese label (and optional sublabel) underneath.
 */
async function renderPrintableTile(
  item: BatchRow,
  baseStyle: QRStyleConfig,
  showLabel: boolean
): Promise<string> {
  const qrCanvas = document.createElement('canvas');
  const tileStyle: QRStyleConfig = {
    ...baseStyle,
    size: 640,
    transparentBg: false,
    frameText:
      baseStyle.frameStyle !== 'none'
        ? item.label.trim() || baseStyle.frameText
        : baseStyle.frameText,
  };
  await renderQRToCanvas(qrCanvas, item.content, tileStyle);

  const labelNeeded =
    showLabel && item.label.trim().length > 0 && baseStyle.frameStyle === 'none';
  const sublabelNeeded = showLabel && Boolean(item.sublabel?.trim());

  const tileW = qrCanvas.width;
  const captionH =
    (labelNeeded ? Math.round(tileW * 0.14) : 0) +
    (sublabelNeeded ? Math.round(tileW * 0.09) : 0);
  const tileH = qrCanvas.height + captionH;

  const out = document.createElement('canvas');
  out.width = tileW;
  out.height = tileH;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, tileW, tileH);
  ctx.drawImage(qrCanvas, 0, 0);

  let cursorY = qrCanvas.height;

  if (labelNeeded) {
    const label = item.label.trim();
    const blockH = Math.round(tileW * 0.14);
    let fontSize = Math.round(blockH * 0.5);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    const maxW = tileW * 0.92;
    while (ctx.measureText(label).width > maxW && fontSize > 16) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    }
    ctx.fillText(label, tileW / 2, cursorY + blockH / 2);
    cursorY += blockH;
  }

  if (sublabelNeeded && item.sublabel) {
    const sub = item.sublabel.trim();
    const blockH = Math.round(tileW * 0.09);
    let fontSize = Math.round(blockH * 0.52);
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    const maxW = tileW * 0.92;
    while (ctx.measureText(sub).width > maxW && fontSize > 14) {
      fontSize -= 2;
      ctx.font = `500 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    }
    ctx.fillText(sub, tileW / 2, cursorY + blockH / 2);
  }

  return out.toDataURL('image/png');
}

/**
 * Export batch QR codes to a print-ready A4 PDF sheet with optional custom Vietnamese header & footer.
 */
export async function exportBatchToPdf(
  items: BatchRow[],
  baseStyle: QRStyleConfig,
  preset: PdfLayoutPreset,
  showLabel: boolean,
  onProgress?: (current: number, total: number) => void,
  options?: PdfExportOptions
): Promise<void> {
  const validItems = items.filter((it) => it.content.trim().length > 0);
  if (validItems.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 12;
  const hasHeader = Boolean(options?.headerTitle?.trim());
  const hasFooter = options?.showFooterMeta !== false;

  const headerH = hasHeader ? 16 : 0;
  const footerH = hasFooter ? 8 : 0;
  const marginTop = 10 + headerH;
  const marginBottom = 10 + footerH;
  const gapX = 6;
  const gapY = 5.5;

  const cellW = (pageW - marginX * 2 - gapX * (preset.cols - 1)) / preset.cols;
  const cellH =
    (pageH - marginTop - marginBottom - gapY * (preset.rows - 1)) / preset.rows;
  const perPage = preset.cols * preset.rows;
  const totalPages = Math.ceil(validItems.length / perPage);
  const dateStr = new Date().toLocaleDateString('vi-VN');

  const headerStrip = hasHeader
    ? renderVietnameseStrip(
        options!.headerTitle!.trim(),
        `Tổng số: ${validItems.length} mã QR • Ngày in: ${dateStr}`,
        1600,
        130,
        'center'
      )
    : null;

  const decoratePage = (pageIndex: number) => {
    if (headerStrip) {
      doc.addImage(headerStrip, 'PNG', marginX, 8, pageW - marginX * 2, 14);
    }
    if (hasFooter) {
      const footerStrip = renderVietnameseStrip(
        `QR Studio Pro — NTQ TECH • Ngày in: ${dateStr}`,
        `Trang ${pageIndex + 1} / ${totalPages}`,
        1600,
        54,
        'between'
      );
      doc.addImage(footerStrip, 'PNG', marginX, pageH - 12, pageW - marginX * 2, 6);
    }
  };

  decoratePage(0);

  for (let i = 0; i < validItems.length; i++) {
    if (i > 0 && i % perPage === 0) {
      doc.addPage();
      decoratePage(Math.floor(i / perPage));
    }

    const idxInPage = i % perPage;
    const col = idxInPage % preset.cols;
    const row = Math.floor(idxInPage / preset.cols);

    const x = marginX + col * (cellW + gapX);
    const y = marginTop + row * (cellH + gapY);

    // Subtle cut guide border
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cellW, cellH, 2, 2, 'S');

    const tileDataUrl = await renderPrintableTile(validItems[i], baseStyle, showLabel);

    const imgProps = doc.getImageProperties(tileDataUrl);
    const innerPad = 1.8;
    const availW = cellW - innerPad * 2;
    const availH = cellH - innerPad * 2;
    const ratio = Math.min(availW / imgProps.width, availH / imgProps.height);
    const drawW = imgProps.width * ratio;
    const drawH = imgProps.height * ratio;
    const dx = x + (cellW - drawW) / 2;
    const dy = y + (cellH - drawH) / 2;

    doc.addImage(tileDataUrl, 'PNG', dx, dy, drawW, drawH);
    onProgress?.(i + 1, validItems.length);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`QR_In_An_A4_${stamp}.pdf`);
}

export interface AttendanceRecord {
  id: string;
  raw: string;
  summary: string;
  categoryLabel: string;
  scannedAt: string;
  note: string;
}

export function exportAttendanceToExcel(
  sessionName: string,
  records: AttendanceRecord[]
): void {
  const rows = records.map((r, idx) => ({
    STT: idx + 1,
    Noi_Dung_QR: r.raw,
    Tom_Tat: r.summary,
    Phan_Loai: r.categoryLabel,
    Thoi_Gian_Quet: r.scannedAt,
    Ghi_Chu: r.note,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 42 },
    { wch: 30 },
    { wch: 18 },
    { wch: 22 },
    { wch: 26 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DiemDanh_KiemKe');
  const safeName = sanitizeFilename(sessionName || 'DiemDanh_QR', 0);
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${safeName}_${stamp}.xlsx`);
}
