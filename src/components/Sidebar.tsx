import {
  QrCode,
  Layers,
  ScanLine,
  History,
  ShieldCheck,
  Monitor,
  Globe,
  Sparkles,
  Sun,
  Moon,
  Download,
  RefreshCw,
} from 'lucide-react';
import type { AppTab } from '../types/qr';
import type { ThemeMode } from '../utils/theme';
import { APP_AUTHOR, APP_COPYRIGHT, APP_NAME, APP_VERSION } from '../utils/compliance';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  historyCount: number;
  isElectron: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenDownloadModal: () => void;
  onOpenUpdateModal: () => void;
  hasUpdateAvailable: boolean;
  latestVersion?: string;
  checkingUpdate: boolean;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  mobileLabel: string;
  desc: string;
  icon: typeof QrCode;
}> = [
  {
    id: 'generate',
    label: 'Tạo mã QR',
    mobileLabel: 'Tạo QR',
    desc: 'URL, VietQR, Wi-Fi, vCard...',
    icon: QrCode,
  },
  {
    id: 'batch',
    label: 'Tạo hàng loạt',
    mobileLabel: 'Hàng loạt',
    desc: 'Excel/CSV → ZIP & PDF A4',
    icon: Layers,
  },
  {
    id: 'scan',
    label: 'Quét mã QR',
    mobileLabel: 'Quét mã',
    desc: 'QR, 1D/2D, CCCD, PDF',
    icon: ScanLine,
  },
  {
    id: 'history',
    label: 'Lịch sử',
    mobileLabel: 'Lịch sử',
    desc: 'Tìm kiếm & xuất Excel/CSV',
    icon: History,
  },
  {
    id: 'legal',
    label: 'Pháp lý & Tác giả',
    mobileLabel: 'Pháp lý',
    desc: 'NTQ TECH • Bảo mật NĐ 13',
    icon: ShieldCheck,
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  historyCount,
  isElectron,
  theme,
  onToggleTheme,
  onOpenDownloadModal,
  onOpenUpdateModal,
  hasUpdateAvailable,
  latestVersion,
  checkingUpdate,
}: SidebarProps) {
  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:shrink-0 bg-white border-r border-slate-200/80 h-full">
        {/* Brand Header */}
        <div className="px-4 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 flex items-center justify-center text-white shadow-sm shadow-indigo-500/25 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight text-slate-900 leading-tight truncate">
                {APP_NAME}
              </h1>
              <p className="text-xs text-slate-500 truncate">
                Tác giả: <strong className="text-indigo-600">{APP_AUTHOR}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Compact Navigation — fits comfortably on 720p/768p screens */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 shadow-xs ring-1 ring-indigo-200/80'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold truncate">
                      {item.label}
                    </span>
                    {item.id === 'history' && historyCount > 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {historyCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bottom Utility & Branding Panel */}
        <div className="p-3.5 border-t border-slate-100 space-y-2">
          {!isElectron && (
            <button
              type="button"
              onClick={onOpenDownloadModal}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 hover:from-indigo-700 hover:to-sky-600 text-white text-xs font-bold shadow-sm shadow-indigo-500/20 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              Tải bộ cài Windows (.exe)
            </button>
          )}

          {/* Compact 2-column quick controls: Theme + Auto-Update */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              )}
              <span className="truncate">{theme === 'dark' ? 'Sáng' : 'Tối'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenUpdateModal}
              className={`relative flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                hasUpdateAvailable
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
              }`}
              title={
                hasUpdateAvailable
                  ? `Có phiên bản mới v${latestVersion}! Bấm để cập nhật`
                  : 'Kiểm tra phiên bản mới'
              }
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${
                  checkingUpdate ? 'animate-spin' : ''
                } ${hasUpdateAvailable ? 'text-white' : 'text-emerald-600'}`}
              />
              <span className="truncate">
                {hasUpdateAvailable ? `Mới v${latestVersion}` : 'Cập nhật'}
              </span>
              {hasUpdateAvailable && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white" />
              )}
            </button>
          </div>

          {/* Sleek Offline Privacy Strip */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center gap-2 text-[11px] text-slate-600">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="truncate font-medium">100% Offline • Bảo mật cục bộ</span>
          </div>

          <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium">
              {isElectron ? (
                <>
                  <Monitor className="w-3.5 h-3.5 text-emerald-600" />
                  Desktop Windows
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5 text-sky-500" />
                  Phiên bản Web
                </>
              )}
            </span>
            <span className="font-mono">v{APP_VERSION}</span>
          </div>

          <div className="px-1 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-semibold text-slate-600">{APP_COPYRIGHT}</span>
            <button
              type="button"
              onClick={() => onSelectTab('legal')}
              className="text-indigo-600 hover:underline font-medium cursor-pointer"
            >
              Điều khoản
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Top Header (Safe-Area & Small-Screen Adaptive) */}
      <header className="lg:hidden bg-white border-b border-slate-200 safe-top safe-x pb-2.5 sticky top-0 z-30">
        <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-sky-500 flex items-center justify-center text-white shrink-0">
              <QrCode className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-slate-900 text-sm block leading-none truncate">
                {APP_NAME}
              </span>
              <span className="text-[10px] text-indigo-600 font-semibold block truncate mt-0.5">
                {APP_AUTHOR} • v{APP_VERSION}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isElectron && (
              <button
                type="button"
                onClick={onOpenDownloadModal}
                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold shadow-xs cursor-pointer whitespace-nowrap"
                title="Tải bộ cài Windows (.exe)"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[360px]:inline">Tải .exe</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenUpdateModal}
              className={`relative p-1.5 rounded-lg cursor-pointer ${
                hasUpdateAvailable
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title="Kiểm tra cập nhật"
            >
              <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {hasUpdateAvailable && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              title={theme === 'dark' ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600" />
              )}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-full">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </header>
    </>
  );
}
