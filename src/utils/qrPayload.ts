import type {
  EmailPayload,
  ParsedQRResult,
  PhonePayload,
  QRCategory,
  SmsPayload,
  VCardPayload,
  WifiPayload,
} from '../types/qr';
import { formatVND, parseVietQR } from './vietqr';

export function buildUrlPayload(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiPayload(wifi: WifiPayload): string {
  const ssid = wifi.ssid.trim();
  if (!ssid) return '';
  const enc = wifi.encryption || 'WPA';
  const pass = enc === 'nopass' ? '' : escapeWifiField(wifi.password);
  const hiddenPart = wifi.hidden ? 'H:true;' : '';
  return `WIFI:T:${enc};S:${escapeWifiField(ssid)};P:${pass};${hiddenPart};`;
}

export function buildVCardPayload(v: VCardPayload): string {
  const name = v.fullName.trim();
  if (!name && !v.phone.trim() && !v.email.trim()) return '';
  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  if (name) {
    lines.push(`FN:${name}`);
    const parts = name.split(/\s+/);
    const last = parts.length > 1 ? parts[0] : '';
    const first = parts.length > 1 ? parts.slice(1).join(' ') : name;
    lines.push(`N:${last};${first};;;`);
  }
  if (v.organization.trim()) lines.push(`ORG:${v.organization.trim()}`);
  if (v.title.trim()) lines.push(`TITLE:${v.title.trim()}`);
  if (v.phone.trim()) lines.push(`TEL;TYPE=CELL:${v.phone.trim()}`);
  if (v.email.trim()) lines.push(`EMAIL:${v.email.trim()}`);
  if (v.address.trim()) lines.push(`ADR:;;${v.address.trim()};;;;`);
  if (v.website.trim()) lines.push(`URL:${buildUrlPayload(v.website)}`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

export function buildEmailPayload(e: EmailPayload): string {
  const to = e.to.trim();
  if (!to) return '';
  const params = new URLSearchParams();
  if (e.subject.trim()) params.set('subject', e.subject.trim());
  if (e.body.trim()) params.set('body', e.body.trim());
  const qs = params.toString();
  return qs ? `mailto:${to}?${qs}` : `mailto:${to}`;
}

export function buildPhonePayload(p: PhonePayload): string {
  const num = p.phone.replace(/\s+/g, '').trim();
  return num ? `tel:${num}` : '';
}

export function buildSmsPayload(s: SmsPayload): string {
  const num = s.phone.replace(/\s+/g, '').trim();
  if (!num) return '';
  return `SMSTO:${num}:${s.message.trim()}`;
}

export const CATEGORY_LABELS: Record<QRCategory, string> = {
  url: 'Liên kết (URL)',
  text: 'Văn bản',
  wifi: 'Wi-Fi',
  vcard: 'Danh bạ (vCard)',
  email: 'Email',
  phone: 'Điện thoại',
  sms: 'Tin nhắn SMS',
  vietqr: 'VietQR Ngân hàng',
  cccd: 'CCCD gắn chip VN',
  barcode: 'Mã vạch 1D / 2D',
};

function unescapeWifiField(val: string): string {
  return val.replace(/\\([\\;,:"])/g, '$1');
}

function formatCccdDate(ddmmyyyy: string): string {
  if (/^\d{8}$/.test(ddmmyyyy)) {
    return `${ddmmyyyy.slice(0, 2)}/${ddmmyyyy.slice(2, 4)}/${ddmmyyyy.slice(4, 8)}`;
  }
  return ddmmyyyy;
}

export interface DecodedVietnamCCCD {
  cccd: string;
  oldCmnd: string;
  fullName: string;
  dob: string;
  gender: string;
  address: string;
  issueDate: string;
}

/**
 * Parse Vietnam Chip-based Citizen ID (CCCD gắn chip) QR code:
 * Format: <12-digit CCCD>|<old CMND or empty>|<Full Name>|<DDMMYYYY>|<Gender>|<Address>|<DDMMYYYY>
 */
export function parseVietnamCCCD(raw: string): DecodedVietnamCCCD | null {
  const parts = raw.trim().split('|');
  if (parts.length < 7) return null;
  const [cccd, oldCmnd, fullName, dob, gender, address, issueDate] = parts.map((p) =>
    p.trim()
  );
  if (!/^\d{12}$/.test(cccd)) return null;
  if (!fullName || !/^\d{8}$/.test(dob)) return null;
  if (oldCmnd && !/^\d{9,12}$/.test(oldCmnd)) return null;
  if (!/^\d{8}$/.test(issueDate)) return null;

  return {
    cccd,
    oldCmnd,
    fullName,
    dob: formatCccdDate(dob),
    gender,
    address,
    issueDate: formatCccdDate(issueDate),
  };
}

/**
 * Intelligently inspect a scanned or raw QR/Barcode string and extract structured details.
 */
export function parseQRContent(raw: string, format = 'QR Code'): ParsedQRResult {
  const text = raw.trim();

  // 0. Non-QR Barcode (EAN-13, EAN-8, UPC, Code 128, Code 39, ITF, PDF417, Data Matrix, Aztec...)
  const isNonQrFormat =
    Boolean(format) && format.toLowerCase() !== 'qr code' && format.toLowerCase() !== 'qr_code';

  // 1. VietQR (NAPAS EMVCo)
  const vietqr = parseVietQR(text);
  if (vietqr) {
    const details: ParsedQRResult['details'] = [
      { label: 'Ngân hàng', value: vietqr.bankName },
      { label: 'Số tài khoản', value: vietqr.accountNumber, copyable: true },
    ];
    if (vietqr.amount) {
      details.push({ label: 'Số tiền', value: formatVND(vietqr.amount), copyable: true });
    }
    if (vietqr.description) {
      details.push({ label: 'Nội dung CK', value: vietqr.description, copyable: true });
    }
    details.push({
      label: 'Kiểm tra CRC-16',
      value: vietqr.crcValid ? 'Hợp lệ (Chuẩn NAPAS 247)' : 'Cảnh báo: Sai mã kiểm tra',
    });
    return {
      raw: text,
      category: 'vietqr',
      format,
      title: 'Mã chuyển khoản VietQR',
      summary: `${vietqr.bankName} — STK: ${vietqr.accountNumber}${
        vietqr.amount ? ` (${formatVND(vietqr.amount)})` : ''
      }`,
      details,
    };
  }

  // 2. Vietnam Chip-based Citizen ID (CCCD gắn chip)
  const cccd = parseVietnamCCCD(text);
  if (cccd) {
    const details: ParsedQRResult['details'] = [
      { label: 'Số CCCD', value: cccd.cccd, copyable: true },
      ...(cccd.oldCmnd
        ? [{ label: 'Số CMND cũ', value: cccd.oldCmnd, copyable: true }]
        : []),
      { label: 'Họ và tên', value: cccd.fullName, copyable: true },
      { label: 'Ngày sinh', value: cccd.dob, copyable: true },
      ...(cccd.gender ? [{ label: 'Giới tính', value: cccd.gender }] : []),
      ...(cccd.address
        ? [{ label: 'Nơi thường trú', value: cccd.address, copyable: true }]
        : []),
      { label: 'Ngày cấp', value: cccd.issueDate, copyable: true },
      {
        label: 'Bảo mật NĐ 13/2023/NĐ-CP',
        value: 'Chỉ giải mã cục bộ trên máy — không gửi dữ liệu ra ngoài',
      },
    ];
    return {
      raw: text,
      category: 'cccd',
      format,
      title: 'Căn cước công dân gắn chip (VN)',
      summary: `${cccd.fullName} — CCCD: ${cccd.cccd}`,
      details,
    };
  }

  // 3. Wi-Fi
  if (/^WIFI:/i.test(text)) {
    const body = text.slice(5);
    const getField = (key: string) => {
      const m = body.match(new RegExp(`(?:^|;)${key}:((?:\\\\.|[^;])*)`, 'i'));
      return m ? unescapeWifiField(m[1]) : '';
    };
    const ssid = getField('S');
    const pass = getField('P');
    const sec = getField('T') || 'WPA';
    const hidden = getField('H').toLowerCase() === 'true';

    return {
      raw: text,
      category: 'wifi',
      format,
      title: 'Mạng Wi-Fi',
      summary: `Wi-Fi: ${ssid || '(Không tên)'}`,
      details: [
        { label: 'Tên mạng (SSID)', value: ssid || '—', copyable: true },
        { label: 'Mật khẩu', value: pass || '(Không có mật khẩu)', copyable: Boolean(pass) },
        { label: 'Bảo mật', value: sec === 'nopass' ? 'Mở (Không mật khẩu)' : sec },
        ...(hidden ? [{ label: 'Mạng ẩn', value: 'Có' }] : []),
      ],
    };
  }

  // 4. vCard
  if (/^BEGIN:VCARD/i.test(text)) {
    const getLine = (prefix: string) => {
      const regex = new RegExp(`^${prefix}[^:]*:(.*)$`, 'im');
      const m = text.match(regex);
      return m ? m[1].trim() : '';
    };
    const fn = getLine('FN');
    const tel = getLine('TEL');
    const email = getLine('EMAIL');
    const org = getLine('ORG');
    const title = getLine('TITLE');
    const url = getLine('URL');
    const details: ParsedQRResult['details'] = [];
    if (fn) details.push({ label: 'Họ và tên', value: fn, copyable: true });
    if (tel) details.push({ label: 'Điện thoại', value: tel, copyable: true });
    if (email) details.push({ label: 'Email', value: email, copyable: true });
    if (org) details.push({ label: 'Đơn vị', value: org });
    if (title) details.push({ label: 'Chức vụ', value: title });
    if (url) details.push({ label: 'Website', value: url, copyable: true });

    return {
      raw: text,
      category: 'vcard',
      format,
      title: 'Danh bạ (vCard)',
      summary: fn || tel || 'Thông tin liên hệ',
      details,
    };
  }

  // 5. URL
  if (/^https?:\/\/\S+/i.test(text)) {
    return {
      raw: text,
      category: 'url',
      format,
      title: 'Liên kết Website (URL)',
      summary: text,
      details: [{ label: 'Địa chỉ URL', value: text, copyable: true }],
      actionUrl: text,
      actionLabel: 'Mở liên kết',
    };
  }

  // 6. Email
  if (/^mailto:/i.test(text)) {
    const withoutPrefix = text.slice(7);
    const [addr, qs] = withoutPrefix.split('?');
    const params = new URLSearchParams(qs || '');
    const details: ParsedQRResult['details'] = [
      { label: 'Người nhận', value: addr, copyable: true },
    ];
    if (params.get('subject')) details.push({ label: 'Tiêu đề', value: params.get('subject')! });
    if (params.get('body')) details.push({ label: 'Nội dung', value: params.get('body')! });

    return {
      raw: text,
      category: 'email',
      format,
      title: 'Địa chỉ Email',
      summary: addr,
      details,
      actionUrl: text,
      actionLabel: 'Soạn Email',
    };
  }

  // 7. Phone
  if (/^tel:/i.test(text)) {
    const phone = text.slice(4);
    return {
      raw: text,
      category: 'phone',
      format,
      title: 'Số điện thoại',
      summary: phone,
      details: [{ label: 'Số điện thoại', value: phone, copyable: true }],
      actionUrl: text,
      actionLabel: 'Gọi ngay',
    };
  }

  // 8. SMS
  if (/^(SMSTO|SMS):/i.test(text)) {
    const stripped = text.replace(/^(SMSTO|SMS):/i, '');
    const colonIdx = stripped.indexOf(':');
    const phone = colonIdx >= 0 ? stripped.slice(0, colonIdx) : stripped;
    const msg = colonIdx >= 0 ? stripped.slice(colonIdx + 1) : '';
    return {
      raw: text,
      category: 'sms',
      format,
      title: 'Tin nhắn SMS',
      summary: `${phone}${msg ? ` — ${msg}` : ''}`,
      details: [
        { label: 'Số nhận', value: phone, copyable: true },
        ...(msg ? [{ label: 'Nội dung tin nhắn', value: msg, copyable: true }] : []),
      ],
    };
  }

  // 9. 1D/2D Barcode (EAN-13, ISBN, GS1-Vietnam, Code 128, Code 39, Data Matrix, PDF417, Aztec...)
  if (isNonQrFormat) {
    const details: ParsedQRResult['details'] = [
      { label: 'Định dạng mã', value: format },
      { label: 'Giá trị mã vạch', value: text, copyable: true },
    ];

    let title = `Mã vạch ${format}`;
    if (format === 'EAN-13' && /^\d{13}$/.test(text)) {
      if (text.startsWith('978') || text.startsWith('979')) {
        title = 'Mã sách quốc tế (ISBN-13 / EAN-13)';
        details.push({ label: 'Phân loại', value: 'Sách / Ấn phẩm xuất bản (ISBN-13)' });
      } else if (text.startsWith('893')) {
        title = 'Mã vạch sản phẩm Việt Nam (EAN-13)';
        details.push({ label: 'Xuất xứ mã GS1', value: '893 — Việt Nam' });
      }
    }

    return {
      raw: text,
      category: 'barcode',
      format,
      title,
      summary: `${format}: ${text}`,
      details,
    };
  }

  // 10. Plain text
  return {
    raw: text,
    category: 'text',
    format,
    title: 'Văn bản',
    summary: text.length > 90 ? `${text.slice(0, 90)}…` : text,
    details: [{ label: 'Nội dung', value: text, copyable: true }],
  };
}
