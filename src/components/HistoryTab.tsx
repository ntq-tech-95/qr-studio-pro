import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  FileSpreadsheet,
  FileText,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  ScanLine,
  Eye,
  X,
  ArrowUpRight,
} from 'lucide-react';
import {
  DEFAULT_QR_STYLE,
  type HistoryItem,
  type QRCategory,
} from '../types/qr';
import { CATEGORY_LABELS } from '../utils/qrPayload';
import {
  exportHistoryToCsv,
  exportHistoryToExcel,
  formatDateTimeVN,
} from '../utils/historyStore';
import { renderQRToDataUrl } from '../utils/qrRenderer';

interface HistoryTabProps {
  items: HistoryItem[];
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onOpenInGenerator: (item: HistoryItem) => void;
  onRequestOpenUrl: (url: string) => void;
}

export function HistoryTab({
  items,
  onDeleteItem,
  onClearAll,
  onOpenInGenerator,
  onRequestOpenUrl,
}: HistoryTabProps) {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | 'generated' | 'scanned'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | QRCategory>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Quick QR preview modal
  const [previewItem, setPreviewItem] = useState<HistoryItem | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');

  useEffect(() => {
    if (!previewItem) {
      setPreviewDataUrl('');
      return;
    }
    let active = true;
    renderQRToDataUrl(previewItem.content, {
      ...DEFAULT_QR_STYLE,
      size: 480,
    })
      .then((url) => {
        if (active) setPreviewDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [previewItem]);

  const stats = useMemo(() => {
    let generated = 0;
    let scanned = 0;
    for (const it of items) {
      if (it.mode === 'generated') generated++;
      else scanned++;
    }
    return { total: items.length, generated, scanned };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (modeFilter !== 'all' && it.mode !== modeFilter) return false;
      if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        it.label.toLowerCase().includes(q) ||
        it.content.toLowerCase().includes(q) ||
        (it.source || '').toLowerCase().includes(q) ||
        (CATEGORY_LABELS[it.category] || '').toLowerCase().includes(q)
      );
    });
  }, [items, query, modeFilter, categoryFilter]);

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const openUrl = (url: string) => {
    onRequestOpenUrl(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Lịch sử Tạo & Quét mã QR
          </h2>
          <p className="text-sm text-slate-500">
            Lưu trữ tự động trên máy, hỗ trợ tìm kiếm nhanh và xuất báo cáo ra Excel (.xlsx) hoặc CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportHistoryToExcel(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Xuất Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportHistoryToCsv(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 disabled:opacity-45 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            Xuất CSV
          </button>
          {items.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa tất cả
            </button>
          )}
          {confirmClear && (
            <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl text-xs">
              <span className="text-rose-800 font-medium">Xóa hết lịch sử?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-semibold cursor-pointer"
              >
                Xác nhận
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200 cursor-pointer"
              >
                Hủy
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 min-w-0">
          <div className="text-[11px] sm:text-xs text-slate-500 truncate">Tổng bản ghi</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 min-w-0">
          <div className="text-[11px] sm:text-xs text-slate-500 flex items-center gap-1 truncate">
            <QrCode className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="truncate">Đã tạo mã</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-indigo-600 mt-1">
            {stats.generated}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 min-w-0">
          <div className="text-[11px] sm:text-xs text-slate-500 flex items-center gap-1 truncate">
            <ScanLine className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">Đã quét mã</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-600 mt-1">
            {stats.scanned}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm kiếm theo tiêu đề, nội dung QR, ngân hàng, nguồn..."
            className="w-full pl-10 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={modeFilter}
            onChange={(e) =>
              setModeFilter(e.target.value as 'all' | 'generated' | 'scanned')
            }
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
          >
            <option value="all">Tất cả chế độ</option>
            <option value="generated">Đã tạo mã</option>
            <option value="scanned">Đã quét mã</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | QRCategory)
            }
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
          >
            <option value="all">Tất cả phân loại</option>
            {(Object.keys(CATEGORY_LABELS) as QRCategory[]).map((k) => (
              <option key={k} value={k}>
                {CATEGORY_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-slate-400 space-y-1.5">
            <p className="text-sm font-semibold text-slate-500">
              {items.length === 0
                ? 'Chưa có lịch sử nào được lưu'
                : 'Không tìm thấy bản ghi phù hợp với bộ lọc'}
            </p>
            <p className="text-xs">
              Các mã QR Thầy tạo hoặc quét sẽ tự động xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4 w-28">Chế độ</th>
                  <th className="py-3 px-4 w-36">Phân loại</th>
                  <th className="py-3 px-4">Tiêu đề & Nội dung</th>
                  <th className="py-3 px-4 w-40">Thời gian</th>
                  <th className="py-3 px-4 w-44 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      {item.mode === 'generated' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-[11px]">
                          <QrCode className="w-3 h-3" />
                          Tạo mã
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                          <ScanLine className="w-3 h-3" />
                          Quét mã
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-700">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      {item.source && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {item.source}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-semibold text-slate-800 truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        {item.content}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTimeVN(item.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer"
                          title="Xem mã QR"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.id, item.content)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer"
                          title="Chép nội dung"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        {/^https?:\/\//i.test(item.content) && (
                          <button
                            type="button"
                            onClick={() => openUrl(item.content)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer"
                            title="Mở liên kết"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenInGenerator(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer"
                          title="Mở lại trong Tạo mã QR"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Xóa bản ghi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick QR Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">
                  {previewItem.label}
                </h4>
                <p className="text-xs text-slate-500">
                  {CATEGORY_LABELS[previewItem.category]} • {formatDateTimeVN(previewItem.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex items-center justify-center">
              {previewDataUrl && (
                <img
                  src={previewDataUrl}
                  alt={previewItem.label}
                  className="w-56 h-56 object-contain"
                />
              )}
            </div>

            <div className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-700 break-all max-h-28 overflow-y-auto">
              {previewItem.content}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopy('modal', previewItem.content)}
                className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {copiedId === 'modal' ? 'Đã sao chép!' : 'Chép nội dung'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenInGenerator(previewItem);
                  setPreviewItem(null);
                }}
                className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white cursor-pointer"
              >
                Chỉnh sửa & Tải lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
