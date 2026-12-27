import { describe, expect, it } from 'vitest';
import { DEFAULT_QR_STYLE } from '../types/qr';
import { generateQRMatrix } from '../utils/qrRenderer';
import {
  buildCameraConstraints,
  decodeImageData,
  evaluateContinuousScan,
  findPreferredCameraId,
} from '../utils/qrScanner';
import { buildVietQRPayload, parseVietQR } from '../utils/vietqr';

/**
 * Render a QRMatrix into a synthetic RGBA ImageData buffer and decode it with jsQR,
 * verifying end-to-end encode -> scan -> decode accuracy without needing a real camera.
 */
function matrixToRGBA(text: string, scale = 6, margin = 4): ImageData {
  const matrix = generateQRMatrix(text, DEFAULT_QR_STYLE);
  const total = (matrix.size + margin * 2) * scale;
  const data = new Uint8ClampedArray(total * total * 4);
  data.fill(255); // white background

  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.data[r * matrix.size + c]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const x = (c + margin) * scale + dx;
          const y = (r + margin) * scale + dy;
          const idx = (y * total + x) * 4;
          data[idx] = 15;
          data[idx + 1] = 23;
          data[idx + 2] = 42;
          data[idx + 3] = 255;
        }
      }
    }
  }

  return { data, width: total, height: total, colorSpace: 'srgb' } as ImageData;
}

describe('QR Scanner End-to-End Decode', () => {
  it('decodes a generated URL QR code accurately', () => {
    const url = 'https://thpt-nguyen-du.edu.vn/qr-studio-pro';
    const imgData = matrixToRGBA(url);
    const decoded = decodeImageData(imgData);
    expect(decoded).not.toBeNull();
    expect(decoded?.data).toBe(url);
    expect(decoded?.location).toBeDefined();
  });

  it('decodes a generated VietQR code end-to-end back into bank details', () => {
    const vietqrStr = buildVietQRPayload({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountName: 'THAY QUANG',
      amount: '500000',
      description: 'Hoc phi Tin hoc',
      serviceCode: 'QRIBFTTA',
      stripDiacritics: true,
    });

    const imgData = matrixToRGBA(vietqrStr);
    const scanned = decodeImageData(imgData);
    expect(scanned?.data).toBe(vietqrStr);

    const parsed = parseVietQR(scanned!.data);
    expect(parsed?.bankName).toContain('Vietcombank');
    expect(parsed?.accountNumber).toBe('0123456789');
    expect(parsed?.amount).toBe('500000');
    expect(parsed?.crcValid).toBe(true);
  });

  it('decodes a 1D Code 39 barcode end-to-end via ZXing', () => {
    // Exact ISO/IEC 16388 9-bit Code 39 encodings (bit=1 -> wide 3x, bit=0 -> narrow 1x, alternating bar/space)
    const CODE39_BITS: Record<string, number> = {
      '*': 0x094,
      N: 0x013,
      T: 0x016,
      Q: 0x007,
      '1': 0x121,
    };
    const msg = '*NTQ1*';
    const bars: boolean[] = [];
    for (let i = 0; i < 28; i++) bars.push(false); // left quiet zone
    for (let ci = 0; ci < msg.length; ci++) {
      const bits = CODE39_BITS[msg[ci]];
      for (let bitIdx = 8; bitIdx >= 0; bitIdx--) {
        const isBlack = (8 - bitIdx) % 2 === 0;
        const isWide = ((bits >> bitIdx) & 1) === 1;
        const w = isWide ? 3 : 1;
        for (let k = 0; k < w; k++) bars.push(isBlack);
      }
      bars.push(false); // inter-character narrow white gap
    }
    for (let i = 0; i < 28; i++) bars.push(false); // right quiet zone

    const scale = 3;
    const width = bars.length * scale;
    const height = 100;
    const data = new Uint8ClampedArray(width * height * 4);
    data.fill(255);
    for (let y = 15; y < height - 15; y++) {
      for (let i = 0; i < bars.length; i++) {
        if (!bars[i]) continue;
        for (let dx = 0; dx < scale; dx++) {
          const x = i * scale + dx;
          const idx = (y * width + x) * 4;
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 255;
        }
      }
    }

    const imgData = { data, width, height, colorSpace: 'srgb' } as ImageData;
    const result = decodeImageData(imgData, 'attemptBoth', true);
    expect(result).not.toBeNull();
    expect(result?.data).toBe('NTQ1');
    expect(result?.format).toBe('Code 39');
  });

  it('prioritizes rear (environment) camera on mobile devices instead of front camera[0]', () => {
    const mobileDevices = [
      { deviceId: 'front-1', label: 'camera2 1, facing front' },
      { deviceId: 'back-0', label: 'camera2 0, facing back' },
    ];
    expect(findPreferredCameraId(mobileDevices, 'environment')).toBe('back-0');
    expect(findPreferredCameraId(mobileDevices, 'user')).toBe('front-1');

    // Before permission grant (empty labels), uses facingMode: { ideal: 'environment' }
    const noLabelConstraints = buildCameraConstraints({
      selectedDeviceId: '',
      facingMode: 'environment',
      devices: [{ deviceId: 'front-1', label: '' }],
    });
    expect((noLabelConstraints.video as MediaTrackConstraints).facingMode).toEqual({
      ideal: 'environment',
    });

    // After permission grant (with labels), picks explicit rear camera deviceId
    const withLabelConstraints = buildCameraConstraints({
      selectedDeviceId: '',
      facingMode: 'environment',
      devices: mobileDevices,
    });
    expect((withLabelConstraints.video as MediaTrackConstraints).deviceId).toEqual({
      exact: 'back-0',
    });
  });

  it('prevents re-scanning the same QR code while held in view and unlocks only after leaving frame', () => {
    let state = { lockedText: '', lastSeenAt: 0 };

    // 1. First detection -> accepted
    const r1 = evaluateContinuousScan(state, 'https://zaloapp.com/qr/g/test', 1000);
    expect(r1.accept).toBe(true);
    state = r1.nextState;

    // 2. Same code still in front of camera 1s, 4s, 8s later -> suppressed every time (NO spam loop!)
    const r2 = evaluateContinuousScan(state, 'https://zaloapp.com/qr/g/test', 2000);
    expect(r2.accept).toBe(false);
    state = r2.nextState;

    const r3 = evaluateContinuousScan(state, 'https://zaloapp.com/qr/g/test', 5000);
    expect(r3.accept).toBe(false);
    state = r3.nextState;

    const r4 = evaluateContinuousScan(state, 'https://zaloapp.com/qr/g/test', 9000);
    expect(r4.accept).toBe(false);
    state = r4.nextState;

    // 3. Brief empty frame (500ms) -> stays locked so flickering doesn't double-scan
    const rEmptyShort = evaluateContinuousScan(state, null, 9500);
    expect(rEmptyShort.accept).toBe(false);
    state = rEmptyShort.nextState;
    const rStillLocked = evaluateContinuousScan(state, 'https://zaloapp.com/qr/g/test', 9600);
    expect(rStillLocked.accept).toBe(false);
    state = rStillLocked.nextState;

    // 4. Different QR code appears -> accepted immediately with 0 delay!
    const rNew = evaluateContinuousScan(state, 'https://ntqtech.vn/new', 9700);
    expect(rNew.accept).toBe(true);
    state = rNew.nextState;

    // 5. Move camera away for >= 1500ms -> unlocks cleanly so re-aiming at same code works
    const rAway = evaluateContinuousScan(state, null, 11300);
    expect(rAway.accept).toBe(false);
    state = rAway.nextState;
    expect(state.lockedText).toBe('');

    const rReaim = evaluateContinuousScan(state, 'https://ntqtech.vn/new', 11400);
    expect(rReaim.accept).toBe(true);
  });
});
