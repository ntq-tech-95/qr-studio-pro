import { useState } from 'react';
import {
  ShieldCheck,
  Scale,
  Lock,
  Landmark,
  FileCode,
  Award,
  Trash2,
  CheckCircle2,
  Building2,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import {
  APP_AUTHOR,
  APP_COPYRIGHT,
  APP_NAME,
  APP_VERSION,
  LEGAL_POLICY_VERSION,
  OPEN_SOURCE_NOTICES,
  type LegalConsentRecord,
} from '../utils/compliance';
import { formatDateTimeVN } from '../utils/historyStore';

interface LegalTabProps {
  consent: LegalConsentRecord | null;
  historyCount: number;
  onEraseAllLocalData: () => void;
  onOpenUpdateModal: () => void;
}

type LegalSection = 'terms' | 'privacy' | 'vietqr' | 'licenses';

export function LegalTab({
  consent,
  historyCount,
  onEraseAllLocalData,
  onOpenUpdateModal,
}: LegalTabProps) {
  const [section, setSection] = useState<LegalSection>('terms');
  const [confirmErase, setConfirmErase] = useState(false);
  const [erasedNotice, setErasedNotice] = useState(false);

  const handleConfirmErase = () => {
    onEraseAllLocalData();
    setConfirmErase(false);
    setErasedNotice(true);
    setTimeout(() => setErasedNotice(false), 3500);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Giới thiệu Tác giả & Tuân thủ Chính sách Pháp luật
        </h2>
        <p className="text-sm text-slate-500">
          Thông tin bản quyền tác giả, điều khoản sử dụng, chính sách bảo vệ dữ liệu cá nhân và ghi nhận mã nguồn mở.
        </p>
      </div>

      {/* Author & Software Identity Card */}
      <section className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-sky-600 rounded-2xl p-6 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shrink-0">
              <QrCode className="w-8 h-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-bold tracking-tight">{APP_NAME}</h3>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/20">
                  Phiên bản v{APP_VERSION}
                </span>
              </div>
              <p className="text-sm text-indigo-100 mt-1">
                Phần mềm Tạo mã QR, VietQR chuẩn NAPAS, Tạo hàng loạt & Quét mã QR chuyên nghiệp
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs text-white/95">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Building2 className="w-4 h-4 text-sky-200" />
                  Tác giả: <strong className="text-white">{APP_AUTHOR}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-sky-200" />
                  {APP_COPYRIGHT}. Bảo lưu mọi quyền.
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white/12 backdrop-blur-xs border border-white/20 rounded-xl px-4 py-3 text-xs space-y-1 shrink-0">
            <div className="font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              Trạng thái chấp thuận pháp lý
            </div>
            <div className="text-indigo-100">
              Phiên bản điều khoản: <strong>v{LEGAL_POLICY_VERSION}</strong>
            </div>
            {consent?.acceptedAt && (
              <div className="text-indigo-100">
                Đã đồng ý lúc: {formatDateTimeVN(consent.acceptedAt)}
              </div>
            )}
            <button
              type="button"
              onClick={onOpenUpdateModal}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Kiểm tra cập nhật
            </button>
          </div>
        </div>
      </section>

      {/* Section Switcher Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {[
          { id: 'terms' as const, label: 'Điều khoản sử dụng', icon: Scale },
          { id: 'privacy' as const, label: 'Bảo vệ dữ liệu (NĐ 13)', icon: Lock },
          { id: 'vietqr' as const, label: 'An toàn VietQR & Quét mã', icon: Landmark },
          { id: 'licenses' as const, label: 'Bản quyền & Mã nguồn mở', icon: FileCode },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Section Content */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5 text-sm text-slate-700 leading-relaxed">
        {section === 'terms' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Scale className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">
                Điều khoản sử dụng & Trách nhiệm pháp lý
              </h3>
            </div>

            <div className="space-y-3 text-xs sm:text-sm">
              <div>
                <h4 className="font-bold text-slate-900 mb-1">
                  1. Tuân thủ pháp luật Việt Nam
                </h4>
                <p>
                  Người sử dụng cam kết sử dụng phần mềm <strong>{APP_NAME}</strong> (tác giả: <strong>{APP_AUTHOR}</strong>) đúng mục đích hợp pháp, tuân thủ nghiêm chỉnh <em>Luật An ninh mạng số 24/2018/QH14</em>, <em>Luật Giao dịch điện tử số 20/2023/QH15</em>, <em>Luật Sở hữu trí tuệ</em> và các văn bản quy phạm pháp luật hiện hành của nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-1">
                  2. Các hành vi bị nghiêm cấm
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-600">
                  <li>
                    Tạo, in ấn hoặc phát tán mã QR dẫn tới trang web lừa đảo (phishing), chiếm đoạt thông tin tài khoản ngân hàng, mã OTP hoặc tài sản của người khác.
                  </li>
                  <li>
                    Tạo mã QR phát tán phần mềm độc hại, virus, liên kết giả mạo cơ quan nhà nước, ngân hàng hoặc tổ chức/cá nhân khác.
                  </li>
                  <li>
                    Mã hóa và phát tán thông tin xuyên tạc, kích động, xâm phạm quyền riêng tư, danh dự, nhân phẩm hoặc vi phạm thuần phong mỹ tục.
                  </li>
                  <li>
                    Tự ý sửa đổi thông tin bản quyền tác giả <strong>{APP_AUTHOR}</strong> hoặc phân phối lại trái phép khi chưa có sự đồng ý bằng văn bản.
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-1">
                  3. Trách nhiệm người dùng & Giới hạn trách nhiệm
                </h4>
                <p className="text-slate-600">
                  Phần mềm là công cụ kỹ thuật hỗ trợ mã hóa và giải mã dữ liệu cục bộ. Người sử dụng hoàn toàn chịu trách nhiệm trước pháp luật về tính chính xác, hợp pháp của mọi nội dung mã QR mình tạo ra, lưu trữ hoặc chia sẻ. Tác giả <strong>{APP_AUTHOR}</strong> không chịu trách nhiệm đối với thiệt hại phát sinh từ việc người dùng nhập sai dữ liệu (số tài khoản, số tiền, đường dẫn) hoặc tự ý truy cập liên kết không đáng tin cậy từ bên thứ ba.
                </p>
              </div>
            </div>
          </div>
        )}

        {section === 'privacy' && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Lock className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                Chính sách Bảo mật & Bảo vệ Dữ liệu Cá nhân (Nghị định 13/2023/NĐ-CP)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-4 space-y-1">
                <div className="font-bold text-emerald-900">100% Xử lý cục bộ</div>
                <p className="text-emerald-800">
                  Mọi thao tác tạo QR, VietQR, đọc Excel/CSV và giải mã ảnh diễn ra hoàn toàn trên máy của bạn. Không gửi dữ liệu về máy chủ ngoài.
                </p>
              </div>
              <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-4 space-y-1">
                <div className="font-bold text-sky-900">Minh bạch quyền Camera</div>
                <p className="text-sky-800">
                  Camera chỉ bật khi bạn mở mục <strong>Quét mã QR</strong> và tự tắt ngay khi rời mục này. Khung hình chỉ đọc tức thời trong RAM và hủy ngay lập tức.
                </p>
              </div>
              <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/80 p-4 space-y-1">
                <div className="font-bold text-indigo-900">Toàn quyền kiểm soát</div>
                <p className="text-indigo-800">
                  Bạn có đầy đủ quyền xem, xuất bản sao (Excel/CSV) và xóa vĩnh viễn toàn bộ dữ liệu cá nhân theo Điều 9 Nghị định 13/2023/NĐ-CP.
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs sm:text-sm text-slate-600">
              <h4 className="font-bold text-slate-900">
                Phạm vi lưu trữ dữ liệu trên thiết bị người dùng
              </h4>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Lịch sử tạo & quét mã QR:</strong> Lưu cục bộ trong <code>localStorage</code> của trình duyệt (và tệp JSON trong thư mục <code>userData</code> trên máy khi chạy bản Desktop Windows) để tiện tra cứu lại.
                </li>
                <li>
                  <strong>Trạng thái chấp thuận điều khoản:</strong> Lưu cục bộ để ghi nhận phiên bản điều khoản đã đồng ý.
                </li>
                <li>
                  <strong>Không sử dụng Cookie theo dõi, quảng cáo hay phân tích hành vi (Zero Telemetry).</strong>
                </li>
              </ul>
            </div>

            {/* Right to Erasure Control */}
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-bold text-rose-900">
                  Thực thi quyền xóa dữ liệu cá nhân (Điều 9 — Nghị định 13/2023/NĐ-CP)
                </div>
                <p className="text-rose-700 mt-0.5">
                  Xóa sạch toàn bộ lịch sử tạo/quét mã QR ({historyCount} bản ghi) lưu trên thiết bị này.
                </p>
              </div>

              {!confirmErase ? (
                <button
                  type="button"
                  onClick={() => setConfirmErase(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa toàn bộ dữ liệu cục bộ
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleConfirmErase}
                    className="px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Xác nhận xóa vĩnh viễn
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmErase(false)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-medium cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>

            {erasedNotice && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                Đã xóa sạch toàn bộ dữ liệu lịch sử lưu trên thiết bị!
              </div>
            )}
          </div>
        )}

        {section === 'vietqr' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Landmark className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                Quy định An toàn VietQR & Bảo vệ người dùng khi quét mã
              </h3>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate-600">
              <div>
                <h4 className="font-bold text-slate-900 mb-1">
                  1. Nguyên tắc tạo mã VietQR (Chuẩn EMVCo / NAPAS 247)
                </h4>
                <p>
                  {APP_NAME} chỉ thực hiện mã hóa chuỗi ký tự thanh toán theo tiêu chuẩn kỹ thuật mở <strong>EMVCo Merchant Presented Mode</strong> & <strong>NAPAS IBFT 247</strong> (kèm kiểm tra toàn vẹn CRC-16/CCITT-FALSE). Phần mềm <strong>không</strong> kết nối trực tiếp hệ thống ngân hàng, không cung cấp dịch vụ trung gian thanh toán và không lưu trữ mật khẩu hay mã PIN tài khoản.
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-1">
                  2. Khuyến cáo an toàn giao dịch tài chính
                </h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Kiểm tra kỹ <strong>mã ngân hàng, số tài khoản, số tiền</strong> ngay sau khi tạo mã VietQR bằng cách quét thử trên ứng dụng ngân hàng chính thức trước khi in dán hoặc chia sẻ.
                  </li>
                  <li>
                    Người chuyển khoản luôn phải đối chiếu đúng <strong>Tên chủ tài khoản hiển thị trên app ngân hàng</strong> trước khi bấm xác nhận OTP / sinh trắc học.
                  </li>
                  <li>
                    Không dán đè hoặc công khai mã QR ở nơi dễ bị kẻ xấu tráo đổi mã giả mạo.
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-1">
                  3. Cơ chế bảo vệ tích hợp khi quét liên kết (URL Safety Check)
                </h4>
                <p>
                  Phần mềm tự động kiểm tra mọi đường dẫn giải mã được trước khi mở trình duyệt: chặn các giao thức thực thi nguy hiểm (<code>javascript:</code>, <code>file:</code>, <code>data:</code>), đồng thời hiển thị cảnh báo nếu phát hiện giao thức HTTP không mã hóa, địa chỉ IP trực tiếp, tên miền rút gọn hoặc liên kết tải tệp thực thi (<code>.exe</code>, <code>.apk</code>...).
                </p>
              </div>
            </div>
          </div>
        )}

        {section === 'licenses' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">
                Thông tin Bản quyền & Ghi nhận Thư viện Mã nguồn mở
              </h3>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                {APP_NAME} v{APP_VERSION} — {APP_COPYRIGHT}
              </div>
              <p className="text-slate-600">
                Thiết kế & phát triển bởi <strong>{APP_AUTHOR}</strong>. Phần mềm sử dụng các thành phần mã nguồn mở dưới đây theo đúng giấy phép tương ứng (tuân thủ Luật Sở hữu trí tuệ & điều khoản mã nguồn mở quốc tế):
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-4">Thư viện</th>
                    <th className="py-2.5 px-4 w-36">Giấy phép</th>
                    <th className="py-2.5 px-4">Vai trò trong phần mềm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {OPEN_SOURCE_NOTICES.map((pkg) => (
                    <tr key={pkg.name} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-semibold text-slate-800">
                        {pkg.name}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-[11px] font-semibold">
                          {pkg.license}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{pkg.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
