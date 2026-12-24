import { useRef, useState } from 'react';
import {
  Palette,
  ImagePlus,
  Trash2,
  Frame,
  RotateCcw,
  Sparkles,
  Bookmark,
  Plus,
} from 'lucide-react';
import {
  DEFAULT_QR_STYLE,
  type DotStyle,
  type ErrorCorrectionLevel,
  type EyeStyle,
  type FrameStyle,
  type QRStyleConfig,
} from '../types/qr';
import {
  deleteStyleTemplate,
  loadStyleTemplates,
  saveStyleTemplate,
  type SavedStyleTemplate,
} from '../utils/styleTemplates';

interface StylePanelProps {
  style: QRStyleConfig;
  onChange: (next: QRStyleConfig) => void;
  compact?: boolean;
}

const STYLE_PRESETS: Array<{
  name: string;
  swatch: string;
  patch: Partial<QRStyleConfig>;
}> = [
  {
    name: 'Cổ điển',
    swatch: '#0f172a',
    patch: {
      fgColor: '#0f172a',
      fgGradientEnabled: false,
      bgColor: '#ffffff',
      transparentBg: false,
      dotStyle: 'square',
      eyeStyle: 'square',
      useCustomEyeColor: false,
      frameStyle: 'none',
    },
  },
  {
    name: 'Indigo Hiện đại',
    swatch: 'linear-gradient(135deg,#4f46e5,#0ea5e9)',
    patch: {
      fgColor: '#312e81',
      fgGradientEnabled: true,
      fgColor2: '#0284c7',
      bgColor: '#ffffff',
      transparentBg: false,
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      useCustomEyeColor: true,
      eyeColor: '#4f46e5',
      frameStyle: 'badge-bottom',
      frameColor: '#4f46e5',
      frameText: 'QUÉT MÃ QR',
      frameTextColor: '#ffffff',
    },
  },
  {
    name: 'VietQR Thanh toán',
    swatch: 'linear-gradient(135deg,#059669,#0d9488)',
    patch: {
      fgColor: '#064e3b',
      fgGradientEnabled: true,
      fgColor2: '#0d9488',
      bgColor: '#ffffff',
      transparentBg: false,
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      useCustomEyeColor: true,
      eyeColor: '#059669',
      frameStyle: 'badge-bottom',
      frameColor: '#059669',
      frameText: 'QUÉT ĐỂ CHUYỂN KHOẢN',
      frameTextColor: '#ffffff',
    },
  },
  {
    name: 'Chấm tròn Tối giản',
    swatch: '#e11d48',
    patch: {
      fgColor: '#1e293b',
      fgGradientEnabled: false,
      bgColor: '#ffffff',
      transparentBg: false,
      dotStyle: 'dots',
      eyeStyle: 'circle',
      useCustomEyeColor: true,
      eyeColor: '#e11d48',
      frameStyle: 'simple',
      frameColor: '#e11d48',
      frameText: 'QUÉT NGAY',
    },
  },
];

const DOT_OPTIONS: Array<{ id: DotStyle; label: string }> = [
  { id: 'square', label: 'Vuông' },
  { id: 'rounded', label: 'Bo góc' },
  { id: 'dots', label: 'Chấm tròn' },
  { id: 'diamond', label: 'Kim cương' },
  { id: 'classy', label: 'Thanh lịch' },
];

const EYE_OPTIONS: Array<{ id: EyeStyle; label: string }> = [
  { id: 'square', label: 'Vuông' },
  { id: 'rounded', label: 'Bo tròn' },
  { id: 'circle', label: 'Hình tròn' },
];

const FRAME_OPTIONS: Array<{ id: FrameStyle; label: string }> = [
  { id: 'none', label: 'Không khung' },
  { id: 'simple', label: 'Viền mảnh' },
  { id: 'badge-bottom', label: 'Nhãn dưới' },
  { id: 'badge-top', label: 'Nhãn trên' },
  { id: 'card', label: 'Thẻ nổi' },
];

const ECC_OPTIONS: Array<{ id: ErrorCorrectionLevel; label: string }> = [
  { id: 'L', label: 'L (7%)' },
  { id: 'M', label: 'M (15%)' },
  { id: 'Q', label: 'Q (25%)' },
  { id: 'H', label: 'H (30%)' },
];

export function StylePanel({ style, onChange, compact = false }: StylePanelProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [savedTemplates, setSavedTemplates] = useState<SavedStyleTemplate[]>(() =>
    loadStyleTemplates()
  );
  const [templateName, setTemplateName] = useState('');
  const [templateSavedMsg, setTemplateSavedMsg] = useState(false);

  const patch = (partial: Partial<QRStyleConfig>) => {
    onChange({ ...style, ...partial });
  };

  const handleSaveTemplate = () => {
    const clean = templateName.trim();
    if (!clean) return;
    setSavedTemplates(saveStyleTemplate(clean, style));
    setTemplateName('');
    setTemplateSavedMsg(true);
    setTimeout(() => setTemplateSavedMsg(false), 2000);
  };

  const handleDeleteTemplate = (id: string) => {
    setSavedTemplates(deleteStyleTemplate(id));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      patch({ logoDataUrl: String(reader.result), ecc: 'H' });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Presets */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            Mẫu giao diện nhanh
          </label>
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_QR_STYLE })}
            className="text-xs text-slate-500 hover:text-indigo-600 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Mặc định
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STYLE_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => patch(p.patch)}
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-all text-left cursor-pointer"
            >
              <span
                className="w-4 h-4 rounded-full shrink-0 border border-slate-400/40"
                style={{ background: p.swatch }}
              />
              <span className="text-xs font-medium text-slate-700 truncate">
                {p.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* User's Saved Custom Templates (Logo + Colors + Frame) */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 text-indigo-600" />
            Mẫu thiết kế yêu thích của tôi ({savedTemplates.length})
          </span>
          {templateSavedMsg && (
            <span className="text-[11px] font-semibold text-emerald-600">
              Đã lưu mẫu!
            </span>
          )}
        </div>

        <div className="flex gap-2 min-w-0">
          <input
            type="text"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveTemplate();
            }}
            placeholder="Đặt tên mẫu (VD: Logo NTQ TECH)..."
            className="min-w-0 flex-1 w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
          />
          <button
            type="button"
            disabled={!templateName.trim()}
            onClick={handleSaveTemplate}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold shrink-0 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Lưu mẫu
          </button>
        </div>

        {savedTemplates.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {savedTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-400 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onChange({ ...tpl.style })}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                  title="Áp dụng mẫu này"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                    style={{
                      background: tpl.style.fgGradientEnabled
                        ? `linear-gradient(135deg,${tpl.style.fgColor},${tpl.style.fgColor2})`
                        : tpl.style.fgColor,
                    }}
                  />
                  <span>{tpl.name}</span>
                  {tpl.style.logoDataUrl && (
                    <span className="text-[9px] px-1 rounded bg-indigo-50 text-indigo-600 font-semibold">
                      Logo
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTemplate(tpl.id)}
                  className="p-0.5 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Xóa mẫu"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Colors */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-indigo-600" />
            Màu sắc mã QR
          </span>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={style.fgGradientEnabled}
              onChange={(e) => patch({ fgGradientEnabled: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Chuyển sắc (Gradient)
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
          <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 sm:px-2.5 py-1.5 cursor-pointer min-w-0">
            <input
              type="color"
              value={style.fgColor}
              onChange={(e) => patch({ fgColor: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 truncate">Màu chấm</div>
              <div className="text-xs font-mono text-slate-700 uppercase truncate">
                {style.fgColor}
              </div>
            </div>
          </label>

          {style.fgGradientEnabled && (
            <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 sm:px-2.5 py-1.5 cursor-pointer min-w-0">
              <input
                type="color"
                value={style.fgColor2}
                onChange={(e) => patch({ fgColor2: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 truncate">Màu thứ 2</div>
                <div className="text-xs font-mono text-slate-700 uppercase truncate">
                  {style.fgColor2}
                </div>
              </div>
            </label>
          )}

          <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 sm:px-2.5 py-1.5 cursor-pointer min-w-0">
            <input
              type="color"
              value={style.bgColor}
              disabled={style.transparentBg}
              onChange={(e) => patch({ bgColor: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0 disabled:opacity-40 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 truncate">Màu nền</div>
              <div className="text-xs font-mono text-slate-700 uppercase truncate">
                {style.transparentBg ? 'Trong suốt' : style.bgColor}
              </div>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-0.5">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={style.transparentBg}
              onChange={(e) => patch({ transparentBg: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Nền trong suốt (PNG/SVG)
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={style.useCustomEyeColor}
              onChange={(e) => patch({ useCustomEyeColor: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Đổi màu 3 mắt góc
          </label>

          {style.useCustomEyeColor && (
            <input
              type="color"
              value={style.eyeColor}
              onChange={(e) => patch({ eyeColor: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer border border-slate-200 bg-white p-0.5"
              title="Màu 3 mắt góc"
            />
          )}
        </div>
      </div>

      {/* Shapes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Kiểu chấm QR
          </label>
          <div className="flex flex-wrap gap-1.5">
            {DOT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patch({ dotStyle: opt.id })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  style.dotStyle === opt.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Kiểu 3 mắt góc
          </label>
          <div className="flex flex-wrap gap-1.5">
            {EYE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patch({ eyeStyle: opt.id })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  style.eyeStyle === opt.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Logo Upload */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <ImagePlus className="w-3.5 h-3.5 text-indigo-600" />
            Logo ở giữa mã QR
          </span>
          <div className="flex items-center gap-2">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-400 text-xs font-medium text-slate-700 cursor-pointer"
            >
              {style.logoDataUrl ? 'Đổi logo' : 'Chọn ảnh logo'}
            </button>
            {style.logoDataUrl && (
              <button
                type="button"
                onClick={() => patch({ logoDataUrl: null })}
                className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                title="Xóa logo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {style.logoDataUrl && (
          <div className="flex items-center gap-3 pt-1">
            <img
              src={style.logoDataUrl}
              alt="Logo preview"
              className="w-10 h-10 rounded-lg object-contain bg-white border border-slate-200 p-1 shrink-0"
            />
            <div className="flex-1">
              <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                <span>Kích thước logo</span>
                <span className="font-mono">{Math.round(style.logoSizeRatio * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.14}
                max={0.26}
                step={0.01}
                value={style.logoSizeRatio}
                onChange={(e) => patch({ logoSizeRatio: parseFloat(e.target.value) })}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>
        )}
      </div>

      {/* Frame & Caption */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-3">
        <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <Frame className="w-3.5 h-3.5 text-indigo-600" />
          Khung viền & Chữ chú thích
        </span>
        <div className="flex flex-wrap gap-1.5">
          {FRAME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => patch({ frameStyle: opt.id })}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                style.frameStyle === opt.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {style.frameStyle !== 'none' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-500 mb-1">
                Nội dung chữ trên khung
              </label>
              <input
                type="text"
                value={style.frameText}
                onChange={(e) => patch({ frameText: e.target.value })}
                placeholder="VD: QUÉT ĐỂ THANH TOÁN"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>
            <div className="flex gap-2">
              <label className="flex-1 flex flex-col">
                <span className="text-[11px] text-slate-500 mb-1">Màu khung</span>
                <input
                  type="color"
                  value={style.frameColor}
                  onChange={(e) => patch({ frameColor: e.target.value })}
                  className="w-full h-8 rounded-lg cursor-pointer border border-slate-200 bg-white p-0.5"
                />
              </label>
              {style.frameStyle !== 'simple' && (
                <label className="flex-1 flex flex-col">
                  <span className="text-[11px] text-slate-500 mb-1">Màu chữ</span>
                  <input
                    type="color"
                    value={style.frameTextColor}
                    onChange={(e) => patch({ frameTextColor: e.target.value })}
                    className="w-full h-8 rounded-lg cursor-pointer border border-slate-200 bg-white p-0.5"
                  />
                </label>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Resolution & ECC */}
      {!compact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Độ phân giải xuất ảnh
            </label>
            <select
              value={style.size}
              onChange={(e) => patch({ size: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            >
              <option value={512}>512 × 512 px (Nhẹ)</option>
              <option value={1024}>1024 × 1024 px (Tiêu chuẩn HD)</option>
              <option value={2048}>2048 × 2048 px (In ấn sắc nét)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mức sửa lỗi (ECC)
              {style.logoDataUrl && (
                <span className="ml-1 text-[10px] font-normal text-indigo-600">
                  (Tự động H khi có logo)
                </span>
              )}
            </label>
            <div className="grid grid-cols-4 gap-1">
              {ECC_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(style.logoDataUrl)}
                  onClick={() => patch({ ecc: opt.id })}
                  className={`py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-60 ${
                    (style.logoDataUrl ? 'H' : style.ecc) === opt.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
