import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  FileArchive,
  Printer,
  Plus,
  Trash2,
  ClipboardList,
  SlidersHorizontal,
  CheckCircle2,
  Loader2,
  Landmark,
  Layers,
  Search,
} from 'lucide-react';
import type { BatchRow, HistoryItem, QRStyleConfig } from '../types/qr';
import {
  downloadBatchTemplate,
  downloadVietQRBatchTemplate,
  exportBatchToPdf,
  exportBatchToZip,
  parseSpreadsheetFile,
  PDF_LAYOUT_PRESETS,
  type ParsedSpreadsheet,
} from '../utils/batchExport';
import {
  buildVietQRPayload,
  findBankByBin,
  formatVND,
  VIETNAM_BANKS,
} from '../utils/vietqr';
import { renderQRToDataUrl } from '../utils/qrRenderer';
import { StylePanel } from './StylePanel';

interface BatchTabProps {
  style: QRStyleConfig;
  onStyleChange: (next: QRStyleConfig) => void;
  onSaveHistory: (entry: Omit<HistoryItem, 'id' | 'createdAt'>) => void;
}

type BatchMode = 'general' | 'vietqr';

interface VietQRBatchItem {
  id: string;
  label: string;
  amount: string;
  description: string;
  filename: string;
}

function makeRow(content = '', label = '', filename = ''): BatchRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    content,
    label,
    filename,
  };
}

function makeVietQRRow(
  label = '',
  amount = '',
  description = '',
  filename = ''
): VietQRBatchItem {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    amount,
    description,
    filename,
  };
}

function BatchPreviewCard({
  row,
  style,
}: {
  row: BatchRow;
  style: QRStyleConfig;
}) {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (!row.content.trim()) {
      setSrc('');
      return;
    }
    const previewStyle: QRStyleConfig = {
      ...style,
      size: 280,
      frameText:
        style.frameStyle !== 'none'
          ? row.label.trim() || style.frameText
          : style.frameText,
    };
    renderQRToDataUrl(row.content, previewStyle)
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [row.content, row.label, style]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-3 flex flex-col items-center text-center shadow-2xs">
      <div className="w-full aspect-square rounded-lg bg-slate-50 qr-preview-box flex items-center justify-center overflow-hidden p-2">
        {src ? (
          <img
            src={src}
            alt={row.label || row.content}
            className="max-w-full max-h-full object-contain"
          />
        ) : (
          <span className="text-[11px] text-slate-400">Trống</span>
        )}
      </div>
      <div className="mt-2 w-full">
        <p className="text-xs font-semibold text-slate-800 truncate">
          {row.label || '(Chưa đặt nhãn)'}
        </p>
        <p className="text-[11px] text-slate-400 truncate">
          {row.sublabel || row.content}
        </p>
      </div>
    </div>
  );
}

export function BatchTab({ style, onStyleChange, onSaveHistory }: BatchTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<BatchMode>('general');

  // General batch rows
  const [rows, setRows] = useState<BatchRow[]>([
    makeRow('https://thpt-nguyen-du.edu.vn/hs/001', 'Nguyễn Văn An - 12A1', 'HS001_An'),
    makeRow('https://thpt-nguyen-du.edu.vn/hs/002', 'Trần Thị Bình - 12A1', 'HS002_Binh'),
    makeRow('TB-MAYCHIEU-P201 | Phòng Tin Học', 'Máy chiếu P.201', 'TB_MayChieu_P201'),
  ]);

  // Batch VietQR settings & rows
  const [vqrBankBin, setVqrBankBin] = useState('970436');
  const [vqrBankSearch, setVqrBankSearch] = useState('');
  const [vqrAccountNumber, setVqrAccountNumber] = useState('0123456789');
  const [vqrAccountName, setVqrAccountName] = useState('QUY LOP 12A1');
  const [vqrRows, setVqrRows] = useState<VietQRBatchItem[]>([
    makeVietQRRow('Nguyễn Văn An - 12A1', '250000', 'Dong quy lop 12A1 Nguyen Van An', 'VietQR_01_An'),
    makeVietQRRow('Trần Thị Bình - 12A1', '250000', 'Dong quy lop 12A1 Tran Thi Binh', 'VietQR_02_Binh'),
    makeVietQRRow('Lê Hoàng Cường - 12A1', '300000', 'Dong quy lop va tai lieu Cuong', 'VietQR_03_Cuong'),
  ]);

  const [parsedSheet, setParsedSheet] = useState<ParsedSpreadsheet | null>(null);
  const [contentCol, setContentCol] = useState('');
  const [labelCol, setLabelCol] = useState('');
  const [filenameCol, setFilenameCol] = useState('');

  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState('');
  const [showStyleDrawer, setShowStyleDrawer] = useState(false);

  // PDF print customization
  const [pdfPresetId, setPdfPresetId] = useState('3x4');
  const [showPdfLabel, setShowPdfLabel] = useState(true);
  const [pdfHeaderTitle, setPdfHeaderTitle] = useState('');
  const [showPdfFooter, setShowPdfFooter] = useState(true);
  const [previewLimit, setPreviewLimit] = useState(12);

  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const filteredBanks = useMemo(() => {
    const q = vqrBankSearch.trim().toLowerCase();
    if (!q) return VIETNAM_BANKS;
    return VIETNAM_BANKS.filter(
      (b) =>
        b.shortName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.bin.includes(q)
    );
  }, [vqrBankSearch]);

  const selectedBank = useMemo(() => findBankByBin(vqrBankBin), [vqrBankBin]);

  // Unified printable/exportable BatchRow list depending on active mode
  const effectiveRows = useMemo<BatchRow[]>(() => {
    if (mode === 'general') {
      return rows.filter((r) => r.content.trim().length > 0);
    }
    if (!vqrAccountNumber.trim()) return [];
    const bankName = selectedBank?.shortName || vqrBankBin;
    return vqrRows
      .map((item) => {
        const payload = buildVietQRPayload({
          bankBin: vqrBankBin,
          accountNumber: vqrAccountNumber,
          accountName: vqrAccountName,
          amount: item.amount,
          description: item.description,
          serviceCode: 'QRIBFTTA',
          stripDiacritics: true,
        });
        const amountDisplay = item.amount ? ` • ${formatVND(item.amount)}` : '';
        return {
          id: item.id,
          content: payload,
          label: `${item.label.trim() || 'Chuyển khoản'}${amountDisplay}`,
          sublabel: `${bankName} • ${vqrAccountNumber.trim()}${
            vqrAccountName.trim() ? ` (${vqrAccountName.trim()})` : ''
          }`,
          filename: item.filename || item.label,
        };
      })
      .filter((r) => r.content.length > 0);
  }, [mode, rows, vqrRows, vqrBankBin, vqrAccountNumber, vqrAccountName, selectedBank]);

  const totalCount = mode === 'general' ? rows.length : vqrRows.length;

  const applySheetMapping = (
    sheet: ParsedSpreadsheet,
    cCol: string,
    lCol: string,
    fCol: string
  ) => {
    const mapped = sheet.rows
      .map((r) =>
        makeRow(
          r[cCol] || '',
          lCol ? r[lCol] || '' : '',
          fCol ? r[fCol] || '' : ''
        )
      )
      .filter((r) => r.content.trim().length > 0);
    setRows(mapped);
    setStatusNote(`Đã nạp ${mapped.length} dòng từ tệp bảng tính.`);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const sheet = await parseSpreadsheetFile(file);
      if (sheet.headers.length === 0 || sheet.rows.length === 0) {
        setStatusNote('Tệp không có dữ liệu hoặc định dạng chưa đúng.');
        return;
      }

      if (mode === 'vietqr') {
        const h0 = sheet.headers[0] || '';
        const h1 = sheet.headers[1] || '';
        const h2 = sheet.headers[2] || '';
        const h3 = sheet.headers[3] || h0;
        const imported = sheet.rows
          .map((r, idx) =>
            makeVietQRRow(
              r[h0] || `Người nộp ${idx + 1}`,
              (r[h1] || '').replace(/[^\d]/g, ''),
              r[h2] || '',
              r[h3] || `VietQR_${idx + 1}`
            )
          )
          .filter((r) => r.label.trim().length > 0 || r.amount.length > 0);
        setVqrRows(imported);
        setParsedSheet(null);
        setStatusNote(`Đã nạp ${imported.length} dòng VietQR từ tệp Excel/CSV.`);
      } else {
        setParsedSheet(sheet);
        const cCol = sheet.headers[0] || '';
        const lCol = sheet.headers[1] || '';
        const fCol = sheet.headers[2] || lCol;
        setContentCol(cCol);
        setLabelCol(lCol);
        setFilenameCol(fCol);
        applySheetMapping(sheet, cCol, lCol, fCol);
      }
    } catch {
      setStatusNote('Không thể đọc tệp Excel/CSV. Vui lòng kiểm tra lại định dạng.');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyBulkPaste = () => {
    const lines = bulkPasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    if (mode === 'vietqr') {
      const added = lines.map((line, idx) => {
        const sep = line.includes('\t') ? '\t' : line.includes('|') ? '|' : null;
        if (sep) {
          const p = line.split(sep).map((s) => s.trim());
          return makeVietQRRow(
            p[0] || `Mục ${idx + 1}`,
            (p[1] || '').replace(/[^\d]/g, ''),
            p[2] || p[0] || '',
            p[3] || p[0] || `VietQR_${idx + 1}`
          );
        }
        return makeVietQRRow(line, '', line, `VietQR_${idx + 1}`);
      });
      setVqrRows((prev) => [...prev, ...added]);
      setStatusNote(`Đã thêm nhanh ${added.length} dòng VietQR.`);
    } else {
      const newRows = lines.map((line, idx) => {
        const sep = line.includes('\t') ? '\t' : line.includes('|') ? '|' : null;
        if (sep) {
          const parts = line.split(sep).map((p) => p.trim());
          return makeRow(parts[0] || '', parts[1] || '', parts[2] || parts[1] || `QR_${idx + 1}`);
        }
        return makeRow(line, `Mục ${idx + 1}`, `QR_${idx + 1}`);
      });
      setRows((prev) => [...prev, ...newRows]);
      setStatusNote(`Đã thêm nhanh ${newRows.length} dòng.`);
    }

    setBulkPasteText('');
    setShowBulkPaste(false);
  };

  const updateRow = (id: string, field: keyof Omit<BatchRow, 'id' | 'sublabel'>, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const updateVqrRow = (
    id: string,
    field: keyof Omit<VietQRBatchItem, 'id'>,
    value: string
  ) => {
    setVqrRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, [field]: field === 'amount' ? value.replace(/[^\d]/g, '') : value }
          : r
      )
    );
  };

  const handleExportZip = async (format: 'png' | 'svg') => {
    if (effectiveRows.length === 0) return;
    setBusyMessage(`Đang tạo tệp ZIP (${format.toUpperCase()})...`);
    setProgress({ current: 0, total: effectiveRows.length });
    try {
      await exportBatchToZip(effectiveRows, style, format, (current, total) => {
        setProgress({ current, total });
      });
      onSaveHistory({
        mode: 'generated',
        category: mode === 'vietqr' ? 'vietqr' : 'text',
        label: `${mode === 'vietqr' ? 'VietQR hàng loạt' : 'Tạo hàng loạt'} ${effectiveRows.length} mã (ZIP ${format.toUpperCase()})`,
        content:
          effectiveRows
            .slice(0, 5)
            .map((r) => r.label || r.content)
            .join(', ') +
          (effectiveRows.length > 5 ? ` ... (+${effectiveRows.length - 5} mã)` : ''),
        source: mode === 'vietqr' ? 'VietQR Hàng loạt ZIP' : 'Hàng loạt ZIP',
      });
      setStatusNote(`Đã xuất thành công ${effectiveRows.length} mã QR ra tệp ZIP!`);
    } finally {
      setBusyMessage(null);
      setProgress(null);
    }
  };

  const handleExportPdf = async () => {
    if (effectiveRows.length === 0) return;
    const preset =
      PDF_LAYOUT_PRESETS.find((p) => p.id === pdfPresetId) || PDF_LAYOUT_PRESETS[1];
    setBusyMessage('Đang xuất trang in PDF khổ A4...');
    setProgress({ current: 0, total: effectiveRows.length });
    try {
      await exportBatchToPdf(
        effectiveRows,
        style,
        preset,
        showPdfLabel,
        (current, total) => setProgress({ current, total }),
        {
          headerTitle: pdfHeaderTitle.trim(),
          showFooterMeta: showPdfFooter,
        }
      );
      onSaveHistory({
        mode: 'generated',
        category: mode === 'vietqr' ? 'vietqr' : 'text',
        label: `In ${mode === 'vietqr' ? 'VietQR' : 'QR'} hàng loạt ${effectiveRows.length} mã (PDF A4 ${preset.id})`,
        content:
          effectiveRows
            .slice(0, 5)
            .map((r) => r.label || r.content)
            .join(', ') +
          (effectiveRows.length > 5 ? ` ... (+${effectiveRows.length - 5} mã)` : ''),
        source: mode === 'vietqr' ? 'VietQR Hàng loạt PDF' : 'Hàng loạt PDF',
      });
      setStatusNote(`Đã xuất thành công tệp PDF in ấn (${effectiveRows.length} mã QR)!`);
    } finally {
      setBusyMessage(null);
      setProgress(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Tạo mã QR & VietQR hàng loạt từ Excel / CSV
          </h2>
          <p className="text-sm text-slate-500">
            Hỗ trợ tạo danh sách học sinh, thiết bị hoặc hàng loạt mã chuyển khoản VietQR → xuất ZIP & trang in PDF khổ A4.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex bg-slate-200/70 p-1 rounded-xl self-start">
          <button
            type="button"
            onClick={() => {
              setMode('general');
              setParsedSheet(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'general'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            QR Đa năng
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('vietqr');
              setParsedSheet(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'vietqr'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            VietQR Hàng loạt
          </button>
        </div>
      </div>

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFileImport}
          className="hidden"
        />
        <button
          type="button"
          onClick={
            mode === 'vietqr'
              ? downloadVietQRBatchTemplate
              : downloadBatchTemplate
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-slate-700 text-xs font-semibold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600" />
          {mode === 'vietqr'
            ? 'Tải file mẫu Excel VietQR'
            : 'Tải file mẫu Excel QR'}
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          Nhập Excel / CSV
        </button>
        <button
          type="button"
          onClick={() => setShowStyleDrawer(!showStyleDrawer)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
            showStyleDrawer
              ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Kiểu dáng QR chung
        </button>
      </div>

      {/* Status Notification */}
      {statusNote && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {statusNote}
          </span>
          <button
            type="button"
            onClick={() => setStatusNote(null)}
            className="text-emerald-700 hover:underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* VietQR Shared Receiver Account Card */}
      {mode === 'vietqr' && (
        <section className="bg-emerald-50/70 rounded-2xl border border-emerald-200/80 p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <Landmark className="w-4 h-4 text-emerald-600" />
              Tài khoản nhận chung cho toàn bộ danh sách VietQR (Chuẩn NAPAS 247)
            </div>
            <span className="text-[11px] text-emerald-700 font-medium">
              Mỗi dòng tự động tạo số tiền & nội dung CK riêng
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Ngân hàng thụ hưởng
              </label>
              <div className="relative mb-1.5">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={vqrBankSearch}
                  onChange={(e) => setVqrBankSearch(e.target.value)}
                  placeholder="Tìm ngân hàng..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <select
                value={vqrBankBin}
                onChange={(e) => setVqrBankBin(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {filteredBanks.map((b) => (
                  <option key={b.bin} value={b.bin}>
                    {b.shortName} ({b.code}) — {b.bin}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Số tài khoản nhận *
              </label>
              <input
                type="text"
                value={vqrAccountNumber}
                onChange={(e) => setVqrAccountNumber(e.target.value)}
                placeholder="VD: 0123456789"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Tên chủ tài khoản (hiển thị phụ trên thẻ in)
              </label>
              <input
                type="text"
                value={vqrAccountName}
                onChange={(e) => setVqrAccountName(e.target.value.toUpperCase())}
                placeholder="VD: QUY LOP 12A1"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </section>
      )}

      {/* Optional Style Panel Drawer */}
      {showStyleDrawer && (
        <div className="bg-white rounded-2xl border border-indigo-200 shadow-xs p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800">
              Áp dụng kiểu dáng chung cho toàn bộ mã QR hàng loạt
            </h3>
            <button
              type="button"
              onClick={() => setShowStyleDrawer(false)}
              className="text-xs text-indigo-600 font-semibold hover:underline cursor-pointer"
            >
              Thu gọn
            </button>
          </div>
          <StylePanel style={style} onChange={onStyleChange} compact />
        </div>
      )}

      {/* Column Mapping Bar (General Excel import) */}
      {mode === 'general' && parsedSheet && (
        <div className="bg-indigo-50/60 rounded-2xl border border-indigo-200/80 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
            <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            Ánh xạ cột từ bảng tính ({parsedSheet.rows.length} dòng)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cột Nội dung mã QR *
              </label>
              <select
                value={contentCol}
                onChange={(e) => {
                  setContentCol(e.target.value);
                  applySheetMapping(parsedSheet, e.target.value, labelCol, filenameCol);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {parsedSheet.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cột Nhãn hiển thị
              </label>
              <select
                value={labelCol}
                onChange={(e) => {
                  setLabelCol(e.target.value);
                  applySheetMapping(parsedSheet, contentCol, e.target.value, filenameCol);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="">(Không dùng nhãn)</option>
                {parsedSheet.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cột Tên tệp khi xuất ZIP
              </label>
              <select
                value={filenameCol}
                onChange={(e) => {
                  setFilenameCol(e.target.value);
                  applySheetMapping(parsedSheet, contentCol, labelCol, e.target.value);
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="">(Đánh số tự động)</option>
                {parsedSheet.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Export Controls & Custom PDF Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-5">
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Tiêu đề đầu trang in PDF A4 (tùy chọn)
            </label>
            <input
              type="text"
              value={pdfHeaderTitle}
              onChange={(e) => setPdfHeaderTitle(e.target.value)}
              placeholder={
                mode === 'vietqr'
                  ? 'VD: DANH SÁCH MÃ VIETQR THU QUỸ LỚP 12A1'
                  : 'VD: DANH SÁCH MÃ QR THIẾT BỊ PHÒNG TIN HỌC'
              }
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Bố cục trang A4
            </label>
            <select
              value={pdfPresetId}
              onChange={(e) => setPdfPresetId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700"
            >
              {PDF_LAYOUT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center gap-3 pb-1">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showPdfLabel}
                onChange={(e) => setShowPdfLabel(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Nhãn chữ dưới QR
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showPdfFooter}
                onChange={(e) => setShowPdfFooter(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Chân trang & ngày in
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
            Hợp lệ: <span className="text-indigo-600">{effectiveRows.length}</span> / {totalCount} dòng
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={effectiveRows.length === 0 || Boolean(busyMessage)}
              onClick={() => handleExportZip('png')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-semibold shadow-xs cursor-pointer"
            >
              <FileArchive className="w-3.5 h-3.5" />
              Xuất ZIP (PNG)
            </button>
            <button
              type="button"
              disabled={effectiveRows.length === 0 || Boolean(busyMessage)}
              onClick={() => handleExportZip('svg')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
            >
              <FileArchive className="w-3.5 h-3.5" />
              Xuất ZIP (SVG)
            </button>
            <button
              type="button"
              disabled={effectiveRows.length === 0 || Boolean(busyMessage)}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Xuất PDF In Ấn (A4)
            </button>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {busyMessage && progress && (
        <div className="bg-white rounded-xl border border-indigo-200 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-800">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {busyMessage}
            </span>
            <span>
              {progress.current} / {progress.total}
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-150"
              style={{
                width: `${Math.round((progress.current / Math.max(1, progress.total)) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Editable Data Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">
            {mode === 'vietqr'
              ? `Danh sách thu phí / VietQR (${vqrRows.length} dòng)`
              : `Danh sách dữ liệu tạo mã (${rows.length} dòng)`}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkPaste(!showBulkPaste)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              Dán nhanh nhiều dòng
            </button>
            <button
              type="button"
              onClick={() =>
                mode === 'vietqr'
                  ? setVqrRows((prev) => [...prev, makeVietQRRow()])
                  : setRows((prev) => [...prev, makeRow()])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm dòng
            </button>
            {totalCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (mode === 'vietqr') setVqrRows([]);
                  else setRows([]);
                  setParsedSheet(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-medium cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa tất cả
              </button>
            )}
          </div>
        </div>

        {showBulkPaste && (
          <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5">
            <p className="text-xs text-slate-600">
              {mode === 'vietqr' ? (
                <>
                  Dán mỗi người trên 1 dòng theo dạng:{' '}
                  <strong>Họ tên | Số tiền | Nội dung CK | Tên file</strong>
                </>
              ) : (
                <>
                  Dán mỗi mã QR trên 1 dòng theo dạng:{' '}
                  <strong>Nội dung QR | Nhãn hiển thị | Tên file</strong>
                </>
              )}
            </p>
            <textarea
              rows={4}
              value={bulkPasteText}
              onChange={(e) => setBulkPasteText(e.target.value)}
              placeholder={
                mode === 'vietqr'
                  ? `Nguyễn Văn An | 250000 | Quy lop 12A1 An | HS01\nTrần Thị Bình | 250000 | Quy lop 12A1 Binh | HS02`
                  : `https://truong.edu.vn/hs1 | Nguyễn Văn A | HS01\nhttps://truong.edu.vn/hs2 | Trần Thị B | HS02`
              }
              className="w-full p-3 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkPaste(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleApplyBulkPaste}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                Thêm vào danh sách
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
          {mode === 'general' ? (
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3 w-12 text-center">#</th>
                  <th className="py-2.5 px-3">Nội dung mã QR *</th>
                  <th className="py-2.5 px-3 w-56">Nhãn in dưới QR</th>
                  <th className="py-2.5 px-3 w-48">Tên tệp (ZIP)</th>
                  <th className="py-2.5 px-3 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Chưa có dòng nào. Hãy nhấn <strong>Nhập Excel / CSV</strong> hoặc <strong>Thêm dòng</strong>.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 text-center text-slate-400 font-mono">
                        {idx + 1}
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.content}
                          onChange={(e) => updateRow(row.id, 'content', e.target.value)}
                          placeholder="Link, văn bản, mã thiết bị..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white bg-transparent focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) => updateRow(row.id, 'label', e.target.value)}
                          placeholder="VD: Nguyễn Văn An"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white bg-transparent focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.filename}
                          onChange={(e) => updateRow(row.id, 'filename', e.target.value)}
                          placeholder={`QR_${idx + 1}`}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white bg-transparent font-mono focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) => prev.filter((r) => r.id !== row.id))
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Xóa dòng"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3 w-12 text-center">#</th>
                  <th className="py-2.5 px-3 w-52">Họ tên / Nhãn thẻ *</th>
                  <th className="py-2.5 px-3 w-36">Số tiền (VNĐ)</th>
                  <th className="py-2.5 px-3">Nội dung chuyển khoản</th>
                  <th className="py-2.5 px-3 w-44">Tên tệp (ZIP)</th>
                  <th className="py-2.5 px-3 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {vqrRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Chưa có dòng VietQR nào. Nhấn <strong>Nhập Excel / CSV</strong> hoặc <strong>Thêm dòng</strong>.
                    </td>
                  </tr>
                ) : (
                  vqrRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 text-center text-slate-400 font-mono">
                        {idx + 1}
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) => updateVqrRow(row.id, 'label', e.target.value)}
                          placeholder="VD: Nguyễn Văn An"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white bg-transparent focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.amount}
                          onChange={(e) => updateVqrRow(row.id, 'amount', e.target.value)}
                          placeholder="250000"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white bg-transparent font-mono focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) =>
                            updateVqrRow(row.id, 'description', e.target.value)
                          }
                          placeholder="Dong quy lop 12A1..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white bg-transparent focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={row.filename}
                          onChange={(e) =>
                            updateVqrRow(row.id, 'filename', e.target.value)
                          }
                          placeholder={`VietQR_${idx + 1}`}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white bg-transparent font-mono focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setVqrRows((prev) => prev.filter((r) => r.id !== row.id))
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Xóa dòng"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Live Preview Grid */}
      {effectiveRows.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">
              Xem trước các mã QR ({Math.min(previewLimit, effectiveRows.length)} / {effectiveRows.length})
            </h3>
            {effectiveRows.length > previewLimit && (
              <button
                type="button"
                onClick={() => setPreviewLimit((n) => n + 24)}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Xem thêm (+24)
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3.5">
            {effectiveRows.slice(0, previewLimit).map((row) => (
              <BatchPreviewCard key={row.id} row={row} style={style} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
