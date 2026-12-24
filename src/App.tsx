import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_QR_STYLE,
  type AppTab,
  type HistoryItem,
  type QRCategory,
  type QRStyleConfig,
} from './types/qr';
import {
  createHistoryEntry,
  loadHistoryAsync,
  loadHistorySync,
  persistHistory,
} from './utils/historyStore';
import {
  assessUrlSafety,
  loadLegalConsent,
  saveLegalConsent,
  type LegalConsentRecord,
  type UrlSafetyReport,
} from './utils/compliance';
import { applyThemeMode, loadThemeMode, type ThemeMode } from './utils/theme';
import {
  checkForAppUpdates,
  loadAutoCheckEnabled,
  saveAutoCheckEnabled,
  type UpdateCheckResult,
} from './utils/updater';
import { Sidebar } from './components/Sidebar';
import { GeneratorTab } from './components/GeneratorTab';
import { BatchTab } from './components/BatchTab';
import { ScannerTab } from './components/ScannerTab';
import { HistoryTab } from './components/HistoryTab';
import { LegalTab } from './components/LegalTab';
import { ConsentModal } from './components/ConsentModal';
import { UrlSafetyModal } from './components/UrlSafetyModal';
import { DownloadDesktopModal } from './components/DownloadDesktopModal';
import { UpdateModal } from './components/UpdateModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('generate');
  const [qrStyle, setQrStyle] = useState<QRStyleConfig>(DEFAULT_QR_STYLE);
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistorySync());
  const [consent, setConsent] = useState<LegalConsentRecord | null>(() =>
    loadLegalConsent()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemeMode());
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [autoCheckUpdate, setAutoCheckUpdate] = useState<boolean>(() =>
    loadAutoCheckEnabled()
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);

  const [pendingUrlReport, setPendingUrlReport] =
    useState<UrlSafetyReport | null>(null);
  const [initialLoadItem, setInitialLoadItem] = useState<{
    content: string;
    category: QRCategory;
    label: string;
  } | null>(null);

  const isElectron = Boolean(window.electronAPI?.isElectron);

  useEffect(() => {
    applyThemeMode(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const runUpdateCheck = useCallback(async () => {
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdates();
      setUpdateResult(res);
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  // Silent background update check shortly after launch if auto-check is enabled
  useEffect(() => {
    if (!autoCheckUpdate) return;
    const timer = setTimeout(() => {
      runUpdateCheck();
    }, 2500);
    return () => clearTimeout(timer);
  }, [autoCheckUpdate, runUpdateCheck]);

  const handleOpenUpdateModal = useCallback(() => {
    setShowUpdateModal(true);
    if (!updateResult) {
      runUpdateCheck();
    }
  }, [updateResult, runUpdateCheck]);

  const handleToggleAutoCheck = useCallback((enabled: boolean) => {
    setAutoCheckUpdate(enabled);
    saveAutoCheckEnabled(enabled);
  }, []);

  // Sync history from Electron disk file if running as Desktop App
  useEffect(() => {
    loadHistoryAsync().then((loaded) => {
      if (loaded.length > 0) setHistory(loaded);
    });
  }, []);

  const handleSaveHistory = useCallback(
    (entry: Omit<HistoryItem, 'id' | 'createdAt'>) => {
      setHistory((prev) => {
        const next = [createHistoryEntry(entry), ...prev];
        persistHistory(next);
        return next;
      });
    },
    []
  );

  const handleDeleteHistoryItem = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistHistory(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    persistHistory([]);
  }, []);

  const handleOpenInGenerator = useCallback((item: HistoryItem) => {
    setInitialLoadItem({
      content: item.content,
      category: item.category,
      label: item.label,
    });
    setActiveTab('generate');
  }, []);

  const handleReuseScanned = useCallback((content: string, label: string) => {
    setInitialLoadItem({
      content,
      category: /^https?:\/\//i.test(content) ? 'url' : 'text',
      label,
    });
    setActiveTab('generate');
  }, []);

  const handleAcceptConsent = useCallback(() => {
    const saved = saveLegalConsent();
    setConsent(saved);
  }, []);

  const handleRequestOpenUrl = useCallback((url: string) => {
    const report = assessUrlSafety(url);
    setPendingUrlReport(report);
  }, []);

  const handleConfirmOpenUrl = useCallback((url: string) => {
    setPendingUrlReport(null);
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }, []);

  const hasUpdateAvailable = updateResult?.status === 'update-available';

  return (
    <div className="min-h-dvh lg:h-screen flex flex-col lg:flex-row bg-slate-50 lg:overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        historyCount={history.length}
        isElectron={isElectron}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenDownloadModal={() => setShowDownloadModal(true)}
        onOpenUpdateModal={handleOpenUpdateModal}
        hasUpdateAvailable={hasUpdateAvailable}
        latestVersion={updateResult?.latestVersion}
        checkingUpdate={checkingUpdate}
      />

      <main className="flex-1 overflow-y-auto safe-x pt-5 safe-bottom sm:px-6 lg:px-8 lg:py-6">
        {activeTab === 'generate' && (
          <GeneratorTab
            style={qrStyle}
            onStyleChange={setQrStyle}
            onSaveHistory={handleSaveHistory}
            initialLoadItem={initialLoadItem}
            onClearInitialLoad={() => setInitialLoadItem(null)}
          />
        )}

        {activeTab === 'batch' && (
          <BatchTab
            style={qrStyle}
            onStyleChange={setQrStyle}
            onSaveHistory={handleSaveHistory}
          />
        )}

        {activeTab === 'scan' && (
          <ScannerTab
            onSaveHistory={handleSaveHistory}
            onReuseInGenerator={handleReuseScanned}
            onRequestOpenUrl={handleRequestOpenUrl}
          />
        )}

        {activeTab === 'history' && (
          <HistoryTab
            items={history}
            onDeleteItem={handleDeleteHistoryItem}
            onClearAll={handleClearHistory}
            onOpenInGenerator={handleOpenInGenerator}
            onRequestOpenUrl={handleRequestOpenUrl}
          />
        )}

        {activeTab === 'legal' && (
          <LegalTab
            consent={consent}
            historyCount={history.length}
            onEraseAllLocalData={handleClearHistory}
            onOpenUpdateModal={handleOpenUpdateModal}
          />
        )}
      </main>

      {/* First-run Legal Compliance & Privacy Consent Modal */}
      {!consent && (
        <ConsentModal
          onAccept={handleAcceptConsent}
          onViewFullPolicy={() => {
            handleAcceptConsent();
            setActiveTab('legal');
          }}
        />
      )}

      {/* URL Safety Verification Modal before opening scanned links */}
      {pendingUrlReport && (
        <UrlSafetyModal
          report={pendingUrlReport}
          onCancel={() => setPendingUrlReport(null)}
          onConfirmOpen={handleConfirmOpenUrl}
        />
      )}

      {/* Windows Desktop Installer Download Modal (Web version only) */}
      {!isElectron && showDownloadModal && (
        <DownloadDesktopModal onClose={() => setShowDownloadModal(false)} />
      )}

      {/* Auto-Update Check & Install Modal */}
      {showUpdateModal && (
        <UpdateModal
          isElectron={isElectron}
          checking={checkingUpdate}
          result={updateResult}
          autoCheckEnabled={autoCheckUpdate}
          onToggleAutoCheck={handleToggleAutoCheck}
          onCheckNow={runUpdateCheck}
          onClose={() => setShowUpdateModal(false)}
        />
      )}
    </div>
  );
}
