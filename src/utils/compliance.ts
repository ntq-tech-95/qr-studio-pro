export const APP_AUTHOR = 'NTQ TECH';
export const APP_NAME = 'QR Studio Pro';
export const APP_VERSION = '1.0.0';
export const APP_COPYRIGHT = '© 2026 NTQ TECH';
export const LEGAL_POLICY_VERSION = '1.0';

const CONSENT_STORAGE_KEY = 'qr_studio_pro_legal_consent_v1';

export interface LegalConsentRecord {
  accepted: boolean;
  version: string;
  acceptedAt: string;
}

export function loadLegalConsent(): LegalConsentRecord | null {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LegalConsentRecord;
    if (parsed && parsed.accepted && parsed.version === LEGAL_POLICY_VERSION) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLegalConsent(): LegalConsentRecord {
  const record: LegalConsentRecord = {
    accepted: true,
    version: LEGAL_POLICY_VERSION,
    acceptedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
  return record;
}

export function revokeLegalConsent(): void {
  try {
    localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export interface UrlSafetyReport {
  rawUrl: string;
  allowed: boolean;
  level: 'safe' | 'caution' | 'blocked';
  protocol: string;
  hostname: string;
  warnings: string[];
}

const SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'is.gd',
  'cutt.ly',
  'rb.gy',
  'ow.ly',
  'shorturl.at',
  'rebrand.ly',
  's.id',
]);

const RISKY_EXTENSIONS = /\.(exe|msi|apk|bat|cmd|ps1|vbs|scr|com|pif|jar|sh|dmg)(\?|$)/i;
const IPV4_PATTERN = /^(\d{1,3}\.){3}\d{1,3}$/;

/**
 * Inspect a URL decoded from a QR code before opening it externally
 * to protect users against phishing, malware downloads, and unsafe schemes.
 */
export function assessUrlSafety(rawUrl: string): UrlSafetyReport {
  const trimmed = rawUrl.trim();
  const warnings: string[] = [];

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      rawUrl: trimmed,
      allowed: false,
      level: 'blocked',
      protocol: '',
      hostname: '',
      warnings: ['Định dạng liên kết không hợp lệ, không thể mở an toàn.'],
    };
  }

  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();

  // Only permit standard web/mail/tel schemes
  if (protocol === 'mailto:' || protocol === 'tel:') {
    return {
      rawUrl: trimmed,
      allowed: true,
      level: 'safe',
      protocol,
      hostname: parsed.pathname,
      warnings: [],
    };
  }

  if (protocol !== 'https:' && protocol !== 'http:') {
    return {
      rawUrl: trimmed,
      allowed: false,
      level: 'blocked',
      protocol,
      hostname,
      warnings: [
        `Giao thức "${protocol}" bị chặn vì nguy cơ thực thi mã độc hoặc truy cập tệp cục bộ trái phép.`,
      ],
    };
  }

  if (protocol === 'http:') {
    warnings.push(
      'Liên kết sử dụng HTTP không mã hóa — không nên nhập mật khẩu, OTP hoặc thông tin ngân hàng.'
    );
  }

  if (IPV4_PATTERN.test(hostname) || hostname.startsWith('[')) {
    warnings.push(
      'Liên kết trỏ trực tiếp tới địa chỉ IP thay vì tên miền chính thức — hãy kiểm tra kỹ nguồn gốc.'
    );
  }

  if (hostname.includes('xn--')) {
    warnings.push(
      'Tên miền chứa ký tự quốc tế hóa (Punycode) có thể bị lợi dụng để giả mạo tên miền uy tín.'
    );
  }

  if (SHORTENER_DOMAINS.has(hostname)) {
    warnings.push(
      'Đây là liên kết rút gọn, ẩn địa chỉ trang đích thực sự — cẩn trọng với nguy cơ lừa đảo (phishing).'
    );
  }

  if (RISKY_EXTENSIONS.test(parsed.pathname)) {
    warnings.push(
      'Liên kết trỏ tới tệp thực thi / cài đặt (.exe, .apk, .bat...) — tuyệt đối không tải nếu không tin cậy hoàn toàn.'
    );
  }

  if (parsed.username || parsed.password) {
    warnings.push(
      'Liên kết có chứa thông tin xác thực trong URL (dấu @), thường gặp trong kỹ thuật đánh lừa tên miền.'
    );
  }

  return {
    rawUrl: trimmed,
    allowed: true,
    level: warnings.length > 0 ? 'caution' : 'safe',
    protocol,
    hostname,
    warnings,
  };
}

export interface OpenSourcePackageNotice {
  name: string;
  license: string;
  purpose: string;
}

export const OPEN_SOURCE_NOTICES: OpenSourcePackageNotice[] = [
  { name: 'React & React DOM', license: 'MIT', purpose: 'Xây dựng giao diện người dùng' },
  { name: 'Vite & Tailwind CSS', license: 'MIT', purpose: 'Biên dịch và thiết kế giao diện hiện đại' },
  { name: 'Electron & Electron Builder', license: 'MIT', purpose: 'Đóng gói ứng dụng Desktop Windows' },
  { name: 'qrcode', license: 'MIT', purpose: 'Tạo ma trận mã QR chuẩn ISO/IEC 18004' },
  { name: 'jsQR', license: 'Apache-2.0', purpose: 'Giải mã QR cục bộ siêu tốc từ Webcam và hình ảnh' },
  { name: '@zxing/library', license: 'MIT', purpose: 'Giải mã đa định dạng mã vạch 1D/2D (EAN, UPC, Code 128/39, Data Matrix, PDF417, Aztec)' },
  { name: 'Lucide React', license: 'ISC', purpose: 'Hệ thống biểu tượng vector sắc nét' },
  { name: 'JSZip', license: 'MIT / GPL-3.0', purpose: 'Nén mã QR hàng loạt thành tệp ZIP' },
  { name: 'jsPDF', license: 'MIT', purpose: 'Xuất trang in mã QR khổ A4 định dạng PDF' },
  { name: 'SheetJS (xlsx)', license: 'Apache-2.0', purpose: 'Đọc/xuất tệp Excel (.xlsx) và CSV' },
  { name: 'PDF.js (pdfjs-dist)', license: 'Apache-2.0', purpose: 'Đọc và giải mã QR trực tiếp từ tệp PDF cục bộ' },
];

export interface SensitiveDataAdvisory {
  isSensitive: boolean;
  reasons: string[];
}

const VN_PHONE_REGEX = /(?:\+84|0)(?:3|5|7|8|9)\d{8}\b/;
const CCCD_REGEX = /\b0\d{11}\b/;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

/**
 * Inspect QR payload before sharing to remind users about sensitive personal data
 * under Vietnam's Decree 13/2023/ND-CP on Personal Data Protection.
 */
export function detectSensitiveQRData(
  category: string,
  payload: string
): SensitiveDataAdvisory {
  const reasons: string[] = [];
  const trimmed = payload.trim();
  if (!trimmed) return { isSensitive: false, reasons };

  if (category === 'wifi' && /;P:[^;]+;/.test(trimmed)) {
    reasons.push('Chứa mật khẩu mạng Wi-Fi nội bộ — chỉ chia sẻ cho người được phép truy cập.');
  }

  if (category === 'vcard') {
    reasons.push('Chứa thông tin liên hệ cá nhân (họ tên, SĐT, email, địa chỉ) theo NĐ 13/2023/NĐ-CP.');
  }

  if (category === 'text') {
    if (CCCD_REGEX.test(trimmed)) {
      reasons.push('Phát hiện dãy 12 chữ số tương tự số CCCD/Định danh cá nhân.');
    }
    if (VN_PHONE_REGEX.test(trimmed)) {
      reasons.push('Phát hiện số điện thoại cá nhân trong văn bản.');
    }
    if (EMAIL_REGEX.test(trimmed)) {
      reasons.push('Phát hiện địa chỉ Email cá nhân trong văn bản.');
    }
  }

  return {
    isSensitive: reasons.length > 0,
    reasons,
  };
}

