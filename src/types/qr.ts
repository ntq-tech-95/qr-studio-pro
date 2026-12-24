export type QRCategory =
  | 'url'
  | 'text'
  | 'wifi'
  | 'vcard'
  | 'email'
  | 'phone'
  | 'sms'
  | 'vietqr'
  | 'cccd'
  | 'barcode';

export type DotStyle = 'square' | 'rounded' | 'dots' | 'diamond' | 'classy';
export type EyeStyle = 'square' | 'rounded' | 'circle';
export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type FrameStyle = 'none' | 'simple' | 'badge-bottom' | 'badge-top' | 'card';

export interface QRStyleConfig {
  size: number;
  margin: number;
  fgColor: string;
  fgGradientEnabled: boolean;
  fgColor2: string;
  bgColor: string;
  transparentBg: boolean;
  dotStyle: DotStyle;
  eyeStyle: EyeStyle;
  eyeColor: string;
  useCustomEyeColor: boolean;
  ecc: ErrorCorrectionLevel;
  logoDataUrl: string | null;
  logoSizeRatio: number; // 0.14 - 0.28
  frameStyle: FrameStyle;
  frameColor: string;
  frameText: string;
  frameTextColor: string;
}

export const DEFAULT_QR_STYLE: QRStyleConfig = {
  size: 1024,
  margin: 3,
  fgColor: '#0f172a',
  fgGradientEnabled: false,
  fgColor2: '#4f46e5',
  bgColor: '#ffffff',
  transparentBg: false,
  dotStyle: 'rounded',
  eyeStyle: 'rounded',
  eyeColor: '#4f46e5',
  useCustomEyeColor: false,
  ecc: 'M',
  logoDataUrl: null,
  logoSizeRatio: 0.2,
  frameStyle: 'none',
  frameColor: '#4f46e5',
  frameText: 'QUÉT MÃ QR',
  frameTextColor: '#ffffff',
};

export interface WifiPayload {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface VCardPayload {
  fullName: string;
  phone: string;
  email: string;
  organization: string;
  title: string;
  address: string;
  website: string;
}

export interface EmailPayload {
  to: string;
  subject: string;
  body: string;
}

export interface PhonePayload {
  phone: string;
}

export interface SmsPayload {
  phone: string;
  message: string;
}

export interface VietQRPayload {
  bankBin: string;
  accountNumber: string;
  accountName: string;
  amount: string;
  description: string;
  serviceCode: 'QRIBFTTA' | 'QRIBFTTC';
  stripDiacritics: boolean;
}

export interface ParsedQRResult {
  raw: string;
  category: QRCategory;
  format?: string;
  title: string;
  summary: string;
  details: Array<{ label: string; value: string; copyable?: boolean }>;
  actionUrl?: string;
  actionLabel?: string;
}

export interface HistoryItem {
  id: string;
  mode: 'generated' | 'scanned';
  category: QRCategory;
  label: string;
  content: string;
  createdAt: string; // ISO string
  source?: string; // e.g., 'Webcam', 'Tải ảnh', 'Clipboard', 'Tạo đơn', 'Hàng loạt'
}

export interface BatchRow {
  id: string;
  content: string;
  label: string;
  sublabel?: string;
  filename: string;
}

export type AppTab = 'generate' | 'batch' | 'scan' | 'history' | 'legal';
