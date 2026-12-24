import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link2,
  FileText,
  Landmark,
  Wifi,
  Contact,
  Mail,
  Phone,
  MessageSquare,
  Download,
  Copy,
  Check,
  BookmarkPlus,
  Eye,
  EyeOff,
  Search,
  Sparkles,
  FileCode2,
  ShieldAlert,
} from 'lucide-react';
import type {
  EmailPayload,
  HistoryItem,
  QRCategory,
  QRStyleConfig,
  SmsPayload,
  VCardPayload,
  VietQRPayload,
  WifiPayload,
} from '../types/qr';
import {
  buildEmailPayload,
  buildPhonePayload,
  buildSmsPayload,
  buildUrlPayload,
  buildVCardPayload,
  buildWifiPayload,
} from '../utils/qrPayload';
import {
  buildVietQRPayload,
  findBankByBin,
  formatVND,
  VIETNAM_BANKS,
} from '../utils/vietqr';
import { renderQRToBlob, renderQRToCanvas, renderQRToSVG } from '../utils/qrRenderer';
import { triggerBrowserDownload } from '../utils/batchExport';
import { detectSensitiveQRData } from '../utils/compliance';
import { StylePanel } from './StylePanel';

interface GeneratorTabProps {
  style: QRStyleConfig;
  onStyleChange: (next: QRStyleConfig) => void;
  onSaveHistory: (entry: Omit<HistoryItem, 'id' | 'createdAt'>) => void;
  initialLoadItem?: { content: string; category: QRCategory; label: string } | null;
  onClearInitialLoad?: () => void;
}

const CATEGORIES: Array<{
  id: QRCategory;
  label: string;
  icon: typeof Link2;
  badge?: string;
}> = [
  { id: 'url', label: 'Liên kết URL', icon: Link2 },
  { id: 'vietqr', label: 'VietQR Ngân hàng', icon: Landmark, badge: 'NAPAS' },
  { id: 'text', label: 'Văn bản', icon: FileText },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'vcard', label: 'Danh bạ', icon: Contact },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'phone', label: 'Điện thoại', icon: Phone },
  { id: 'sms', label: 'Tin nhắn SMS', icon: MessageSquare },
];

const QUICK_AMOUNTS = ['50000', '100000', '200000', '500000', '1000000'];

export function GeneratorTab({
  style,
  onStyleChange,
  onSaveHistory,
  initialLoadItem,
  onClearInitialLoad,
}: GeneratorTabProps) {
  const [category, setCategory] = useState<QRCategory>('url');

  // Form states for all 8 categories
  const [urlValue, setUrlValue] = useState('https://www.google.com');
  const [textValue, setTextValue] = useState('');
  const [wifi, setWifi] = useState<WifiPayload>({
    ssid: '',
    password: '',
    encryption: 'WPA',
    hidden: false,
  });
  const [showWifiPass, setShowWifiPass] = useState(false);

  const [vcard, setVcard] = useState<VCardPayload>({
    fullName: '',
    phone: '',
    email: '',
    organization: '',
    title: '',
    address: '',
    website: '',
  });
  const [email, setEmail] = useState<EmailPayload>({
    to: '',
    subject: '',
    body: '',
  });
  const [phone, setPhone] = useState('');
  const [sms, setSms] = useState<SmsPayload>({ phone: '', message: '' });

  const [vietqr, setVietqr] = useState<VietQRPayload>({
    bankBin: '970436', // Vietcombank
    accountNumber: '',
    accountName: '',
    amount: '',
    description: '',
    serviceCode: 'QRIBFTTA',
    stripDiacritics: true,
  });
  const [bankQuery, setBankQuery] = useState('');

  const [customTitle, setCustomTitle] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Load item sent from History tab
  useEffect(() => {
    if (!initialLoadItem) return;
    if (initialLoadItem.category === 'url') {
      setCategory('url');
      setUrlValue(initialLoadItem.content);
    } else {
      setCategory('text');
      setTextValue(initialLoadItem.content);
    }
    setCustomTitle(initialLoadItem.label);
    onClearInitialLoad?.();
  }, [initialLoadItem, onClearInitialLoad]);

  const filteredBanks = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    if (!q) return VIETNAM_BANKS;
    return VIETNAM_BANKS.filter(
      (b) =>
        b.shortName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.bin.includes(q)
    );
  }, [bankQuery]);

  const selectedBank = useMemo(
    () => findBankByBin(vietqr.bankBin),
    [vietqr.bankBin]
  );

  // Compute live QR payload string
  const qrPayload = useMemo(() => {
    switch (category) {
      case 'url':
        return buildUrlPayload(urlValue);
      case 'text':
        return textValue.trim();
      case 'wifi':
        return buildWifiPayload(wifi);
      case 'vcard':
        return buildVCardPayload(vcard);
      case 'email':
        return buildEmailPayload(email);
      case 'phone':
        return buildPhonePayload({ phone });
      case 'sms':
        return buildSmsPayload(sms);
      case 'vietqr':
        return buildVietQRPayload(vietqr);
      default:
        return '';
    }
  }, [category, urlValue, textValue, wifi, vcard, email, phone, sms, vietqr]);

  // Human-readable default label for history & filename
  const autoLabel = useMemo(() => {
    if (customTitle.trim()) return customTitle.trim();
    switch (category) {
      case 'url':
        return urlValue.trim() || 'Liên kết URL';
      case 'text':
        return textValue.trim().slice(0, 48) || 'Văn bản QR';
      case 'wifi':
        return wifi.ssid ? `Wi-Fi: ${wifi.ssid}` : 'Mạng Wi-Fi';
      case 'vcard':
        return vcard.fullName || vcard.phone || 'Danh bạ';
      case 'email':
        return email.to || 'Email';
      case 'phone':
        return phone || 'Số điện thoại';
      case 'sms':
        return sms.phone ? `SMS: ${sms.phone}` : 'Tin nhắn SMS';
      case 'vietqr': {
        const bName = selectedBank?.shortName || vietqr.bankBin;
        const amt = vietqr.amount ? ` - ${formatVND(vietqr.amount)}` : '';
        return `VietQR ${bName} ${vietqr.accountNumber}${amt}`.trim();
      }
      default:
        return 'Mã QR';
    }
  }, [category, customTitle, urlValue, textValue, wifi, vcard, email, phone, sms, vietqr, selectedBank]);

  const sensitiveAdvisory = useMemo(
    () => detectSensitiveQRData(category, qrPayload),
    [category, qrPayload]
  );

  // Render live QR preview on canvas whenever payload or style changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!qrPayload) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = 480;
        canvas.height = 480;
        ctx.clearRect(0, 0, 480, 480);
      }
      return;
    }

    let cancelled = false;
    const previewStyle: QRStyleConfig = {
      ...style,
      size: Math.min(style.size, 760),
    };
    renderQRToCanvas(canvas, qrPayload, previewStyle).catch(() => {
      if (!cancelled) {
        // Ignore transient render error
      }
    });
    return () => {
      cancelled = true;
    };
  }, [qrPayload, style]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const recordHistory = (source = 'Tạo đơn') => {
    if (!qrPayload) return;
    onSaveHistory({
      mode: 'generated',
      category,
      label: autoLabel,
      content: qrPayload,
      source,
    });
  };

  const makeSafeFilename = () => {
    const base = autoLabel
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    return base || 'QR_Studio_Pro';
  };

  const handleDownloadPNG = async () => {
    if (!qrPayload) return;
    const blob = await renderQRToBlob(qrPayload, style);
    triggerBrowserDownload(blob, `${makeSafeFilename()}.png`);
    recordHistory('Xuất PNG');
    showToast('Đã tải xuống ảnh PNG chất lượng cao!');
  };

  const handleDownloadSVG = () => {
    if (!qrPayload) return;
    const svg = renderQRToSVG(qrPayload, style);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerBrowserDownload(blob, `${makeSafeFilename()}.svg`);
    recordHistory('Xuất SVG');
    showToast('Đã tải xuống tệp vector SVG!');
  };

  const handleCopyImage = async () => {
    if (!qrPayload) return;
    try {
      const blob = await renderQRToBlob(qrPayload, style);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 1800);
      showToast('Đã sao chép ảnh QR vào Clipboard!');
    } catch {
      showToast('Trình duyệt không hỗ trợ sao chép ảnh trực tiếp, Thầy hãy dùng nút Tải PNG.');
    }
  };

  const handleCopyPayload = async () => {
    if (!qrPayload) return;
    await navigator.clipboard.writeText(qrPayload);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 1800);
  };

  const handleManualSaveHistory = () => {
    if (!qrPayload) return;
    recordHistory('Lưu thủ công');
    showToast('Đã lưu mã QR vào mục Lịch sử!');
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-colors';

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tạo mã QR tùy chỉnh</h2>
          <p className="text-sm text-slate-500">
            Hỗ trợ đầy đủ Liên kết, VietQR ngân hàng, Wi-Fi, Danh bạ, Email, SĐT & tùy biến giao diện sắc nét.
          </p>
        </div>
        {feedback && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium shadow-xs">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            {feedback}
          </div>
        )}
      </div>

      {/* Category Selector Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`relative flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-center transition-all cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20'
                  : 'bg-white text-slate-600 border-slate-200/90 hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              {cat.badge && (
                <span
                  className={`absolute top-1.5 right-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {cat.badge}
                </span>
              )}
              <Icon className="w-4.5 h-4.5" />
              <span className="text-xs font-semibold leading-tight">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Input Form + Style Customizer */}
        <div className="xl:col-span-7 space-y-6">
          {/* Content Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800">
                1. Nhập nội dung mã QR
              </h3>
              <span className="text-xs text-slate-400">
                Cập nhật xem trước tức thì
              </span>
            </div>

            {category === 'url' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Đường dẫn Website (URL)
                  </label>
                  <input
                    type="url"
                    value={urlValue}
                    onChange={(e) => setUrlValue(e.target.value)}
                    placeholder="https://example.com"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Tự động thêm tiền tố https:// nếu Thầy nhập tên miền trực tiếp.
                  </p>
                </div>
              </div>
            )}

            {category === 'text' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nội dung văn bản tự do
                </label>
                <textarea
                  rows={4}
                  value={textValue}
                  onChange={(e) => setTextValue(e.target.value)}
                  placeholder="Nhập ghi chú, thông báo, mã thiết bị, nội dung bài học..."
                  className={inputClass}
                />
              </div>
            )}

            {category === 'vietqr' && (
              <div className="space-y-4">
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Chuẩn <strong>EMVCo / NAPAS 247</strong> — quét được bằng mọi ứng dụng ngân hàng Việt Nam & ví điện tử.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Chọn ngân hàng thụ hưởng ({VIETNAM_BANKS.length} ngân hàng)
                  </label>
                  <div className="relative mb-2">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bankQuery}
                      onChange={(e) => setBankQuery(e.target.value)}
                      placeholder="Tìm nhanh: Vietcombank, MB, BIDV, Techcombank, Agribank..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                    />
                  </div>
                  <select
                    value={vietqr.bankBin}
                    onChange={(e) => setVietqr({ ...vietqr, bankBin: e.target.value })}
                    className={inputClass}
                  >
                    {filteredBanks.map((b) => (
                      <option key={b.bin} value={b.bin}>
                        {b.shortName} ({b.code}) — BIN {b.bin}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Số tài khoản / Số thẻ *
                    </label>
                    <input
                      type="text"
                      value={vietqr.accountNumber}
                      onChange={(e) =>
                        setVietqr({ ...vietqr, accountNumber: e.target.value })
                      }
                      placeholder="VD: 0123456789"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tên chủ tài khoản (hiển thị ghi chú)
                    </label>
                    <input
                      type="text"
                      value={vietqr.accountName}
                      onChange={(e) =>
                        setVietqr({
                          ...vietqr,
                          accountName: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="VD: NGUYEN VAN QUANG"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      Số tiền chuyển khoản (VNĐ — bỏ trống để người quét tự nhập)
                    </label>
                    {vietqr.amount && (
                      <span className="text-xs font-bold text-emerald-700">
                        {formatVND(vietqr.amount)}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={vietqr.amount}
                    onChange={(e) =>
                      setVietqr({
                        ...vietqr,
                        amount: e.target.value.replace(/[^\d]/g, ''),
                      })
                    }
                    placeholder="VD: 200000"
                    className={`${inputClass} font-mono`}
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {QUICK_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setVietqr({ ...vietqr, amount: amt })}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
                      >
                        {formatVND(amt)}
                      </button>
                    ))}
                    {vietqr.amount && (
                      <button
                        type="button"
                        onClick={() => setVietqr({ ...vietqr, amount: '' })}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-medium cursor-pointer"
                      >
                        Xóa số tiền
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nội dung chuyển khoản (tùy chọn)
                  </label>
                  <input
                    type="text"
                    maxLength={70}
                    value={vietqr.description}
                    onChange={(e) =>
                      setVietqr({ ...vietqr, description: e.target.value })
                    }
                    placeholder="VD: Dong hoc phi thang 12"
                    className={inputClass}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vietqr.stripDiacritics}
                        onChange={(e) =>
                          setVietqr({ ...vietqr, stripDiacritics: e.target.checked })
                        }
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      Tự động bỏ dấu tiếng Việt (tương thích 100% app ngân hàng)
                    </label>
                    <select
                      value={vietqr.serviceCode}
                      onChange={(e) =>
                        setVietqr({
                          ...vietqr,
                          serviceCode: e.target.value as 'QRIBFTTA' | 'QRIBFTTC',
                        })
                      }
                      className="text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-600"
                    >
                      <option value="QRIBFTTA">Chuyển tới Số Tài Khoản</option>
                      <option value="QRIBFTTC">Chuyển tới Số Thẻ</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {category === 'wifi' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tên mạng Wi-Fi (SSID) *
                    </label>
                    <input
                      type="text"
                      value={wifi.ssid}
                      onChange={(e) => setWifi({ ...wifi, ssid: e.target.value })}
                      placeholder="VD: PhongTinHoc_5G"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Chuẩn bảo mật
                    </label>
                    <select
                      value={wifi.encryption}
                      onChange={(e) =>
                        setWifi({
                          ...wifi,
                          encryption: e.target.value as WifiPayload['encryption'],
                        })
                      }
                      className={inputClass}
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Không có mật khẩu (Mở)</option>
                    </select>
                  </div>
                </div>

                {wifi.encryption !== 'nopass' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Mật khẩu Wi-Fi
                    </label>
                    <div className="relative">
                      <input
                        type={showWifiPass ? 'text' : 'password'}
                        value={wifi.password}
                        onChange={(e) =>
                          setWifi({ ...wifi, password: e.target.value })
                        }
                        placeholder="Nhập mật khẩu Wi-Fi"
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowWifiPass(!showWifiPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showWifiPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wifi.hidden}
                    onChange={(e) => setWifi({ ...wifi, hidden: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Đây là mạng Wi-Fi ẩn (Hidden SSID)
                </label>
              </div>
            )}

            {category === 'vcard' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    value={vcard.fullName}
                    onChange={(e) => setVcard({ ...vcard, fullName: e.target.value })}
                    placeholder="Nguyễn Văn A"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={vcard.phone}
                    onChange={(e) => setVcard({ ...vcard, phone: e.target.value })}
                    placeholder="0912 345 678"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    value={vcard.email}
                    onChange={(e) => setVcard({ ...vcard, email: e.target.value })}
                    placeholder="email@truonghoc.edu.vn"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Cơ quan / Trường học
                  </label>
                  <input
                    type="text"
                    value={vcard.organization}
                    onChange={(e) =>
                      setVcard({ ...vcard, organization: e.target.value })
                    }
                    placeholder="Trường THPT..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Chức vụ
                  </label>
                  <input
                    type="text"
                    value={vcard.title}
                    onChange={(e) => setVcard({ ...vcard, title: e.target.value })}
                    placeholder="Giáo viên Tin học"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Website
                  </label>
                  <input
                    type="url"
                    value={vcard.website}
                    onChange={(e) => setVcard({ ...vcard, website: e.target.value })}
                    placeholder="https://..."
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Địa chỉ
                  </label>
                  <input
                    type="text"
                    value={vcard.address}
                    onChange={(e) => setVcard({ ...vcard, address: e.target.value })}
                    placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {category === 'email' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Địa chỉ Email người nhận *
                  </label>
                  <input
                    type="email"
                    value={email.to}
                    onChange={(e) => setEmail({ ...email, to: e.target.value })}
                    placeholder="lienhe@domain.vn"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tiêu đề Email
                  </label>
                  <input
                    type="text"
                    value={email.subject}
                    onChange={(e) => setEmail({ ...email, subject: e.target.value })}
                    placeholder="VD: Liên hệ công việc"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nội dung soạn sẵn
                  </label>
                  <textarea
                    rows={3}
                    value={email.body}
                    onChange={(e) => setEmail({ ...email, body: e.target.value })}
                    placeholder="Kính gửi..."
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {category === 'phone' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Số điện thoại gọi nhanh *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912345678 hoặc +84912345678"
                  className={inputClass}
                />
              </div>
            )}

            {category === 'sms' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Số điện thoại nhận SMS *
                  </label>
                  <input
                    type="tel"
                    value={sms.phone}
                    onChange={(e) => setSms({ ...sms, phone: e.target.value })}
                    placeholder="0912345678"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nội dung tin nhắn
                  </label>
                  <textarea
                    rows={3}
                    value={sms.message}
                    onChange={(e) => setSms({ ...sms, message: e.target.value })}
                    placeholder="Nội dung tin nhắn soạn sẵn..."
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {/* Optional Custom Name for History & Download */}
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Tên ghi chú / Tên tệp xuất (tùy chọn)
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={`Mặc định: ${autoLabel}`}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </section>

          {/* Style Customizer Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
            <h3 className="text-sm font-bold text-slate-800 pb-3 mb-4 border-b border-slate-100">
              2. Tùy chỉnh giao diện, Logo & Khung chữ
            </h3>
            <StylePanel style={style} onChange={onStyleChange} />
          </section>
        </div>

        {/* Right: Sticky Live QR Preview & Actions */}
        <div className="xl:col-span-5 xl:sticky xl:top-6 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-800">Xem trước mã QR</h3>
              {qrPayload ? (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  Sẵn sàng quét
                </span>
              ) : (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70">
                  Chưa có nội dung
                </span>
              )}
            </div>

            {/* Canvas Container */}
            <div
              className={`rounded-2xl border border-slate-200/90 p-3.5 sm:p-5 flex items-center justify-center min-h-[240px] sm:min-h-[300px] ${
                style.transparentBg && style.frameStyle === 'none'
                  ? 'qr-checkerboard'
                  : 'bg-slate-50/70 qr-preview-box'
              }`}
            >
              {qrPayload ? (
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[340px] w-auto h-auto rounded-lg shadow-xs"
                />
              ) : (
                <div className="text-center text-slate-400 space-y-2 py-10">
                  <p className="text-sm font-medium text-slate-500">
                    Nhập thông tin ở bên trái để tạo mã QR
                  </p>
                  <p className="text-xs">
                    Mã QR sẽ tự động hiển thị sắc nét theo thời gian thực.
                  </p>
                </div>
              )}
            </div>

            {/* VietQR Quick Bank Summary Badge */}
            {category === 'vietqr' && qrPayload && (
              <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Ngân hàng:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedBank?.shortName || vietqr.bankBin}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Số tài khoản:</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {vietqr.accountNumber}
                  </span>
                </div>
                {vietqr.accountName && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Chủ TK:</span>
                    <span className="font-semibold text-slate-800">
                      {vietqr.accountName}
                    </span>
                  </div>
                )}
                {vietqr.amount && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Số tiền:</span>
                    <span className="font-bold text-emerald-700">
                      {formatVND(vietqr.amount)}
                    </span>
                  </div>
                )}
                <p className="text-[10px] text-slate-500 pt-1.5 mt-1 border-t border-slate-200/70 leading-relaxed">
                  Lưu ý an toàn: Luôn quét thử & đối chiếu đúng tên chủ tài khoản trên ứng dụng ngân hàng trước khi sử dụng hoặc xác nhận chuyển khoản.
                </p>
              </div>
            )}

            {/* Sensitive Personal Data Advisory (Decree 13/2023/ND-CP) */}
            {sensitiveAdvisory.isSensitive && (
              <div className="mt-4 rounded-xl bg-amber-50/80 border border-amber-200 p-3 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  Lưu ý bảo vệ dữ liệu cá nhân (NĐ 13/2023/NĐ-CP)
                </div>
                {sensitiveAdvisory.reasons.map((r, i) => (
                  <p key={i} className="leading-relaxed">
                    • {r}
                  </p>
                ))}
              </div>
            )}

            {/* Primary Download Buttons */}
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5 mt-5">
              <button
                type="button"
                disabled={!qrPayload}
                onClick={handleDownloadPNG}
                className="flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2.5 sm:px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:pointer-events-none text-white text-xs sm:text-sm font-semibold shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                Tải ảnh PNG
              </button>
              <button
                type="button"
                disabled={!qrPayload}
                onClick={handleDownloadSVG}
                className="flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2.5 sm:px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:pointer-events-none text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileCode2 className="w-4 h-4 shrink-0" />
                Tải Vector SVG
              </button>
            </div>

            {/* Secondary Actions */}
            <div className="grid grid-cols-2 gap-2.5 mt-2.5">
              <button
                type="button"
                disabled={!qrPayload}
                onClick={handleCopyImage}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 disabled:opacity-45 disabled:pointer-events-none text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedImg ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedImg ? 'Đã chép ảnh' : 'Chép ảnh QR'}
              </button>
              <button
                type="button"
                disabled={!qrPayload}
                onClick={handleManualSaveHistory}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 disabled:opacity-45 disabled:pointer-events-none text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Lưu vào lịch sử
              </button>
            </div>

            {/* Raw Payload Preview */}
            {qrPayload && (
              <div className="mt-4 pt-3.5 border-t border-slate-100">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-medium text-slate-400">
                    Chuỗi dữ liệu mã hóa ({qrPayload.length} ký tự)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPayload}
                    className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedPayload ? (
                      <>
                        <Check className="w-3 h-3" /> Đã chép
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Chép chuỗi
                      </>
                    )}
                  </button>
                </div>
                <div className="text-[11px] font-mono bg-slate-50 border border-slate-200/70 rounded-lg px-2.5 py-2 text-slate-600 break-all max-h-20 overflow-y-auto">
                  {qrPayload}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
