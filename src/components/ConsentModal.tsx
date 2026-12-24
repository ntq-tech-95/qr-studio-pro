import { useState } from 'react';
import { ShieldCheck, Lock, Scale, CheckCircle2, QrCode } from 'lucide-react';
import { APP_AUTHOR, APP_COPYRIGHT, APP_NAME, LEGAL_POLICY_VERSION } from '../utils/compliance';

interface ConsentModalProps {
  onAccept: () => void;
  onViewFullPolicy: () => void;
}

export function ConsentModal({ onAccept, onViewFullPolicy }: ConsentModalProps) {
  const [checked, setChecked] = useState(true);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[88dvh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        {/* Sticky Top Banner */}
        <div className="bg-gradient-to-r from-indigo-600 to-sky-500 px-4 py-3.5 sm:px-6 sm:py-4 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-tight">
                Chào mừng đến với {APP_NAME}
              </h2>
              <p className="text-[11px] sm:text-xs text-indigo-100 mt-0.5">
                Phát triển bởi <strong>{APP_AUTHOR}</strong> • Tuân thủ pháp luật Việt Nam
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Legal Highlights Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 text-xs text-slate-600 leading-relaxed">
          <p className="text-slate-700 font-medium">
            Trước khi bắt đầu sử dụng phần mềm, vui lòng nắm rõ các nguyên tắc tuân thủ pháp luật và bảo vệ dữ liệu sau:
          </p>

          <div className="space-y-2">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">
                  Bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP)
                </div>
                <p className="mt-0.5">
                  Phần mềm hoạt động <strong>100% cục bộ (Offline)</strong>. Không thu thập dữ liệu cá nhân, không ghi hình Webcam và không gửi lịch sử QR lên máy chủ nào. Bạn toàn quyền xóa dữ liệu trên máy bất cứ lúc nào.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <Scale className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">
                  Sử dụng hợp pháp (Luật An ninh mạng 2018 & Luật GDĐT 2023)
                </div>
                <p className="mt-0.5">
                  Nghiêm cấm tạo hoặc phát tán mã QR lừa đảo (phishing), chứa mã độc, giả mạo tổ chức/cá nhân hoặc nội dung trái pháp luật Việt Nam. Người dùng tự chịu trách nhiệm đối với nội dung mã QR mình tạo ra.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">
                  An toàn VietQR & Quét liên kết
                </div>
                <p className="mt-0.5">
                  Khi thanh toán bằng VietQR, luôn kiểm tra kỹ tên chủ tài khoản, ngân hàng và số tiền trên ứng dụng ngân hàng trước khi xác nhận. Cẩn trọng khi mở liên kết từ mã QR không rõ nguồn gốc.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Consent & Action Footer — Always visible on Mobile & Desktop */}
        <div className="shrink-0 bg-white border-t border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4 space-y-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
            />
            <span className="text-xs text-slate-700 leading-snug">
              Tôi đã đọc, hiểu và đồng ý tuân thủ{' '}
              <button
                type="button"
                onClick={onViewFullPolicy}
                className="text-indigo-600 font-semibold hover:underline cursor-pointer text-left inline"
              >
                Điều khoản sử dụng & Chính sách bảo vệ dữ liệu cá nhân (v{LEGAL_POLICY_VERSION})
              </button>
              .
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <span className="text-[11px] text-slate-400 font-medium text-center sm:text-left whitespace-nowrap">
              {APP_COPYRIGHT}
            </span>
            <button
              type="button"
              disabled={!checked}
              onClick={onAccept}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold shadow-sm whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Đồng ý & Bắt đầu sử dụng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
