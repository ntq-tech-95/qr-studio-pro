import type { VietQRPayload } from '../types/qr';

export interface VietnamBank {
  bin: string;
  shortName: string;
  name: string;
  code: string;
}

export const VIETNAM_BANKS: VietnamBank[] = [
  { bin: '970436', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại thương Việt Nam', code: 'VCB' },
  { bin: '970415', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công thương Việt Nam', code: 'ICB' },
  { bin: '970418', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam', code: 'BIDV' },
  { bin: '970405', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn', code: 'VBA' },
  { bin: '970422', shortName: 'MB Bank', name: 'Ngân hàng TMCP Quân đội', code: 'MB' },
  { bin: '970407', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ thương Việt Nam', code: 'TCB' },
  { bin: '970416', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu', code: 'ACB' },
  { bin: '970432', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng', code: 'VPB' },
  { bin: '970423', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong', code: 'TPB' },
  { bin: '970403', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín', code: 'STB' },
  { bin: '970437', shortName: 'HDBank', name: 'Ngân hàng TMCP Phát triển TP.HCM', code: 'HDB' },
  { bin: '970441', shortName: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam', code: 'VIB' },
  { bin: '970443', shortName: 'SHB', name: 'Ngân hàng TMCP Sài Gòn - Hà Nội', code: 'SHB' },
  { bin: '970431', shortName: 'Eximbank', name: 'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam', code: 'EIB' },
  { bin: '970426', shortName: 'MSB', name: 'Ngân hàng TMCP Hàng Hải Việt Nam', code: 'MSB' },
  { bin: '970448', shortName: 'OCB', name: 'Ngân hàng TMCP Phương Đông', code: 'OCB' },
  { bin: '970440', shortName: 'SeABank', name: 'Ngân hàng TMCP Đông Nam Á', code: 'SEAB' },
  { bin: '970449', shortName: 'LPBank', name: 'Ngân hàng TMCP Lộc Phát Việt Nam', code: 'LPB' },
  { bin: '970428', shortName: 'Nam A Bank', name: 'Ngân hàng TMCP Nam Á', code: 'NAB' },
  { bin: '970425', shortName: 'ABBANK', name: 'Ngân hàng TMCP An Bình', code: 'ABB' },
  { bin: '970409', shortName: 'Bac A Bank', name: 'Ngân hàng TMCP Bắc Á', code: 'BAB' },
  { bin: '970454', shortName: 'BVBank', name: 'Ngân hàng TMCP Bản Việt', code: 'VCCB' },
  { bin: '970427', shortName: 'VietABank', name: 'Ngân hàng TMCP Việt Á', code: 'VAB' },
  { bin: '970433', shortName: 'VietBank', name: 'Ngân hàng TMCP Việt Nam Thương Tín', code: 'VIETBANK' },
  { bin: '970419', shortName: 'NCB', name: 'Ngân hàng TMCP Quốc Dân', code: 'NCB' },
  { bin: '970452', shortName: 'KienlongBank', name: 'Ngân hàng TMCP Kiên Long', code: 'KLB' },
  { bin: '970430', shortName: 'PGBank', name: 'Ngân hàng TMCP Thịnh vượng và Phát triển', code: 'PGB' },
  { bin: '970412', shortName: 'PVcomBank', name: 'Ngân hàng TMCP Đại Chúng Việt Nam', code: 'PVCB' },
  { bin: '970414', shortName: 'OceanBank', name: 'Ngân hàng TMCP Đại Dương', code: 'OCEANBANK' },
  { bin: '970406', shortName: 'DongA Bank', name: 'Ngân hàng TMCP Đông Á', code: 'DOB' },
  { bin: '970429', shortName: 'SCB', name: 'Ngân hàng TMCP Sài Gòn', code: 'SCB' },
  { bin: '970400', shortName: 'SaigonBank', name: 'Ngân hàng TMCP Sài Gòn Công Thương', code: 'SGICB' },
  { bin: '970438', shortName: 'BaoViet Bank', name: 'Ngân hàng TMCP Bảo Việt', code: 'BVB' },
  { bin: '970424', shortName: 'Shinhan Bank', name: 'Ngân hàng TNHH MTV Shinhan Việt Nam', code: 'SHBVN' },
  { bin: '970457', shortName: 'Woori Bank', name: 'Ngân hàng TNHH MTV Woori Việt Nam', code: 'WVN' },
  { bin: '970458', shortName: 'UOB', name: 'Ngân hàng United Overseas Bank Việt Nam', code: 'UOB' },
  { bin: '422589', shortName: 'CIMB', name: 'Ngân hàng TNHH MTV CIMB Việt Nam', code: 'CIMB' },
  { bin: '546034', shortName: 'CAKE by VPBank', name: 'Ngân hàng số CAKE by VPBank', code: 'CAKE' },
  { bin: '546035', shortName: 'Ubank by VPBank', name: 'Ngân hàng số Ubank by VPBank', code: 'UBANK' },
  { bin: '963388', shortName: 'Timo', name: 'Ngân hàng số Timo by BVBank', code: 'TIMO' },
  { bin: '971005', shortName: 'ViettelMoney', name: 'Tổng Công ty Dịch vụ số Viettel', code: 'VTLMONEY' },
  { bin: '971011', shortName: 'VNPT Money', name: 'VNPT Money', code: 'VNPTMONEY' },
];

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function utf8ByteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}

function tlv(tag: string, value: string): string {
  const len = utf8ByteLength(value);
  if (len === 0) return '';
  return `${tag}${len.toString().padStart(2, '0')}${value}`;
}

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) as required by EMVCo QR & NAPAS VietQR
 */
export function computeCRC16CCITT(data: string): string {
  const bytes = new TextEncoder().encode(data);
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generate a standard EMVCo / NAPAS 247 VietQR payload string.
 */
export function buildVietQRPayload(payload: VietQRPayload): string {
  const bankBin = payload.bankBin.replace(/\D/g, '').trim();
  const accountNumber = payload.accountNumber.replace(/\s+/g, '').trim();
  if (!bankBin || !accountNumber) return '';

  const cleanAmount = payload.amount.replace(/[^\d]/g, '').replace(/^0+/, '');
  const isDynamic = cleanAmount.length > 0;
  const serviceCode = payload.serviceCode || 'QRIBFTTA';

  // Tag 38: Merchant Account Information (NAPAS VietQR)
  const beneficiaryOrg = tlv('00', bankBin) + tlv('01', accountNumber);
  const merchantInfo =
    tlv('00', 'A000000727') +
    tlv('01', beneficiaryOrg) +
    tlv('02', serviceCode);

  let raw = '';
  raw += tlv('00', '01'); // Payload Format Indicator
  raw += tlv('01', isDynamic ? '12' : '11'); // 11=Static, 12=Dynamic
  raw += tlv('38', merchantInfo);
  raw += tlv('53', '704'); // VND currency code
  if (isDynamic) {
    raw += tlv('54', cleanAmount);
  }
  raw += tlv('58', 'VN');

  const rawDesc = payload.description.trim();
  if (rawDesc) {
    const formattedDesc = (
      payload.stripDiacritics ? stripVietnameseDiacritics(rawDesc) : rawDesc
    ).slice(0, 70);
    if (formattedDesc) {
      raw += tlv('62', tlv('08', formattedDesc));
    }
  }

  // Append CRC tag header and compute CRC-16
  const payloadForCrc = `${raw}6304`;
  const crc = computeCRC16CCITT(payloadForCrc);
  return `${payloadForCrc}${crc}`;
}

export interface DecodedVietQR {
  bankBin: string;
  bankName: string;
  accountNumber: string;
  serviceCode: string;
  amount?: string;
  description?: string;
  crcValid: boolean;
}

function parseTLV(str: string): Record<string, string> {
  const result: Record<string, string> = {};
  let i = 0;
  while (i + 4 <= str.length) {
    const tag = str.slice(i, i + 2);
    const len = parseInt(str.slice(i + 2, i + 4), 10);
    if (Number.isNaN(len) || len < 0 || i + 4 + len > str.length) break;
    result[tag] = str.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return result;
}

export function findBankByBin(bin: string): VietnamBank | undefined {
  return VIETNAM_BANKS.find((b) => b.bin === bin);
}

/**
 * Detect and decode a VietQR EMVCo string. Returns null if not a VietQR code.
 */
export function parseVietQR(raw: string): DecodedVietQR | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('000201') || trimmed.length < 30) return null;

  const top = parseTLV(trimmed);
  const tag38 = top['38'];
  if (!tag38) return null;

  const merchant = parseTLV(tag38);
  if (merchant['00']?.toUpperCase() !== 'A000000727') return null;

  const org = parseTLV(merchant['01'] || '');
  const bankBin = org['00'] || '';
  const accountNumber = org['01'] || '';
  if (!bankBin || !accountNumber) return null;

  const additional = top['62'] ? parseTLV(top['62']) : {};
  const crcIndex = trimmed.lastIndexOf('6304');
  let crcValid = false;
  if (crcIndex !== -1 && trimmed.length === crcIndex + 8) {
    const expected = computeCRC16CCITT(trimmed.slice(0, crcIndex + 4));
    const actual = trimmed.slice(crcIndex + 4).toUpperCase();
    crcValid = expected === actual;
  }

  const bank = findBankByBin(bankBin);
  return {
    bankBin,
    bankName: bank ? `${bank.shortName} (${bank.code})` : `Ngân hàng BIN ${bankBin}`,
    accountNumber,
    serviceCode: merchant['02'] || 'QRIBFTTA',
    amount: top['54'],
    description: additional['08'],
    crcValid,
  };
}

export function formatVND(amountStr: string): string {
  const digits = amountStr.replace(/[^\d]/g, '');
  if (!digits) return '';
  return `${Number(digits).toLocaleString('vi-VN')} ₫`;
}
