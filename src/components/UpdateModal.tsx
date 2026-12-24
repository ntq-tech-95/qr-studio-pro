import { useEffect, useState } from 'react';
import {
  RefreshCw,
  Download,
  CheckCircle2,
  Sparkles,
  X,
  ExternalLink,
  AlertCircle,
  WifiOff,
  Loader2,
  Rocket,
} from 'lucide-react';
import { APP_AUTHOR, APP_NAME } from '../utils/compliance';
import { formatDateTimeVN } from '../utils/historyStore';
import type { UpdateCheckResult } from '../utils/updater';

interface UpdateModalProps {
  isElectron: boolean;
  checking: boolean;
  result: UpdateCheckResult | null;
  autoCheckEnabled: boolean;
  onToggleAutoCheck: (enabled: boolean) => void;
  onCheckNow: () => void;
  onClose: () => void;
}

export function UpdateModal({
  isElectron,
  checking,
  result,
  autoCheckEnabled,
  onToggleAutoCheck,
  onCheckNow,
  onClose,
}: UpdateModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isElectron || !window.electronAPI?.onUpdateProgress) return;
    const unsubscribe = window.electronAPI.onUpdateProgress((info) => {
      setDownloadPercent(info.percent);
    });
    return () => unsubscribe();
  }, [isElectron]);

  const handleDesktopAutoInstall = async (url: string, filename: string) => {
    if (!window.electronAPI?.downloadAndInstallUpdate) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    setDownloading(true);
    setDownloadPercent(0);
    setDownloadError(null);
    try {
      const res = await window.electronAPI.downloadAndInstallUpdate(url, filename);
      if (!res.ok) {
        setDownloadError(res.error || 'Không thể tải tệp cập nhật.');
        setDownloading(false);
      }
    } catch {
      setDownloadError('Quá trình tải bản cập nhật gặp sự cố. Thầy có thể tải thủ công từ trang Releases.');
      setDownloading(false);
    }
  };

  const handleWebHardReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {
      // ignore
    }
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  };

  const openExternal = (url: string) => {
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const isUpdateAvailable = result?.status === 'update-available';
  const isUpToDate = result?.status === 'up-to-date';
  const isOffline = result?.status === 'offline';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full max-h-[88dvh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-sky-500 px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">
                Cập nhật phần mềm {APP_NAME}
              </h2>
              <p className="text-xs text-indigo-100 mt-0.5">
                Phát hành chính thức bởi <strong>{APP_AUTHOR}</strong> trên GitHub Releases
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
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs">
          {/* Version comparison strip */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Phiên bản hiện tại</div>
              <div className="text-base font-bold text-slate-900 mt-0.5 font-mono">
                v{result?.currentVersion || '1.0.0'}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Phiên bản mới nhất</div>
              <div className="text-base font-bold text-indigo-600 mt-0.5 font-mono">
                {checking ? '...' : result ? `v${result.latestVersion}` : '—'}
              </div>
            </div>
          </div>

          {/* Status Banner */}
          {checking ? (
            <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 flex items-center gap-3 text-indigo-800 font-medium">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>Đang kiểm tra phiên bản mới từ GitHub Releases...</span>
            </div>
          ) : isUpdateAvailable ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
              <div className="flex items-center gap-2 font-bold text-emerald-900">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Đã có phiên bản mới v{result.latestVersion}!</span>
              </div>
              {result.publishedAt && (
                <div className="text-[11px] text-emerald-800">
                  Ngày phát hành: {formatDateTimeVN(result.publishedAt)}
                </div>
              )}
              {result.releaseNotes && (
                <div className="mt-2 rounded-lg bg-white/80 border border-emerald-200/70 p-2.5 text-[11px] text-slate-700 whitespace-pre-wrap max-h-32 overflow-y-auto">
                  {result.releaseNotes}
                </div>
              )}
            </div>
          ) : isUpToDate ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-2.5 text-emerald-800 font-medium">
              <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
              <div>
                <div className="font-bold text-emerald-900">
                  Bạn đang sử dụng phiên bản mới nhất!
                </div>
                <div className="text-[11px] mt-0.5">
                  Kiểm tra lần cuối: {formatDateTimeVN(result.checkedAt)}
                </div>
              </div>
            </div>
          ) : isOffline ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-amber-900">
              <WifiOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{result?.errorMessage}</span>
            </div>
          ) : result?.errorMessage ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{result.errorMessage}</span>
            </div>
          ) : null}

          {/* Desktop Auto-Download Progress */}
          {downloading && (
            <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3.5 space-y-2">
              <div className="flex items-center justify-between font-semibold text-indigo-800">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Đang tải bộ cài mới...
                </span>
                <span className="font-mono">{downloadPercent}%</span>
              </div>
              <div className="w-full h-2 bg-white rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-150"
                  style={{ width: `${downloadPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-indigo-700">
                Sau khi tải xong, trình cài đặt sẽ tự động mở để cập nhật.
              </p>
            </div>
          )}

          {downloadError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-800">
              {downloadError}
            </div>
          )}

          {/* Action Buttons when Update Available */}
          {isUpdateAvailable && !downloading && (
            <div className="space-y-2">
              {isElectron ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {result.setupDownloadUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDesktopAutoInstall(
                          result.setupDownloadUrl!,
                          result.setupFilename ||
                            `QR-Studio-Pro-${result.latestVersion}-Setup-x64.exe`
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Tự động tải & Cài Setup
                    </button>
                  )}
                  {result.portableDownloadUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDesktopAutoInstall(
                          result.portableDownloadUrl!,
                          result.portableFilename ||
                            `QR-Studio-Pro-${result.latestVersion}-Portable-x64.exe`
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Tải bản Portable mới
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleWebHardReload}
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Cập nhật bản Web ngay
                  </button>
                  {result.setupDownloadUrl && (
                    <button
                      type="button"
                      onClick={() => openExternal(result.setupDownloadUrl!)}
                      className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Tải Windows v{result.latestVersion}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Auto-check preference toggle */}
          <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 cursor-pointer">
            <span className="text-slate-700 font-medium">
              Tự động kiểm tra phiên bản mới khi mở phần mềm
            </span>
            <input
              type="checkbox"
              checked={autoCheckEnabled}
              onChange={(e) => onToggleAutoCheck(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>

          {/* Footer actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            {result?.releaseUrl ? (
              <button
                type="button"
                onClick={() => openExternal(result.releaseUrl!)}
                className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-semibold cursor-pointer"
              >
                Trang Releases
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={checking || downloading}
                onClick={onCheckNow}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-semibold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                Kiểm tra lại
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
