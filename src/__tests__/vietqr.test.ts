import { describe, expect, it } from 'vitest';
import {
  buildVietQRPayload,
  computeCRC16CCITT,
  findBankByBin,
  formatVND,
  parseVietQR,
  stripVietnameseDiacritics,
} from '../utils/vietqr';

describe('VietQR (NAPAS 247 / EMVCo)', () => {
  it('computes standard CRC-16/CCITT-FALSE accurately', () => {
    // Classic CRC-16/CCITT-FALSE test vector: "123456789" => 0x29B1
    expect(computeCRC16CCITT('123456789')).toBe('29B1');
  });

  it('strips Vietnamese diacritics cleanly for bank compatibility', () => {
    expect(stripVietnameseDiacritics('Đóng học phí lớp 12A1 — Nguyễn Văn Quang')).toBe(
      'Dong hoc phi lop 12A1 Nguyen Van Quang'
    );
  });

  it('builds and round-trip decodes a static VietQR code', () => {
    const payload = buildVietQRPayload({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountName: 'NGUYEN VAN QUANG',
      amount: '',
      description: '',
      serviceCode: 'QRIBFTTA',
      stripDiacritics: true,
    });

    expect(payload.startsWith('000201010211')).toBe(true);
    expect(payload).toContain('A000000727');
    expect(payload).toContain('970436');
    expect(payload).toContain('0123456789');

    const decoded = parseVietQR(payload);
    expect(decoded).not.toBeNull();
    expect(decoded?.bankBin).toBe('970436');
    expect(decoded?.bankName).toContain('Vietcombank');
    expect(decoded?.accountNumber).toBe('0123456789');
    expect(decoded?.amount).toBeUndefined();
    expect(decoded?.crcValid).toBe(true);
  });

  it('builds and round-trip decodes a dynamic VietQR code with amount and memo', () => {
    const payload = buildVietQRPayload({
      bankBin: '970422',
      accountNumber: '88889999',
      accountName: '',
      amount: '250000',
      description: 'Đóng tiền quỹ lớp',
      serviceCode: 'QRIBFTTA',
      stripDiacritics: true,
    });

    // Dynamic Point of Initiation Method = 12
    expect(payload.startsWith('000201010212')).toBe(true);

    const decoded = parseVietQR(payload);
    expect(decoded).not.toBeNull();
    expect(decoded?.bankName).toContain('MB Bank');
    expect(decoded?.accountNumber).toBe('88889999');
    expect(decoded?.amount).toBe('250000');
    expect(decoded?.description).toBe('Dong tien quy lop');
    expect(decoded?.crcValid).toBe(true);
  });

  it('detects tampered CRC in VietQR payload', () => {
    const payload = buildVietQRPayload({
      bankBin: '970418',
      accountNumber: '123123123',
      accountName: '',
      amount: '50000',
      description: 'Test',
      serviceCode: 'QRIBFTTA',
      stripDiacritics: true,
    });

    const corrupted = payload.slice(0, -1) + (payload.endsWith('0') ? '1' : '0');
    const decoded = parseVietQR(corrupted);
    expect(decoded).not.toBeNull();
    expect(decoded?.crcValid).toBe(false);
  });

  it('looks up major Vietnamese banks and formats VND', () => {
    expect(findBankByBin('970407')?.shortName).toBe('Techcombank');
    expect(formatVND('1500000')).toContain('1.500.000');
  });
});
