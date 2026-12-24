import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { decodeImageData, decodeWithNativeDetector } from './qrScanner';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfQrHit {
  pageNumber: number;
  data: string;
  format: string;
}

export interface PdfScanSummary {
  totalPages: number;
  hits: PdfQrHit[];
  previewDataUrl: string | null;
}

/**
 * Render each page of a PDF locally onto an offscreen canvas and scan for QR codes
 * and 1D/2D barcodes (supports both single full-page codes and multi-code grid sheets).
 */
export async function scanQRFromPdfFile(
  file: File,
  maxPages = 20
): Promise<PdfScanSummary> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  const pagesToScan = Math.min(totalPages, maxPages);
  const hits: PdfQrHit[] = [];
  let previewDataUrl: string | null = null;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { totalPages, hits, previewDataUrl };

  for (let pageNum = 1; pageNum <= pagesToScan; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 2.0 });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    } as Parameters<typeof page.render>[0]).promise;

    if (pageNum === 1) {
      previewDataUrl = canvas.toDataURL('image/png');
    }

    const foundOnPage = new Map<string, string>();

    // Pass 0: Native BarcodeDetector
    const nativeHit = await decodeWithNativeDetector(canvas);
    if (nativeHit?.data) {
      foundOnPage.set(nativeHit.data, nativeHit.format);
    }

    // Pass 1: Full page multi-format scan (jsQR + ZXing)
    const fullImg = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const fullHit = decodeImageData(fullImg, 'attemptBoth', true);
    if (fullHit?.data) {
      foundOnPage.set(fullHit.data, fullHit.format);
    }

    // Pass 2: Overlapping grid tiles (catches multi-QR / multi-barcode A4 printouts!)
    const grids = [
      { cols: 2, rows: 3 },
      { cols: 3, rows: 4 },
    ];
    for (const g of grids) {
      const tileW = Math.ceil(canvas.width / g.cols);
      const tileH = Math.ceil(canvas.height / g.rows);
      const padX = Math.round(tileW * 0.14);
      const padY = Math.round(tileH * 0.14);

      for (let r = 0; r < g.rows; r++) {
        for (let c = 0; c < g.cols; c++) {
          const sx = Math.max(0, c * tileW - padX);
          const sy = Math.max(0, r * tileH - padY);
          const sw = Math.min(canvas.width - sx, tileW + padX * 2);
          const sh = Math.min(canvas.height - sy, tileH + padY * 2);
          if (sw < 40 || sh < 40) continue;
          const tileImg = ctx.getImageData(sx, sy, sw, sh);
          const tileHit = decodeImageData(tileImg, 'dontInvert', true);
          if (tileHit?.data) {
            foundOnPage.set(tileHit.data, tileHit.format);
          }
        }
      }
      if (foundOnPage.size > 1) break;
    }

    for (const [data, format] of foundOnPage.entries()) {
      hits.push({ pageNumber: pageNum, data, format });
    }
  }

  return { totalPages, hits, previewDataUrl };
}
