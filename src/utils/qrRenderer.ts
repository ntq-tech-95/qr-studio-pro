import QRCode from 'qrcode';
import type { DotStyle, EyeStyle, QRStyleConfig } from '../types/qr';

export interface QRMatrix {
  size: number;
  data: Uint8Array;
}

/**
 * Create raw boolean module matrix using `qrcode`.
 * Automatically upgrades ECC to 'H' when a center logo is attached so QR remains reliably scannable.
 */
export function generateQRMatrix(text: string, style: QRStyleConfig): QRMatrix {
  const effectiveEcc = style.logoDataUrl ? 'H' : style.ecc;
  const qr = QRCode.create(text || ' ', {
    errorCorrectionLevel: effectiveEcc,
  });
  return {
    size: qr.modules.size,
    data: qr.modules.data,
  };
}

function isFinderZone(r: number, c: number, count: number): boolean {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= count - 7;
  const inBottomLeft = r >= count - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isInLogoCutout(
  r: number,
  c: number,
  count: number,
  logoSizeRatio: number,
  hasLogo: boolean
): boolean {
  if (!hasLogo) return false;
  const half = (count * (logoSizeRatio + 0.04)) / 2;
  const center = (count - 1) / 2;
  return Math.abs(r - center) <= half && Math.abs(c - center) <= half;
}

interface LayoutMetrics {
  totalWidth: number;
  totalHeight: number;
  qrAreaSize: number;
  qrOffsetX: number;
  qrOffsetY: number;
  framePad: number;
  captionHeight: number;
  captionPosition: 'none' | 'top' | 'bottom';
}

function computeLayout(style: QRStyleConfig): LayoutMetrics {
  const base = style.size;
  const hasText = style.frameStyle !== 'none' && style.frameText.trim().length > 0;

  if (style.frameStyle === 'none') {
    return {
      totalWidth: base,
      totalHeight: base,
      qrAreaSize: base,
      qrOffsetX: 0,
      qrOffsetY: 0,
      framePad: 0,
      captionHeight: 0,
      captionPosition: 'none',
    };
  }

  const framePad = Math.round(base * 0.055);
  const captionHeight = hasText ? Math.round(base * 0.14) : 0;

  if (style.frameStyle === 'badge-top') {
    return {
      totalWidth: base + framePad * 2,
      totalHeight: base + framePad * 2 + captionHeight,
      qrAreaSize: base,
      qrOffsetX: framePad,
      qrOffsetY: framePad + captionHeight,
      framePad,
      captionHeight,
      captionPosition: hasText ? 'top' : 'none',
    };
  }

  return {
    totalWidth: base + framePad * 2,
    totalHeight: base + framePad * 2 + captionHeight,
    qrAreaSize: base,
    qrOffsetX: framePad,
    qrOffsetY: framePad,
    framePad,
    captionHeight,
    captionPosition: hasText ? 'bottom' : 'none',
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCanvasDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  dotStyle: DotStyle
) {
  if (dotStyle === 'square') {
    ctx.fillRect(x, y, cell + 0.35, cell + 0.35);
  } else if (dotStyle === 'rounded') {
    const pad = cell * 0.06;
    drawRoundedRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.32);
    ctx.fill();
  } else if (dotStyle === 'dots') {
    ctx.beginPath();
    ctx.arc(x + cell / 2, y + cell / 2, cell * 0.43, 0, Math.PI * 2);
    ctx.fill();
  } else if (dotStyle === 'diamond') {
    const cx = x + cell / 2;
    const cy = y + cell / 2;
    const r = cell * 0.48;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
  } else if (dotStyle === 'classy') {
    const pad = cell * 0.05;
    const s = cell - pad * 2;
    const r = s * 0.42;
    ctx.beginPath();
    ctx.moveTo(x + pad + r, y + pad);
    ctx.lineTo(x + pad + s, y + pad);
    ctx.lineTo(x + pad + s, y + pad + s - r);
    ctx.arcTo(x + pad + s, y + pad + s, x + pad + s - r, y + pad + s, r);
    ctx.lineTo(x + pad, y + pad + s);
    ctx.lineTo(x + pad, y + pad + r);
    ctx.arcTo(x + pad, y + pad, x + pad + r, y + pad, r);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCanvasFinderEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  eyeStyle: EyeStyle,
  color: string | CanvasGradient,
  bgColor: string,
  transparentBg: boolean
) {
  const outer = 7 * cell;
  const innerCut = 5 * cell;
  const core = 3 * cell;

  ctx.save();
  ctx.fillStyle = color;

  if (eyeStyle === 'circle') {
    ctx.beginPath();
    ctx.arc(x + outer / 2, y + outer / 2, outer / 2, 0, Math.PI * 2);
    ctx.arc(x + outer / 2, y + outer / 2, innerCut / 2, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    ctx.beginPath();
    ctx.arc(x + outer / 2, y + outer / 2, core / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const outerRadius = eyeStyle === 'rounded' ? cell * 1.6 : 0;
    const midRadius = eyeStyle === 'rounded' ? cell * 1.0 : 0;
    const coreRadius = eyeStyle === 'rounded' ? cell * 0.85 : 0;

    // Outer frame using evenodd path so transparent background stays genuinely transparent
    ctx.beginPath();
    if (outerRadius > 0) {
      drawRoundedRect(ctx, x, y, outer, outer, outerRadius);
    } else {
      ctx.rect(x, y, outer, outer);
    }
    ctx.fill();

    // Inner cutout
    ctx.globalCompositeOperation = transparentBg ? 'destination-out' : 'source-over';
    ctx.fillStyle = transparentBg ? '#000000' : bgColor;
    if (midRadius > 0) {
      drawRoundedRect(ctx, x + cell, y + cell, innerCut, innerCut, midRadius);
      ctx.fill();
    } else {
      ctx.fillRect(x + cell, y + cell, innerCut, innerCut);
    }

    // Center pupil
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = color;
    if (coreRadius > 0) {
      drawRoundedRect(ctx, x + 2 * cell, y + 2 * cell, core, core, coreRadius);
      ctx.fill();
    } else {
      ctx.fillRect(x + 2 * cell, y + 2 * cell, core, core);
    }
  }
  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Render styled QR code onto an HTMLCanvasElement.
 */
export async function renderQRToCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  style: QRStyleConfig
): Promise<void> {
  const matrix = generateQRMatrix(text, style);
  const layout = computeLayout(style);

  canvas.width = layout.totalWidth;
  canvas.height = layout.totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, layout.totalWidth, layout.totalHeight);

  // Frame / Background
  if (style.frameStyle !== 'none') {
    const r = Math.round(layout.totalWidth * 0.045);
    if (style.frameStyle === 'card' || style.frameStyle === 'simple') {
      drawRoundedRect(ctx, 0, 0, layout.totalWidth, layout.totalHeight, r);
      ctx.fillStyle = style.frameStyle === 'card' ? style.frameColor : style.bgColor;
      ctx.fill();

      if (style.frameStyle === 'simple') {
        const bw = Math.max(4, Math.round(layout.totalWidth * 0.014));
        ctx.lineWidth = bw;
        ctx.strokeStyle = style.frameColor;
        drawRoundedRect(
          ctx,
          bw / 2,
          bw / 2,
          layout.totalWidth - bw,
          layout.totalHeight - bw,
          r
        );
        ctx.stroke();
      }
    } else {
      // badge-bottom / badge-top
      drawRoundedRect(ctx, 0, 0, layout.totalWidth, layout.totalHeight, r);
      ctx.fillStyle = style.frameColor;
      ctx.fill();
    }

    // Inner QR card background
    const qrRadius = Math.round(layout.qrAreaSize * 0.03);
    drawRoundedRect(
      ctx,
      layout.qrOffsetX,
      layout.qrOffsetY,
      layout.qrAreaSize,
      layout.qrAreaSize,
      qrRadius
    );
    ctx.fillStyle = style.transparentBg ? '#ffffff' : style.bgColor;
    ctx.fill();
  } else if (!style.transparentBg) {
    ctx.fillStyle = style.bgColor;
    ctx.fillRect(0, 0, layout.totalWidth, layout.totalHeight);
  }

  // Compute QR cells inside QR area
  const totalModules = matrix.size + style.margin * 2;
  const cell = layout.qrAreaSize / totalModules;
  const startX = layout.qrOffsetX + style.margin * cell;
  const startY = layout.qrOffsetY + style.margin * cell;

  let fgFill: string | CanvasGradient = style.fgColor;
  if (style.fgGradientEnabled) {
    const grad = ctx.createLinearGradient(
      layout.qrOffsetX,
      layout.qrOffsetY,
      layout.qrOffsetX + layout.qrAreaSize,
      layout.qrOffsetY + layout.qrAreaSize
    );
    grad.addColorStop(0, style.fgColor);
    grad.addColorStop(1, style.fgColor2);
    fgFill = grad;
  }

  ctx.fillStyle = fgFill;

  // Draw data dots (skip finder zones and center logo area)
  const hasLogo = Boolean(style.logoDataUrl);
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.data[r * matrix.size + c]) continue;
      if (isFinderZone(r, c, matrix.size)) continue;
      if (isInLogoCutout(r, c, matrix.size, style.logoSizeRatio, hasLogo)) continue;

      const x = startX + c * cell;
      const y = startY + r * cell;
      drawCanvasDot(ctx, x, y, cell, style.dotStyle);
    }
  }

  // Draw 3 Finder Eyes
  const eyeFill: string | CanvasGradient = style.useCustomEyeColor ? style.eyeColor : fgFill;
  const effectiveBg = style.frameStyle !== 'none' && style.transparentBg ? '#ffffff' : style.bgColor;
  const effectiveTransparent = style.frameStyle === 'none' && style.transparentBg;

  const eyes: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ];
  for (const [er, ec] of eyes) {
    drawCanvasFinderEye(
      ctx,
      startX + ec * cell,
      startY + er * cell,
      cell,
      style.eyeStyle,
      eyeFill,
      effectiveBg,
      effectiveTransparent
    );
  }

  // Draw Logo if provided
  if (style.logoDataUrl) {
    try {
      const img = await loadImage(style.logoDataUrl);
      const qrInnerPx = matrix.size * cell;
      const logoBox = qrInnerPx * style.logoSizeRatio;
      const pad = logoBox * 0.14;
      const boxTotal = logoBox + pad * 2;
      const bx = layout.qrOffsetX + (layout.qrAreaSize - boxTotal) / 2;
      const by = layout.qrOffsetY + (layout.qrAreaSize - boxTotal) / 2;

      drawRoundedRect(ctx, bx, by, boxTotal, boxTotal, boxTotal * 0.22);
      ctx.fillStyle = effectiveBg;
      ctx.fill();

      // Fit image inside logoBox preserving aspect ratio
      const scale = Math.min(logoBox / img.width, logoBox / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = layout.qrOffsetX + (layout.qrAreaSize - drawW) / 2;
      const dy = layout.qrOffsetY + (layout.qrAreaSize - drawH) / 2;

      ctx.save();
      drawRoundedRect(ctx, dx, dy, drawW, drawH, Math.min(drawW, drawH) * 0.14);
      ctx.clip();
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();
    } catch {
      // Ignore broken image gracefully
    }
  }

  // Draw Frame Caption Text
  if (layout.captionPosition !== 'none' && style.frameText.trim()) {
    const captionY =
      layout.captionPosition === 'top'
        ? layout.framePad / 2 + layout.captionHeight / 2
        : layout.qrOffsetY + layout.qrAreaSize + (layout.totalHeight - (layout.qrOffsetY + layout.qrAreaSize)) / 2;

    const textColor =
      style.frameStyle === 'simple' ? style.frameColor : style.frameTextColor;
    const maxW = layout.totalWidth - layout.framePad * 2;
    let fontSize = Math.round(layout.captionHeight * 0.44);

    ctx.save();
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;

    while (ctx.measureText(style.frameText.trim()).width > maxW && fontSize > 12) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    }

    ctx.fillText(style.frameText.trim(), layout.totalWidth / 2, captionY);
    ctx.restore();
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generate a crisp, true vector SVG string for the styled QR code.
 */
export function renderQRToSVG(text: string, style: QRStyleConfig): string {
  const matrix = generateQRMatrix(text, style);
  const layout = computeLayout(style);
  const totalModules = matrix.size + style.margin * 2;
  const cell = layout.qrAreaSize / totalModules;
  const startX = layout.qrOffsetX + style.margin * cell;
  const startY = layout.qrOffsetY + style.margin * cell;

  const fgFill = style.fgGradientEnabled ? 'url(#qrFgGrad)' : style.fgColor;
  const eyeFill = style.useCustomEyeColor ? style.eyeColor : fgFill;
  const effectiveBg = style.frameStyle !== 'none' && style.transparentBg ? '#ffffff' : style.bgColor;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.totalWidth} ${layout.totalHeight}" width="${layout.totalWidth}" height="${layout.totalHeight}">`
  );

  if (style.fgGradientEnabled) {
    parts.push(
      `<defs><linearGradient id="qrFgGrad" x1="0%" y1="0%" x2="100%" y2="100%">` +
        `<stop offset="0%" stop-color="${escapeXml(style.fgColor)}" />` +
        `<stop offset="100%" stop-color="${escapeXml(style.fgColor2)}" />` +
        `</linearGradient></defs>`
    );
  }

  // Frame / Background
  if (style.frameStyle !== 'none') {
    const r = Math.round(layout.totalWidth * 0.045);
    if (style.frameStyle === 'simple') {
      const bw = Math.max(4, Math.round(layout.totalWidth * 0.014));
      parts.push(
        `<rect x="${bw / 2}" y="${bw / 2}" width="${layout.totalWidth - bw}" height="${layout.totalHeight - bw}" rx="${r}" fill="${escapeXml(style.bgColor)}" stroke="${escapeXml(style.frameColor)}" stroke-width="${bw}" />`
      );
    } else {
      parts.push(
        `<rect x="0" y="0" width="${layout.totalWidth}" height="${layout.totalHeight}" rx="${r}" fill="${escapeXml(style.frameColor)}" />`
      );
    }
    const qrRadius = Math.round(layout.qrAreaSize * 0.03);
    parts.push(
      `<rect x="${layout.qrOffsetX}" y="${layout.qrOffsetY}" width="${layout.qrAreaSize}" height="${layout.qrAreaSize}" rx="${qrRadius}" fill="${escapeXml(effectiveBg)}" />`
    );
  } else if (!style.transparentBg) {
    parts.push(
      `<rect x="0" y="0" width="${layout.totalWidth}" height="${layout.totalHeight}" fill="${escapeXml(style.bgColor)}" />`
    );
  }

  // Data dots
  const hasLogo = Boolean(style.logoDataUrl);
  const dotGroup: string[] = [];
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.data[r * matrix.size + c]) continue;
      if (isFinderZone(r, c, matrix.size)) continue;
      if (isInLogoCutout(r, c, matrix.size, style.logoSizeRatio, hasLogo)) continue;

      const x = startX + c * cell;
      const y = startY + r * cell;
      if (style.dotStyle === 'square') {
        dotGroup.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell + 0.3).toFixed(2)}" height="${(cell + 0.3).toFixed(2)}" />`
        );
      } else if (style.dotStyle === 'rounded' || style.dotStyle === 'classy') {
        const pad = cell * 0.06;
        const s = cell - pad * 2;
        const rx = style.dotStyle === 'classy' ? s * 0.38 : s * 0.32;
        dotGroup.push(
          `<rect x="${(x + pad).toFixed(2)}" y="${(y + pad).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" rx="${rx.toFixed(2)}" />`
        );
      } else if (style.dotStyle === 'dots') {
        dotGroup.push(
          `<circle cx="${(x + cell / 2).toFixed(2)}" cy="${(y + cell / 2).toFixed(2)}" r="${(cell * 0.43).toFixed(2)}" />`
        );
      } else if (style.dotStyle === 'diamond') {
        const cx = x + cell / 2;
        const cy = y + cell / 2;
        const rad = cell * 0.48;
        dotGroup.push(
          `<polygon points="${cx.toFixed(2)},${(cy - rad).toFixed(2)} ${(cx + rad).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(cy + rad).toFixed(2)} ${(cx - rad).toFixed(2)},${cy.toFixed(2)}" />`
        );
      }
    }
  }
  parts.push(`<g fill="${fgFill}">${dotGroup.join('')}</g>`);

  // Finder eyes
  const eyes: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ];
  for (const [er, ec] of eyes) {
    const x = startX + ec * cell;
    const y = startY + er * cell;
    const outer = 7 * cell;
    const inner = 5 * cell;
    const core = 3 * cell;

    if (style.eyeStyle === 'circle') {
      const cx = x + outer / 2;
      const cy = y + outer / 2;
      parts.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(outer / 2 - cell / 2).toFixed(2)}" fill="none" stroke="${eyeFill}" stroke-width="${cell.toFixed(2)}" />`
      );
      parts.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(core / 2).toFixed(2)}" fill="${eyeFill}" />`
      );
    } else {
      const rxOuter = style.eyeStyle === 'rounded' ? cell * 1.4 : 0;
      const rxCore = style.eyeStyle === 'rounded' ? cell * 0.8 : 0;
      parts.push(
        `<rect x="${(x + cell / 2).toFixed(2)}" y="${(y + cell / 2).toFixed(2)}" width="${(outer - cell).toFixed(2)}" height="${(outer - cell).toFixed(2)}" rx="${rxOuter.toFixed(2)}" fill="none" stroke="${eyeFill}" stroke-width="${cell.toFixed(2)}" />`
      );
      parts.push(
        `<rect x="${(x + 2 * cell).toFixed(2)}" y="${(y + 2 * cell).toFixed(2)}" width="${core.toFixed(2)}" height="${core.toFixed(2)}" rx="${rxCore.toFixed(2)}" fill="${eyeFill}" />`
      );
    }
    void inner;
  }

  // Logo embedded in SVG
  if (style.logoDataUrl) {
    const qrInnerPx = matrix.size * cell;
    const logoBox = qrInnerPx * style.logoSizeRatio;
    const pad = logoBox * 0.14;
    const boxTotal = logoBox + pad * 2;
    const bx = layout.qrOffsetX + (layout.qrAreaSize - boxTotal) / 2;
    const by = layout.qrOffsetY + (layout.qrAreaSize - boxTotal) / 2;
    const lx = layout.qrOffsetX + (layout.qrAreaSize - logoBox) / 2;
    const ly = layout.qrOffsetY + (layout.qrAreaSize - logoBox) / 2;

    parts.push(
      `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${boxTotal.toFixed(2)}" height="${boxTotal.toFixed(2)}" rx="${(boxTotal * 0.22).toFixed(2)}" fill="${escapeXml(effectiveBg)}" />`
    );
    parts.push(
      `<image href="${style.logoDataUrl}" x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" width="${logoBox.toFixed(2)}" height="${logoBox.toFixed(2)}" preserveAspectRatio="xMidYMid meet" />`
    );
  }

  // Frame caption text
  if (layout.captionPosition !== 'none' && style.frameText.trim()) {
    const captionY =
      layout.captionPosition === 'top'
        ? layout.framePad / 2 + layout.captionHeight / 2
        : layout.qrOffsetY +
          layout.qrAreaSize +
          (layout.totalHeight - (layout.qrOffsetY + layout.qrAreaSize)) / 2;
    const textColor = style.frameStyle === 'simple' ? style.frameColor : style.frameTextColor;
    const fontSize = Math.round(layout.captionHeight * 0.42);
    parts.push(
      `<text x="${(layout.totalWidth / 2).toFixed(2)}" y="${captionY.toFixed(2)}" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(textColor)}" font-family="Segoe UI, system-ui, sans-serif" font-weight="700" font-size="${fontSize}">${escapeXml(style.frameText.trim())}</text>`
    );
  }

  parts.push('</svg>');
  return parts.join('');
}

/**
 * Helper: render QR code directly to PNG Data URL (great for batch ZIP/PDF & downloads).
 */
export async function renderQRToDataUrl(
  text: string,
  style: QRStyleConfig
): Promise<string> {
  const canvas = document.createElement('canvas');
  await renderQRToCanvas(canvas, text, style);
  return canvas.toDataURL('image/png');
}

export async function renderQRToBlob(
  text: string,
  style: QRStyleConfig
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderQRToCanvas(canvas, text, style);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể tạo ảnh PNG'));
    }, 'image/png');
  });
}
