import { describe, expect, it } from 'vitest';
import {
  buildEmailPayload,
  buildPhonePayload,
  buildSmsPayload,
  buildUrlPayload,
  buildVCardPayload,
  buildWifiPayload,
  parseQRContent,
} from '../utils/qrPayload';
import { buildVietQRPayload } from '../utils/vietqr';

describe('QR Payload Builders & Smart Parser', () => {
  it('auto-prefixes https:// for bare URLs and parses URLs back', () => {
    const url = buildUrlPayload('thpt.edu.vn/lich-hoc');
    expect(url).toBe('https://thpt.edu.vn/lich-hoc');

    const parsed = parseQRContent(url);
    expect(parsed.category).toBe('url');
    expect(parsed.actionUrl).toBe(url);
  });

  it('builds and parses Wi-Fi payloads with escaped characters', () => {
    const payload = buildWifiPayload({
      ssid: 'Phong;TinHoc',
      password: 'Pass:123\\4',
      encryption: 'WPA',
      hidden: true,
    });
    expect(payload).toContain('WIFI:T:WPA;');

    const parsed = parseQRContent(payload);
    expect(parsed.category).toBe('wifi');
    expect(parsed.details.find((d) => d.label.includes('SSID'))?.value).toBe('Phong;TinHoc');
    expect(parsed.details.find((d) => d.label === 'Mật khẩu')?.value).toBe('Pass:123\\4');
  });

  it('builds and parses vCard 3.0 contact payloads', () => {
    const payload = buildVCardPayload({
      fullName: 'Nguyễn Văn Quang',
      phone: '0912345678',
      email: 'quang@school.edu.vn',
      organization: 'Trường THPT',
      title: 'Giáo viên',
      address: 'Hà Nội',
      website: 'school.edu.vn',
    });
    expect(payload).toContain('BEGIN:VCARD');
    expect(payload).toContain('END:VCARD');

    const parsed = parseQRContent(payload);
    expect(parsed.category).toBe('vcard');
    expect(parsed.summary).toBe('Nguyễn Văn Quang');
  });

  it('builds and parses Email, Phone, and SMS payloads', () => {
    const mail = buildEmailPayload({
      to: 'test@example.com',
      subject: 'Xin chào',
      body: 'Nội dung',
    });
    expect(parseQRContent(mail).category).toBe('email');

    const tel = buildPhonePayload({ phone: '0987 654 321' });
    expect(tel).toBe('tel:0987654321');
    expect(parseQRContent(tel).category).toBe('phone');

    const sms = buildSmsPayload({ phone: '0987654321', message: 'Điểm danh' });
    expect(parseQRContent(sms).category).toBe('sms');
  });

  it('automatically recognizes VietQR inside smart parser', () => {
    const vqr = buildVietQRPayload({
      bankBin: '970415',
      accountNumber: '1010101010',
      accountName: '',
      amount: '100000',
      description: 'Test',
      serviceCode: 'QRIBFTTA',
      stripDiacritics: true,
    });
    const parsed = parseQRContent(vqr);
    expect(parsed.category).toBe('vietqr');
    expect(parsed.summary).toContain('VietinBank');
    expect(parsed.summary).toContain('1010101010');
  });

  it('parses Vietnam Chip Citizen ID (CCCD) QR codes accurately', () => {
    const cccdRaw =
      '001099012345|012345678|Nguyễn Văn An|15081999|Nam|Số 10 Phố Huế, Hai Bà Trưng, Hà Nội|20052021';
    const parsed = parseQRContent(cccdRaw, 'QR Code');
    expect(parsed.category).toBe('cccd');
    expect(parsed.summary).toContain('Nguyễn Văn An');
    expect(parsed.details.find((d) => d.label === 'Số CCCD')?.value).toBe('001099012345');
    expect(parsed.details.find((d) => d.label === 'Ngày sinh')?.value).toBe('15/08/1999');
    expect(parsed.details.find((d) => d.label === 'Ngày cấp')?.value).toBe('20/05/2021');
  });

  it('parses 1D barcodes including ISBN-13 books, GS1 Vietnam EAN-13, and Code 128', () => {
    const isbn = parseQRContent('9786041234567', 'EAN-13');
    expect(isbn.category).toBe('barcode');
    expect(isbn.title).toContain('ISBN-13');

    const vnProduct = parseQRContent('8934563138165', 'EAN-13');
    expect(vnProduct.category).toBe('barcode');
    expect(vnProduct.title).toContain('Việt Nam');

    const code128 = parseQRContent('TB-PHONGTINHOC-01', 'Code 128');
    expect(code128.category).toBe('barcode');
    expect(code128.format).toBe('Code 128');
  });
});
