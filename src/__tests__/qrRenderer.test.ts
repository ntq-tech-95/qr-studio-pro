import { describe, expect, it } from 'vitest';
import { DEFAULT_QR_STYLE, type QRStyleConfig } from '../types/qr';
import { generateQRMatrix, renderQRToSVG } from '../utils/qrRenderer';

describe('QR Matrix & Vector SVG Renderer', () => {
  it('generates valid square module matrix for UTF-8 Vietnamese content', () => {
    const matrix = generateQRMatrix('Xin chào Thầy Quang — QR Studio Pro', DEFAULT_QR_STYLE);
    expect(matrix.size).toBeGreaterThanOrEqual(21);
    expect(matrix.data.length).toBe(matrix.size * matrix.size);
  });

  it('renders complete SVG with gradient, frame caption, and embedded logo', () => {
    const styled: QRStyleConfig = {
      ...DEFAULT_QR_STYLE,
      fgGradientEnabled: true,
      fgColor: '#312e81',
      fgColor2: '#0ea5e9',
      dotStyle: 'dots',
      eyeStyle: 'circle',
      frameStyle: 'badge-bottom',
      frameText: 'QUÉT ĐỂ THANH TOÁN',
      logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    };

    const svg = renderQRToSVG('https://example.com', styled);
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('linearGradient');
    expect(svg).toContain('<circle');
    expect(svg).toContain('QUÉT ĐỂ THANH TOÁN');
    expect(svg).toContain('<image href="data:image/png;base64,iVBORw0KGgo="');
  });

  it('escapes XML special characters in frame text safely', () => {
    const styled: QRStyleConfig = {
      ...DEFAULT_QR_STYLE,
      frameStyle: 'simple',
      frameText: 'A & B <Test>',
    };
    const svg = renderQRToSVG('hello', styled);
    expect(svg).toContain('A &amp; B &lt;Test&gt;');
  });
});
