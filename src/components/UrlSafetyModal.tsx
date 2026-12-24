import { ShieldAlert, ShieldCheck, ExternalLink, X, Ban } from 'lucide-react';
import type { UrlSafetyReport } from '../utils/compliance';

interface UrlSafetyModalProps {
  report: UrlSafetyReport;
  onCancel: () => void;
  onConfirmOpen: (url: string) => void;
}

export function UrlSafetyModal({
  report,
  onCancel,
  onConfirmOpen,
}: UrlSafetyModalProps) {
  const isBlocked = !report.allowed || report.level === 'blocked';
  const isCaution = report.level === 'caution';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full max-h-[88dvh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`px-5 py-4 flex items-center justify-between shrink-0 ${
            isBlocked
              ? 'bg-rose-50 border-b border-rose-200'
              : isCaution
                ? 'bg-amber-50 border-b border-amber-200'
                : 'bg-emerald-50 border-b border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isBlocked ? (
              <Ban className="w-5 h-5 text-rose-600" />
            ) : isCaution ? (
              <ShieldAlert className="w-5 h-5 text-amber-600" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            )}
            <h3 className="text-sm font-bold text-slate-900">
              {isBlocked
                ? 'Liên kết bị chặn vì lý do an toàn'
                : isCaution
                  ? 'Cảnh báo an toàn trước khi mở liên kết'
                  : 'Xác nhận mở liên kết bên ngoài'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg hover:bg-black/5 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            {report.hostname && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Đích đến:</span>
                <span className="font-mono font-bold text-slate-800 truncate">
                  {report.hostname}
                </span>
              </div>
            )}
            <div className="text-[11px] font-mono text-slate-600 break-all pt-1 border-t border-slate-200/70">
              {report.rawUrl}
            </div>
          </div>

          {report.warnings.length > 0 ? (
            <ul className="space-y-1.5">
              {report.warnings.map((w, idx) => (
                <li
                  key={idx}
                  className={`p-2.5 rounded-lg border ${
                    isBlocked
                      ? 'bg-rose-50/80 border-rose-200 text-rose-800'
                      : 'bg-amber-50/80 border-amber-200 text-amber-900'
                  }`}
                >
                  • {w}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-600 leading-relaxed">
              Liên kết sử dụng giao thức chuẩn an toàn. Vẫn luôn kiểm tra kỹ tên miền để phòng tránh trang web giả mạo theo khuyến cáo an toàn thông tin.
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
            >
              Đóng
            </button>
            {!isBlocked && (
              <button
                type="button"
                onClick={() => onConfirmOpen(report.rawUrl)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white font-semibold cursor-pointer ${
                  isCaution
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {isCaution ? 'Tôi hiểu rủi ro, vẫn mở' : 'Mở liên kết'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
