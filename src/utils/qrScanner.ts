import jsQR from 'jsqr';
import {
  AztecCodeReader,
  BarcodeFormat,
  BinaryBitmap,
  DataMatrixReader,
  DecodeHintType,
  GlobalHistogramBinarizer,
  HybridBinarizer,
  MicroQRCodeReader,
  MultiFormatOneDReader,
  PDF417Reader,
  QRCodeReader,
  RGBLuminanceSource,
  type Reader,
  type ResultPoint,
} from '@zxing/library';

export interface QRScanBox {
  topLeftCorner: { x: number; y: number };
  topRightCorner: { x: number; y: number };
  bottomRightCorner: { x: number; y: number };
  bottomLeftCorner: { x: number; y: number };
}

export interface ScanDecodeResult {
  data: string;
  format: string;
  location?: QRScanBox;
}

export const SUPPORTED_BARCODE_FORMATS_LABEL =
  'QR Code, VietQR, CCCD, EAN-13/8, UPC-A/E, Code 128/39/93, ITF, Codabar, Data Matrix, PDF417, Aztec';

const ZXING_FORMAT_NAMES: Partial<Record<BarcodeFormat, string>> = {
  [BarcodeFormat.QR_CODE]: 'QR Code',
  [BarcodeFormat.EAN_13]: 'EAN-13',
  [BarcodeFormat.EAN_8]: 'EAN-8',
  [BarcodeFormat.UPC_A]: 'UPC-A',
  [BarcodeFormat.UPC_E]: 'UPC-E',
  [BarcodeFormat.CODE_128]: 'Code 128',
  [BarcodeFormat.CODE_39]: 'Code 39',
  [BarcodeFormat.CODE_93]: 'Code 93',
  [BarcodeFormat.ITF]: 'ITF',
  [BarcodeFormat.CODABAR]: 'Codabar',
  [BarcodeFormat.DATA_MATRIX]: 'Data Matrix',
  [BarcodeFormat.PDF_417]: 'PDF417',
  [BarcodeFormat.AZTEC]: 'Aztec',
  [BarcodeFormat.RSS_14]: 'GS1 DataBar',
  [BarcodeFormat.RSS_EXPANDED]: 'GS1 DataBar Expanded',
};

const NATIVE_FORMAT_NAMES: Record<string, string> = {
  qr_code: 'QR Code',
  ean_13: 'EAN-13',
  ean_8: 'EAN-8',
  upc_a: 'UPC-A',
  upc_e: 'UPC-E',
  code_128: 'Code 128',
  code_39: 'Code 39',
  code_93: 'Code 93',
  itf: 'ITF',
  codabar: 'Codabar',
  data_matrix: 'Data Matrix',
  pdf417: 'PDF417',
  aztec: 'Aztec',
};

let zxingReaders: Reader[] | null = null;
let zxingFastReaders: Reader[] | null = null;
let zxingHints: Map<DecodeHintType, unknown> | null = null;
let zxingFastHints: Map<DecodeHintType, unknown> | null = null;

function getZxingEngines(tryHarder = true): { readers: Reader[]; hints: Map<DecodeHintType, unknown> } {
  if (!tryHarder) {
    if (!zxingFastReaders || !zxingFastHints) {
      const hints = new Map<DecodeHintType, unknown>();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
        BarcodeFormat.CODE_128,
        BarcodeFormat.CODE_39,
        BarcodeFormat.ITF,
        BarcodeFormat.DATA_MATRIX,
        BarcodeFormat.PDF_417,
      ]);
      zxingFastReaders = [
        new MultiFormatOneDReader(hints),
        new DataMatrixReader(),
        new PDF417Reader(),
      ];
      zxingFastHints = hints;
    }
    return { readers: zxingFastReaders, hints: zxingFastHints };
  }

  if (!zxingReaders || !zxingHints) {
    const hints = new Map<DecodeHintType, unknown>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.CODE_93,
      BarcodeFormat.ITF,
      BarcodeFormat.CODABAR,
      BarcodeFormat.RSS_14,
      BarcodeFormat.DATA_MATRIX,
      BarcodeFormat.PDF_417,
      BarcodeFormat.AZTEC,
      BarcodeFormat.QR_CODE,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);

    // Invoke dedicated readers directly to avoid MultiFormatReader's V8 Error-subclass console.warn spam
    zxingReaders = [
      new MultiFormatOneDReader(hints),
      new DataMatrixReader(),
      new PDF417Reader(),
      new AztecCodeReader(),
      new MicroQRCodeReader(),
      new QRCodeReader(),
    ];
    zxingHints = hints;
  }
  return { readers: zxingReaders, hints: zxingHints };
}

function pointsToBox(points: ResultPoint[] | undefined): QRScanBox | undefined {
  if (!points || points.length < 2) return undefined;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of points) {
    if (!pt) continue;
    const x = pt.getX();
    const y = pt.getY();
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) return undefined;
  // For 1D horizontal barcodes, give the highlight rectangle a visible height
  if (maxY - minY < 16) {
    minY = Math.max(0, minY - 18);
    maxY = maxY + 18;
  }
  return {
    topLeftCorner: { x: minX, y: minY },
    topRightCorner: { x: maxX, y: minY },
    bottomRightCorner: { x: maxX, y: maxY },
    bottomLeftCorner: { x: minX, y: maxY },
  };
}

function rgbaToLuminances(imageData: ImageData): Uint8ClampedArray {
  const { data, width, height } = imageData;
  const len = width * height;
  const lum = new Uint8ClampedArray(len);
  for (let i = 0, p = 0; i < len; i++, p += 4) {
    // Fast weighted luminance matching ZXing RGBLuminanceSource
    lum[i] = (data[p] + (data[p + 1] << 1) + data[p + 2]) >> 2;
  }
  return lum;
}

/**
 * Decode any 1D/2D barcode using ZXing dedicated readers from ImageData (zero console spam).
 */
export function decodeWithZXing(
  imageData: ImageData,
  tryHarder = true
): ScanDecodeResult | null {
  try {
    const lum = rgbaToLuminances(imageData);
    const source = new RGBLuminanceSource(lum, imageData.width, imageData.height);
    const { readers, hints } = getZxingEngines(tryHarder);

    const bitmaps = tryHarder
      ? [
          new BinaryBitmap(new HybridBinarizer(source)),
          new BinaryBitmap(new GlobalHistogramBinarizer(source)),
        ]
      : [new BinaryBitmap(new HybridBinarizer(source))];

    for (const bitmap of bitmaps) {
      for (const reader of readers) {
        try {
          const res = reader.decode(bitmap, hints);
          const text = res.getText();
          if (text) {
            return {
              data: text,
              format: ZXING_FORMAT_NAMES[res.getBarcodeFormat()] || 'Barcode',
              location: pointsToBox(res.getResultPoints()),
            };
          }
        } catch {
          // Not matched by this reader, continue cleanly
        } finally {
          reader.reset();
        }
      }
    }
  } catch {
    // Ignore decode errors
  }
  return null;
}

interface NativeBarcodeDetector {
  detect: (
    source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement | ImageBitmap
  ) => Promise<
    Array<{
      rawValue: string;
      format: string;
      cornerPoints?: Array<{ x: number; y: number }>;
    }>
  >;
}

let nativeDetector: NativeBarcodeDetector | null | undefined;

function getNativeBarcodeDetector(): NativeBarcodeDetector | null {
  if (nativeDetector !== undefined) return nativeDetector;
  try {
    const Ctor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => NativeBarcodeDetector;
      }
    ).BarcodeDetector;
    if (Ctor) {
      nativeDetector = new Ctor({
        formats: Object.keys(NATIVE_FORMAT_NAMES),
      });
      return nativeDetector;
    }
  } catch {
    // Not supported
  }
  nativeDetector = null;
  return null;
}

/**
 * Try hardware-accelerated Chromium/Electron/Android BarcodeDetector when available.
 */
export async function decodeWithNativeDetector(
  source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement
): Promise<ScanDecodeResult | null> {
  const detector = getNativeBarcodeDetector();
  if (!detector) return null;
  try {
    const items = await detector.detect(source);
    if (items && items.length > 0 && items[0].rawValue) {
      const first = items[0];
      const pts = first.cornerPoints;
      const location =
        pts && pts.length >= 4
          ? {
              topLeftCorner: pts[0],
              topRightCorner: pts[1],
              bottomRightCorner: pts[2],
              bottomLeftCorner: pts[3],
            }
          : undefined;
      return {
        data: first.rawValue,
        format: NATIVE_FORMAT_NAMES[first.format] || first.format.toUpperCase(),
        location,
      };
    }
  } catch {
    // Fallback to JS engines
  }
  return null;
}

export function hasNativeBarcodeDetector(): boolean {
  return getNativeBarcodeDetector() !== null;
}

/**
 * High-speed live camera frame decoder:
 * 1) Hardware-accelerated native BarcodeDetector directly on <video> (<15ms on Android Chrome/Edge & Electron!)
 * 2) Downscaled 640px canvas + fast jsQR + lightweight ZXing fallback (<35ms on Safari/Firefox)
 */
export async function decodeVideoFrameFast(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  frameCounter: number
): Promise<{ result: ScanDecodeResult | null; boxWidth: number; boxHeight: number }> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) {
    return { result: null, boxWidth: 0, boxHeight: 0 };
  }

  // Fast Path A: Native GPU/MLKit BarcodeDetector directly on <video> (zero getImageData CPU stall!)
  const nativeHit = await decodeWithNativeDetector(video);
  if (nativeHit) {
    return { result: nativeHit, boxWidth: vw, boxHeight: vh };
  }

  // Fast Path B: Downscale to max 640px wide (4x fewer pixels than 1280x720!) for snappy JS decoding
  const maxDim = 640;
  const scale = vw > maxDim ? maxDim / vw : 1;
  const sw = Math.max(1, Math.round(vw * scale));
  const sh = Math.max(1, Math.round(vh * scale));
  if (canvas.width !== sw || canvas.height !== sh) {
    canvas.width = sw;
    canvas.height = sh;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { result: null, boxWidth: vw, boxHeight: vh };

  ctx.drawImage(video, 0, 0, sw, sh);
  const imgData = ctx.getImageData(0, 0, sw, sh);

  // Fast jsQR: dontInvert on most frames (2x faster), attemptBoth every 4th frame for inverted/dark QR
  const inversion: 'dontInvert' | 'attemptBoth' =
    frameCounter % 4 === 0 ? 'attemptBoth' : 'dontInvert';
  const qr = jsQR(imgData.data, sw, sh, { inversionAttempts: inversion });
  if (qr && qr.data) {
    return {
      result: {
        data: qr.data,
        format: 'QR Code',
        location: {
          topLeftCorner: qr.location.topLeftCorner,
          topRightCorner: qr.location.topRightCorner,
          bottomRightCorner: qr.location.bottomRightCorner,
          bottomLeftCorner: qr.location.bottomLeftCorner,
        },
      },
      boxWidth: sw,
      boxHeight: sh,
    };
  }

  // Lightweight ZXing 1D/2D fallback every 3rd frame (only when native BarcodeDetector isn't available)
  if (!hasNativeBarcodeDetector() && frameCounter % 3 === 0) {
    const zx = decodeWithZXing(imgData, false);
    if (zx) {
      return { result: zx, boxWidth: sw, boxHeight: sh };
    }
  }

  return { result: null, boxWidth: sw, boxHeight: sh };
}

/**
 * Synchronous multi-format decoder for ImageData:
 * 1) Fast jsQR for QR codes (including inverted/styled QR)
 * 2) ZXing MultiFormatReader for all 1D/2D barcodes (EAN-13, Code 128, Code 39, Data Matrix, PDF417, Aztec...)
 */
export function decodeImageData(
  imageData: ImageData,
  attemptInversion: 'dontInvert' | 'attemptBoth' = 'attemptBoth',
  enableMultiFormat = true
): ScanDecodeResult | null {
  // Pass 1: Fast jsQR
  const qr = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: attemptInversion,
  });
  if (qr && qr.data) {
    return {
      data: qr.data,
      format: 'QR Code',
      location: {
        topLeftCorner: qr.location.topLeftCorner,
        topRightCorner: qr.location.topRightCorner,
        bottomRightCorner: qr.location.bottomRightCorner,
        bottomLeftCorner: qr.location.bottomLeftCorner,
      },
    };
  }

  // Pass 2: Universal ZXing MultiFormatReader (all 1D & 2D barcodes)
  if (enableMultiFormat) {
    return decodeWithZXing(imageData);
  }

  return null;
}

function enhanceContrast(src: ImageData): ImageData {
  const out = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = lum > 135 ? 255 : 0;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  return out;
}

function scaleLocation(box: QRScanBox | undefined, inv: number): QRScanBox | undefined {
  if (!box || inv === 1) return box;
  return {
    topLeftCorner: { x: box.topLeftCorner.x * inv, y: box.topLeftCorner.y * inv },
    topRightCorner: { x: box.topRightCorner.x * inv, y: box.topRightCorner.y * inv },
    bottomRightCorner: { x: box.bottomRightCorner.x * inv, y: box.bottomRightCorner.y * inv },
    bottomLeftCorner: { x: box.bottomLeftCorner.x * inv, y: box.bottomLeftCorner.y * inv },
  };
}

/**
 * Multi-engine, multi-scale & rotation-aware decoder for uploaded/pasted images.
 * Decodes QR Code, VietQR, CCCD, EAN-13/8, UPC, Code 128/39/93, ITF, Codabar, Data Matrix, PDF417, Aztec.
 */
export async function decodeQRFromImageSource(
  img: HTMLImageElement
): Promise<ScanDecodeResult | null> {
  // Pass 0: Try native hardware-accelerated Chromium/Electron BarcodeDetector first
  const nativeHit = await decodeWithNativeDetector(img);
  if (nativeHit) return nativeHit;

  const scales = [1, 0.75, 0.5];
  const maxDim = 1600;
  const baseScale =
    Math.max(img.naturalWidth, img.naturalHeight) > maxDim
      ? maxDim / Math.max(img.naturalWidth, img.naturalHeight)
      : 1;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  for (const factor of scales) {
    const s = baseScale * factor;
    const w = Math.max(1, Math.round(img.naturalWidth * s));
    const h = Math.max(1, Math.round(img.naturalHeight * s));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const direct = decodeImageData(imageData, 'attemptBoth', true);
    if (direct) {
      direct.location = scaleLocation(direct.location, 1 / s);
      return direct;
    }

    const contrasted = enhanceContrast(imageData);
    const second = decodeImageData(contrasted, 'attemptBoth', true);
    if (second) {
      second.location = scaleLocation(second.location, 1 / s);
      return second;
    }
  }

  // Final pass: 90-degree rotation for vertical 1D barcodes (book spines, shipping labels)
  const rotScale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
  const rw = Math.max(1, Math.round(img.naturalHeight * rotScale));
  const rh = Math.max(1, Math.round(img.naturalWidth * rotScale));
  canvas.width = rw;
  canvas.height = rh;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, rw, rh);
  ctx.save();
  ctx.translate(rw / 2, rh / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(
    img,
    -(img.naturalWidth * rotScale) / 2,
    -(img.naturalHeight * rotScale) / 2,
    img.naturalWidth * rotScale,
    img.naturalHeight * rotScale
  );
  ctx.restore();
  const rotHit = decodeWithZXing(ctx.getImageData(0, 0, rw, rh));
  if (rotHit) {
    rotHit.location = undefined;
    return rotHit;
  }

  return null;
}

export function loadFileAsImage(file: Blob): Promise<{ img: HTMLImageElement; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh'));
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => resolve({ img, dataUrl });
      img.onerror = () => reject(new Error('Tệp không phải hình ảnh hợp lệ'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Pick the best rear (environment) or front (user) camera deviceId when labels are available.
 * Returns null if labels are unavailable so caller can rely on `facingMode: { ideal: ... }`.
 */
export function findPreferredCameraId(
  devices: Array<{ deviceId: string; label?: string }>,
  facing: 'environment' | 'user'
): string | null {
  const withLabels = devices.filter((d) => Boolean(d.deviceId) && Boolean(d.label?.trim()));
  if (withLabels.length === 0) return null;

  if (facing === 'environment') {
    const back = withLabels.find(
      (d) =>
        /back|rear|environment|sau|world|main/i.test(d.label || '') &&
        !/front|user|selfie|trước/i.test(d.label || '')
    );
    return back ? back.deviceId : null;
  }

  const front = withLabels.find((d) => /front|user|selfie|trước/i.test(d.label || ''));
  return front ? front.deviceId : null;
}

/**
 * Build optimal MediaStreamConstraints prioritizing the rear camera (`environment`) on phones
 * while seamlessly falling back to any webcam on desktop PCs.
 */
export function buildCameraConstraints(options: {
  selectedDeviceId: string;
  facingMode: 'environment' | 'user';
  devices?: Array<{ deviceId: string; label?: string }>;
}): MediaStreamConstraints {
  const { selectedDeviceId, facingMode, devices = [] } = options;

  if (selectedDeviceId) {
    return {
      video: {
        deviceId: { exact: selectedDeviceId },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    };
  }

  // If browser already exposed device labels (after permission), match rear/front lens explicitly
  const matchedId = findPreferredCameraId(devices, facingMode);
  if (matchedId) {
    return {
      video: {
        deviceId: { exact: matchedId },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    };
  }

  // Otherwise rely on facingMode ideal ('environment' prefers back camera on mobile, falls back to PC webcam)
  return {
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  };
}

export interface ScanDedupeState {
  lockedText: string;
  lastSeenAt: number;
}

/**
 * Prevent repeated scanning of the exact same QR code while it stays in front of the camera.
 * - While the same code remains visible, it is NEVER re-triggered (even after 10+ seconds).
 * - Once no code is seen for >= `unlockAfterAbsenceMs` (default 1500ms), the lock resets so
 *   re-aiming at the same code intentionally will trigger again cleanly.
 * - Any DIFFERENT code triggers immediately with 0 delay.
 */
export function evaluateContinuousScan(
  state: ScanDedupeState,
  detectedText: string | null,
  now: number,
  unlockAfterAbsenceMs = 1500
): { accept: boolean; nextState: ScanDedupeState } {
  if (!detectedText) {
    if (state.lockedText && now - state.lastSeenAt >= unlockAfterAbsenceMs) {
      return {
        accept: false,
        nextState: { lockedText: '', lastSeenAt: 0 },
      };
    }
    return { accept: false, nextState: state };
  }

  if (detectedText === state.lockedText) {
    return {
      accept: false,
      nextState: { lockedText: state.lockedText, lastSeenAt: now },
    };
  }

  return {
    accept: true,
    nextState: { lockedText: detectedText, lastSeenAt: now },
  };
}

