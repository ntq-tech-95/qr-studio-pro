import { useState } from 'react';
import {
  Download,
  Monitor,
  CheckCircle2,
  X,
  ShieldCheck,
  ExternalLink,
  AlertTriangle,
  HardDriveDownload,
} from 'lucide-react';
import { APP_AUTHOR, APP_NAME, APP_VERSION } from '../utils/compliance';
import {
  getDesktopInstallers,
  getExternalReleasesPageUrl,
  type DesktopInstallerOption,
} from '../utils/downloadConfig';

interface DownloadDesktopModalProps {
  onClose: () => void;
}

export function DownloadDesktopModal({ onClose }: DownloadDesktopModalProps) {
  const installers = getDesktopInstallers();
  const releasesPageUrl = getExternalReleasesPageUrl();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleDownload = async (item: DesktopInstallerOption) => {
    setDownloadError(null);
    setDownloadMessage(null);
    setDownloadingId(item.id);

    try {
      // If relative path on same origin, verify availability before triggering download
      if (item.url.startsWith('./') || item.url.startsWith('/')) {
        const res = await fetch(item.url, { method: 'HEAD' });
        if (!res.ok) {
          setDownloadError(
            `Chưa tìm thấy tệp "${item.filename}" trên máy chủ web hiện tại. Hãy đặt tệp vào thư mục release/ (khi chạy cục bộ) hoặc cấu hình biến VITE_SETUP_DOWNLOAD_URL / VITE_PORTABLE_DOWNLOAD_URL trong tệp .env khi triển khai online.`
          );
          return;
        }
      }

      const link = document.createElement('a');
      link.href = item.url;
      link.download = item.filename;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadMessage(`Đang tải xuống ${item.filename}...`);
    } catch {
      // For cross-origin URLs (e.g. GitHub Releases / Google Drive), open directly
      window.open(item.url, '_blank', 'noopener,noreferrer');
      setDownloadMessage(`Đã mở liên kết tải ${item.filename}.`);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[88dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-sky-500 px-5 py-4 sm:px-6 sm:py-5 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
              <Monitor className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">
                Tải {APP_NAME} cho Windows (Desktop)
              </h2>
              <p className="text-xs text-indigo-100 mt-0.5">
                Phiên bản v{APP_VERSION} • Tác giả: <strong>{APP_AUTHOR}</strong> • Chạy 100% Offline không cần Internet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {installers.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                  item.recommended
                    ? 'border-indigo-300 bg-indigo-50/40 shadow-xs'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <HardDriveDownload className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>{item.title}</span>
                    </div>
                    {item.recommended && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-600 text-white shrink-0">
                        Khuyên dùng
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {item.subtitle} • <strong>{item.sizeLabel}</strong>
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
                    {item.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={downloadingId !== null}
                  onClick={() => handleDownload(item)}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                    item.recommended
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <Download className="w-4 h-4" />
                  {downloadingId === item.id ? 'Đang chuẩn bị tải...' : `Tải ${item.id === 'setup' ? 'Setup (.exe)' : 'Portable (.exe)'}`}
                </button>
              </div>
            ))}
          </div>

          {downloadMessage && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{downloadMessage}</span>
            </div>
          )}

          {downloadError && (
            <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{downloadError}</span>
            </div>
          )}

          {/* Windows SmartScreen note */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-[11px] text-slate-600 flex items-start gap-2.5 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-800">Lưu ý khi cài đặt trên Windows:</strong>{' '}
              Phần mềm 100% an toàn, không thu thập dữ liệu. Nếu Windows SmartScreen hiển thị cảnh báo vì tệp chưa ký chứng thư số thương mại, hãy nhấn <strong>More info</strong> → <strong>Run anyway</strong> để tiếp tục cài đặt.
            </div>
          </div>

          {releasesPageUrl && (
            <div className="flex justify-end">
              <a
                href={releasesPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
              >
                Xem tất cả phiên bản phát hành
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
