import { APP_VERSION } from './compliance';

export interface DesktopInstallerOption {
  id: 'setup' | 'portable';
  title: string;
  subtitle: string;
  filename: string;
  sizeLabel: string;
  recommended?: boolean;
  url: string;
  highlights: string[];
}

export function getDesktopInstallers(): DesktopInstallerOption[] {
  const setupUrl =
    (import.meta.env.VITE_SETUP_DOWNLOAD_URL as string | undefined)?.trim() ||
    `./downloads/QR-Studio-Pro-${APP_VERSION}-Setup-x64.exe`;

  const portableUrl =
    (import.meta.env.VITE_PORTABLE_DOWNLOAD_URL as string | undefined)?.trim() ||
    `./downloads/QR-Studio-Pro-${APP_VERSION}-Portable-x64.exe`;

  return [
    {
      id: 'setup',
      title: 'Bộ cài đặt Windows (Setup .exe)',
      subtitle: `Phiên bản v${APP_VERSION} • Windows 10/11 (64-bit)`,
      filename: `QR-Studio-Pro-${APP_VERSION}-Setup-x64.exe`,
      sizeLabel: '~104 MB',
      recommended: true,
      url: setupUrl,
      highlights: [
        'Tùy chọn thư mục cài đặt linh hoạt',
        'Tự động tạo biểu tượng ngoài Desktop & Start Menu',
        'Lưu lịch sử bền vững trong thư mục hệ thống',
      ],
    },
    {
      id: 'portable',
      title: 'Bản chạy ngay (Portable .exe)',
      subtitle: `Phiên bản v${APP_VERSION} • Không cần cài đặt`,
      filename: `QR-Studio-Pro-${APP_VERSION}-Portable-x64.exe`,
      sizeLabel: '~104 MB',
      url: portableUrl,
      highlights: [
        'Mở là chạy ngay, không cần quyền Administrator',
        'Tiện mang theo trên USB để dùng trên nhiều máy tính',
        'Đầy đủ 100% tính năng tạo/quét QR, VietQR & PDF offline',
      ],
    },
  ];
}

export function getExternalReleasesPageUrl(): string {
  return (import.meta.env.VITE_RELEASES_PAGE_URL as string | undefined)?.trim() || '';
}
