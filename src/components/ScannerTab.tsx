import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Image as ImageIcon,
  ClipboardPaste,
  Volume2,
  VolumeX,
  FlipHorizontal,
  Copy,
  Check,
  ExternalLink,
  Upload,
  Sparkles,
  AlertCircle,
  Download,
  RefreshCw,
  SwitchCamera,
  ClipboardCheck,
  FileSpreadsheet,
  Trash2,
  FileText,
  Loader2,
  CheckCircle2,
  Flashlight,
  ArrowDown,
  ScanLine,
  ShieldCheck,
  Landmark,
  Wifi,
  Link2,
  Contact,
  Barcode,
} from 'lucide-react';
import type { HistoryItem, ParsedQRResult, QRCategory } from '../types/qr';
import { CATEGORY_LABELS, parseQRContent } from '../utils/qrPayload';
import {
  buildCameraConstraints,
  decodeQRFromImageSource,
  decodeVideoFrameFast,
  evaluateContinuousScan,
  hasNativeBarcodeDetector,
  loadFileAsImage,
  type QRScanBox,
  type ScanDedupeState,
} from '../utils/qrScanner';
import { playScanBeep } from '../utils/sound';
import {
  exportAttendanceToExcel,
  triggerBrowserDownload,
  type AttendanceRecord,
} from '../utils/batchExport';

interface ScannerTabProps {
  onSaveHistory: (entry: Omit<HistoryItem, 'id' | 'createdAt'>) => void;
  onReuseInGenerator: (content: string, label: string) => void;
  onRequestOpenUrl: (url: string) => void;
}

type ScanMode = 'camera' | 'image' | 'attendance';

interface SessionScanItem {
  id: string;
  parsed: ParsedQRResult;
  source: string;
  time: string;
}

const FORMAT_BADGES = ['QR Code', 'VietQR', 'CCCD VN', 'EAN-13 / Code 128', 'PDF'];

function getCategoryAccent(category: QRCategory): {
  gradient: string;
  icon: typeof Sparkles;
} {
  switch (category) {
    case 'vietqr':
      return { gradient: 'from-emerald-600 to-teal-600', icon: Landmark };
    case 'cccd':
      return { gradient: 'from-indigo-600 to-blue-600', icon: ShieldCheck };
    case 'url':
      return { gradient: 'from-indigo-600 to-sky-500', icon: Link2 };
    case 'wifi':
      return { gradient: 'from-violet-600 to-indigo-600', icon: Wifi };
    case 'vcard':
      return { gradient: 'from-rose-600 to-pink-600', icon: Contact };
    case 'barcode':
      return { gradient: 'from-amber-600 to-orange-600', icon: Barcode };
    default:
      return { gradient: 'from-slate-700 to-slate-800', icon: Sparkles };
  }
}

export function ScannerTab({
  onSaveHistory,
  onReuseInGenerator,
  onRequestOpenUrl,
}: ScannerTabProps) {
  const [scanMode, setScanMode] = useState<ScanMode>('camera');

  // Camera state — empty selectedDeviceId defaults to rear camera ('environment') on mobile
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mirror, setMirror] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [scanCompleted, setScanCompleted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [scanFlash, setScanFlash] = useState(false);
  const [cameraToast, setCameraToast] = useState<{
    parsed: ParsedQRResult;
    time: string;
  } | null>(null);

  // Image / PDF / Clipboard state
  const [isDragging, setIsDragging] = useState(false);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageStatus, setImageStatus] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [pdfScanning, setPdfScanning] = useState(false);

  // Attendance / Inventory mode state
  const [sessionTitle, setSessionTitle] = useState(
    `Điểm danh / Kiểm kê ${new Date().toLocaleDateString('vi-VN')}`
  );
  const [dedupeAttendance, setDedupeAttendance] = useState(true);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceNotice, setAttendanceNotice] = useState<string | null>(null);

  // Scan results
  const [latestResult, setLatestResult] = useState<ParsedQRResult | null>(null);
  const [sessionScans, setSessionScans] = useState<SessionScanItem[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const resultCardRef = useRef<HTMLDivElement>(null);
  const cameraStageRef = useRef<HTMLDivElement>(null);
  const startRequestIdRef = useRef(0);
  const userStoppedRef = useRef(false);
  const dedupeScanStateRef = useRef<ScanDedupeState>({ lockedText: '', lastSeenAt: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanModeRef = useRef<ScanMode>(scanMode);
  const continuousRef = useRef<boolean>(continuous);
  const dedupeRef = useRef<boolean>(dedupeAttendance);

  useEffect(() => {
    scanModeRef.current = scanMode;
  }, [scanMode]);

  useEffect(() => {
    continuousRef.current = continuous;
  }, [continuous]);

  useEffect(() => {
    dedupeRef.current = dedupeAttendance;
  }, [dedupeAttendance]);

  const handleDecoded = useCallback(
    (rawText: string, source: string, format = 'QR Code') => {
      const parsed = parseQRContent(rawText, format);
      setLatestResult(parsed);

      const nowTime = new Date().toLocaleString('vi-VN');
      const shortTime = new Date().toLocaleTimeString('vi-VN');
      const sourceWithFormat = format && format !== 'QR Code' ? `${source} (${format})` : source;

      // Instant on-camera visual feedback + phone haptic vibration
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([70, 35, 70]);
        }
      } catch {
        // ignore unsupported vibrate
      }
      setScanFlash(true);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setScanFlash(false), 950);

      setCameraToast({ parsed, time: shortTime });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setCameraToast(null), 5500);

      if (scanModeRef.current === 'attendance') {
        setAttendanceRecords((prev) => {
          const alreadyExists = prev.some((r) => r.raw === parsed.raw);
          if (dedupeRef.current && alreadyExists) {
            setAttendanceNotice(`Đã quét trùng: "${parsed.summary}" — đã bỏ qua.`);
            return prev;
          }
          if (soundEnabled) playScanBeep();
          setAttendanceNotice(`Đã ghi nhận #${prev.length + 1} [${format}]: ${parsed.summary}`);
          return [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              raw: parsed.raw,
              summary: parsed.summary || parsed.title,
              categoryLabel: `${CATEGORY_LABELS[parsed.category]}${
                format !== 'QR Code' ? ` (${format})` : ''
              }`,
              scannedAt: nowTime,
              note: '',
            },
            ...prev,
          ];
        });
      } else {
        if (soundEnabled) playScanBeep();
      }

      setSessionScans((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          parsed,
          source: sourceWithFormat,
          time: shortTime,
        },
        ...prev.slice(0, 29),
      ]);

      onSaveHistory({
        mode: 'scanned',
        category: parsed.category,
        label: parsed.summary || parsed.title,
        content: parsed.raw,
        source: sourceWithFormat,
      });
    },
    [onSaveHistory, soundEnabled]
  );

  const stopCamera = useCallback(() => {
    startRequestIdRef.current++;
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchSupported(false);
    setTorchOn(false);
    setCameraStarting(false);
    setCameraActive(false);
  }, []);

  // Load camera list WITHOUT overriding selectedDeviceId (mobile always defaults to rear camera!)
  const refreshCameras = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshCameras();
    return () => {
      stopCamera();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, [refreshCameras, stopCamera]);

  const drawOverlayBox = (box: QRScanBox | undefined, width: number, height: number) => {
    const overlay = overlayCanvasRef.current;
    if (!overlay) return;
    if (overlay.width !== width || overlay.height !== height) {
      overlay.width = width;
      overlay.height = height;
    }
    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    if (!box) return;

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = Math.max(4, Math.round(width / 120));
    ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.beginPath();
    ctx.moveTo(box.topLeftCorner.x, box.topLeftCorner.y);
    ctx.lineTo(box.topRightCorner.x, box.topRightCorner.y);
    ctx.lineTo(box.bottomRightCorner.x, box.bottomRightCorner.y);
    ctx.lineTo(box.bottomLeftCorner.x, box.bottomLeftCorner.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  const startCamera = useCallback(
    async (override?: {
      deviceId?: string;
      facing?: 'environment' | 'user';
    }) => {
      setCameraError(null);
      setScanCompleted(false);
      dedupeScanStateRef.current = { lockedText: '', lastSeenAt: 0 };
      userStoppedRef.current = false;
      stopCamera();
      const requestId = ++startRequestIdRef.current;

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Trình duyệt không hỗ trợ truy cập Camera (cần chạy trên localhost, HTTPS hoặc ứng dụng Desktop).'
        );
        return;
      }

      const effectiveDeviceId =
        override?.deviceId !== undefined ? override.deviceId : selectedDeviceId;
      const effectiveFacing = override?.facing ?? facingMode;

      setCameraStarting(true);
      try {
        const constraints = buildCameraConstraints({
          selectedDeviceId: effectiveDeviceId,
          facingMode: effectiveFacing,
          devices,
        });

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: effectiveFacing },
            audio: false,
          });
        }

        if (requestId !== startRequestIdRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          try {
            const caps = videoTrack.getCapabilities?.() as
              | (MediaTrackCapabilities & { torch?: boolean; focusMode?: string[] })
              | undefined;
            setTorchSupported(Boolean(caps?.torch));
            if (caps?.focusMode?.includes('continuous')) {
              videoTrack
                .applyConstraints({
                  advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
                })
                .catch(() => {});
            }
          } catch {
            setTorchSupported(false);
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraStarting(false);
        setCameraActive(true);
        await refreshCameras();

        let frameCounter = 0;
        const scanStep = async () => {
          const video = videoRef.current;
          const canvas = scanCanvasRef.current;
          if (!video || !canvas || !streamRef.current || requestId !== startRequestIdRef.current) {
            return;
          }

          if (video.readyState >= video.HAVE_CURRENT_DATA && video.videoWidth > 0) {
            try {
              const { result: found, boxWidth, boxHeight } = await decodeVideoFrameFast(
                video,
                canvas,
                frameCounter++
              );

              if (requestId !== startRequestIdRef.current || !streamRef.current) return;

              if (boxWidth > 0 && boxHeight > 0) {
                drawOverlayBox(found?.location, boxWidth, boxHeight);
              }

              const now = Date.now();
              const evaluated = evaluateContinuousScan(
                dedupeScanStateRef.current,
                found?.data || null,
                now
              );
              dedupeScanStateRef.current = evaluated.nextState;

              if (evaluated.accept && found && found.data) {
                const isSingleScanStop =
                  !continuousRef.current && scanModeRef.current !== 'attendance';
                const src =
                  scanModeRef.current === 'attendance'
                    ? 'Điểm danh Webcam'
                    : 'Webcam';
                handleDecoded(found.data, src, found.format);
                if (isSingleScanStop) {
                  setScanCompleted(true);
                  setCameraToast(null);
                  userStoppedRef.current = true;
                  stopCamera();
                  if (typeof window !== 'undefined' && window.innerWidth < 1280) {
                    window.setTimeout(() => {
                      resultCardRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'nearest',
                      });
                    }, 180);
                  }
                  return;
                }
              }
            } catch {
              // continue cleanly
            }
          }

          if (requestId === startRequestIdRef.current && streamRef.current) {
            const delayMs = hasNativeBarcodeDetector() ? 50 : 75;
            scanTimerRef.current = window.setTimeout(scanStep, delayMs);
          }
        };

        scanTimerRef.current = window.setTimeout(scanStep, 60);
      } catch (err) {
        if (requestId !== startRequestIdRef.current) return;
        setCameraStarting(false);
        const msg = err instanceof Error ? err.message : '';
        if (/NotAllowed|Permission/i.test(msg)) {
          setCameraError(
            'Quyền sử dụng Camera bị từ chối. Hãy cấp quyền Camera trong trình duyệt/điện thoại rồi bấm Bật Camera.'
          );
        } else if (/NotFound|DevicesNotFound/i.test(msg)) {
          setCameraError(
            'Không tìm thấy Camera trên thiết bị này. Hãy chuyển sang chế độ Ảnh & PDF.'
          );
        } else {
          setCameraError(`Không thể bật Camera (${msg || 'Lỗi thiết bị'}).`);
        }
      }
    },
    [devices, facingMode, handleDecoded, refreshCameras, selectedDeviceId, stopCamera]
  );

  // Auto-start rear camera immediately when entering or switching to Camera / Attendance mode
  useEffect(() => {
    if (scanMode === 'camera' || scanMode === 'attendance') {
      userStoppedRef.current = false;
      setScanCompleted(false);
      if (!streamRef.current) {
        startCamera();
      }
    } else {
      userStoppedRef.current = false;
      setScanCompleted(false);
      stopCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanMode]);

  const handleToggleFacing = () => {
    const nextFacing: 'environment' | 'user' =
      facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    setSelectedDeviceId('');
    if (cameraActive) {
      startCamera({ deviceId: '', facing: nextFacing });
    }
  };

  const handleSelectCameraDevice = (nextDeviceId: string) => {
    setSelectedDeviceId(nextDeviceId);
    if (cameraActive) {
      startCamera({ deviceId: nextDeviceId, facing: facingMode });
    }
  };

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // ignore
    }
  };

  const scrollToResultCard = () => {
    resultCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleScanNextCode = () => {
    cameraStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    startCamera();
  };

  const processFiles = useCallback(
    async (files: Blob[], sourceLabel: string) => {
      setImageError(null);
      setImageStatus(null);
      let totalFound = 0;

      for (const blob of files) {
        const isPdf =
          blob.type === 'application/pdf' ||
          (blob instanceof File && /\.pdf$/i.test(blob.name));

        if (isPdf && blob instanceof File) {
          setPdfScanning(true);
          try {
            const { scanQRFromPdfFile } = await import('../utils/pdfScanner');
            const summary = await scanQRFromPdfFile(blob);
            if (summary.previewDataUrl) {
              setImagePreviewUrl(summary.previewDataUrl);
            }
            for (const hit of summary.hits) {
              handleDecoded(hit.data, `PDF trang ${hit.pageNumber}`, hit.format);
              totalFound++;
            }
            if (summary.hits.length > 0) {
              setImageStatus(
                `Đã giải mã ${summary.hits.length} mã từ tệp PDF (${summary.totalPages} trang).`
              );
            }
          } catch {
            setImageError('Không thể đọc tệp PDF này. Vui lòng kiểm tra xem tệp có bị mã hóa mật khẩu không.');
          } finally {
            setPdfScanning(false);
          }
        } else {
          try {
            const { img, dataUrl } = await loadFileAsImage(blob);
            setImagePreviewUrl(dataUrl);
            const decoded = await decodeQRFromImageSource(img);
            if (decoded && decoded.data) {
              handleDecoded(decoded.data, sourceLabel, decoded.format);
              totalFound++;
            }
          } catch {
            // continue
          }
        }
      }

      if (totalFound === 0) {
        setImageError((prev) =>
          prev ||
          'Không tìm thấy mã QR/mã vạch hợp lệ trong ảnh. Hãy thử ảnh rõ nét hơn hoặc cắt gọn vùng chứa mã.'
        );
      } else if (!files.some((f) => f.type === 'application/pdf')) {
        setImageStatus(
          files.length > 1
            ? `Đã giải mã thành công ${totalFound}/${files.length} ảnh.`
            : 'Giải mã ảnh thành công!'
        );
      }
    },
    [handleDecoded]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageBlobs: Blob[] = [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imageBlobs.push(f);
        }
      }
      if (imageBlobs.length > 0) {
        e.preventDefault();
        setScanMode('image');
        processFiles(imageBlobs, 'Clipboard (Ctrl+V)');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [processFiles]);

  const handleReadClipboardButton = async () => {
    setImageError(null);
    setImageStatus(null);
    try {
      if (!navigator.clipboard?.read) {
        setImageError('Hãy nhấn tổ hợp phím Ctrl + V để dán trực tiếp ảnh từ Clipboard.');
        return;
      }
      const clipItems = await navigator.clipboard.read();
      const blobs: Blob[] = [];
      for (const item of clipItems) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          blobs.push(await item.getType(imgType));
        }
      }
      if (blobs.length === 0) {
        setImageError('Không có hình ảnh nào trong Clipboard. Hãy chụp màn hình hoặc sao chép ảnh mã trước.');
        return;
      }
      setScanMode('image');
      await processFiles(blobs, 'Clipboard');
    } catch {
      setImageError('Vui lòng nhấn trực tiếp Ctrl + V trên bàn phím để dán ảnh.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      processFiles(files, 'Tải ảnh');
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter(
      (f) => f.type.startsWith('image/') || f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
    );
    if (files.length > 0) {
      setScanMode('image');
      processFiles(files, 'Kéo thả tệp');
    }
  };

  const copyText = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const downloadVcf = (rawVcard: string) => {
    const blob = new Blob([rawVcard], { type: 'text/vcard;charset=utf-8' });
    triggerBrowserDownload(blob, 'DanhBa_QR.vcf');
  };

  const updateAttendanceNote = (id: string, note: string) => {
    setAttendanceRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, note } : r))
    );
  };

  const isCameraView = scanMode === 'camera' || scanMode === 'attendance';
  const resultAccent = latestResult ? getCategoryAccent(latestResult.category) : null;
  const ResultIcon = resultAccent?.icon || Sparkles;

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Sleek Compact Header + Segmented Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 flex items-center justify-center text-white shadow-sm shadow-indigo-500/25 shrink-0">
              <ScanLine className="w-4.5 h-4.5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Quét mã thông minh
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {FORMAT_BADGES.map((badge) => (
              <span
                key={badge}
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/80"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>

        {/* Modern 3-Pill Segmented Control */}
        <div className="grid grid-cols-3 sm:inline-flex bg-slate-200/70 p-1 rounded-2xl gap-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setScanMode('camera')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              scanMode === 'camera'
                ? 'bg-gradient-to-r from-indigo-600 to-sky-500 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span>Camera</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('image')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              scanMode === 'image'
                ? 'bg-gradient-to-r from-indigo-600 to-sky-500 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Ảnh & PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('attendance')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              scanMode === 'attendance'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Điểm danh</span>
            {attendanceRecords.length > 0 && (
              <span
                className={`px-1.5 rounded-full text-[10px] font-bold ${
                  scanMode === 'attendance'
                    ? 'bg-white/25 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {attendanceRecords.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main 2-Column Scanner Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Pro Full-Bleed Camera Stage OR Modern Image/PDF Dropzone */}
        <div className="xl:col-span-7 space-y-3.5">
          {isCameraView ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-3 sm:p-4 space-y-3">
              {/* Attendance Session Bar (only when in Attendance mode) */}
              {scanMode === 'attendance' && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex-1 min-w-0">
                    <label className="block text-[11px] font-semibold text-emerald-900 mb-1">
                      Tên phiên Điểm danh / Kiểm kê
                    </label>
                    <input
                      type="text"
                      value={sessionTitle}
                      onChange={(e) => setSessionTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-emerald-200 rounded-xl"
                    />
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 cursor-pointer shrink-0 sm:pt-4">
                    <input
                      type="checkbox"
                      checked={dedupeAttendance}
                      onChange={(e) => setDedupeAttendance(e.target.checked)}
                      className="rounded border-emerald-300 text-emerald-600"
                    />
                    Chống quét trùng
                  </label>
                </div>
              )}

              {/* Pro Full-Bleed Camera Stage */}
              <div
                ref={cameraStageRef}
                className="relative aspect-square sm:aspect-[16/10] bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center ring-1 ring-slate-900/20 shadow-inner"
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    mirror ? '-scale-x-100' : ''
                  } ${cameraActive ? 'block' : 'hidden'}`}
                />
                <canvas
                  ref={overlayCanvasRef}
                  className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
                    mirror ? '-scale-x-100' : ''
                  } ${cameraActive ? 'block' : 'hidden'}`}
                />
                <canvas ref={scanCanvasRef} className="hidden" />

                {cameraActive ? (
                  <>
                    {/* Floating Glass Top HUD Bar */}
                    <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
                      <div
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md text-[11px] font-semibold border transition-colors ${
                          scanFlash
                            ? 'bg-emerald-500/90 text-white border-emerald-300/60 shadow-lg shadow-emerald-500/30'
                            : 'bg-slate-950/65 text-white border-white/15'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            scanFlash
                              ? 'bg-white scale-125'
                              : 'bg-emerald-400 animate-pulse'
                          }`}
                        />
                        <span>
                          {scanFlash
                            ? 'Đã quét thành công!'
                            : hasNativeBarcodeDetector()
                              ? 'Đang quét siêu tốc'
                              : 'Đang quét mã...'}
                        </span>
                      </div>

                      {/* Compact Glass Quick-Action Buttons right on Camera */}
                      <div className="flex items-center gap-1.5">
                        {torchSupported && (
                          <button
                            type="button"
                            onClick={handleToggleTorch}
                            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer ${
                              torchOn
                                ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-400/30'
                                : 'bg-slate-950/65 text-white border-white/15 hover:bg-slate-900/80'
                            }`}
                            title={torchOn ? 'Tắt đèn Flash' : 'Bật đèn Flash'}
                          >
                            <Flashlight className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleToggleFacing}
                          className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-950/65 hover:bg-slate-900/80 text-white backdrop-blur-md border border-white/15 transition-all cursor-pointer"
                          title={
                            facingMode === 'environment'
                              ? 'Đang dùng Camera sau — bấm để chuyển Camera trước'
                              : 'Đang dùng Camera trước — bấm để chuyển Camera sau'
                          }
                        >
                          <SwitchCamera className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSoundEnabled(!soundEnabled)}
                          className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-950/65 hover:bg-slate-900/80 text-white backdrop-blur-md border border-white/15 transition-all cursor-pointer"
                          title={soundEnabled ? 'Tắt âm thanh bíp' : 'Bật âm thanh bíp'}
                        >
                          {soundEnabled ? (
                            <Volume2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <VolumeX className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMirror(!mirror)}
                          className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer ${
                            mirror
                              ? 'bg-indigo-600/90 text-white border-indigo-300/60'
                              : 'bg-slate-950/65 text-white border-white/15 hover:bg-slate-900/80'
                          }`}
                          title="Lật gương camera"
                        >
                          <FlipHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Pro 4-Corner Glowing L-Bracket Viewfinder */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div
                        className={`relative w-52 h-52 sm:w-64 sm:h-64 rounded-3xl transition-all duration-200 shadow-[0_0_0_9999px_rgba(2,6,23,0.48)] ${
                          scanFlash ? 'scale-105 bg-emerald-400/15' : ''
                        }`}
                      >
                        {/* Top-Left Corner */}
                        <span
                          className={`absolute -top-0.5 -left-0.5 w-10 h-10 border-t-4 border-l-4 rounded-tl-3xl transition-colors ${
                            scanFlash
                              ? 'border-emerald-400 drop-shadow-[0_0_10px_#34d399]'
                              : 'border-sky-400 drop-shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                          }`}
                        />
                        {/* Top-Right Corner */}
                        <span
                          className={`absolute -top-0.5 -right-0.5 w-10 h-10 border-t-4 border-r-4 rounded-tr-3xl transition-colors ${
                            scanFlash
                              ? 'border-emerald-400 drop-shadow-[0_0_10px_#34d399]'
                              : 'border-sky-400 drop-shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                          }`}
                        />
                        {/* Bottom-Left Corner */}
                        <span
                          className={`absolute -bottom-0.5 -left-0.5 w-10 h-10 border-b-4 border-l-4 rounded-bl-3xl transition-colors ${
                            scanFlash
                              ? 'border-emerald-400 drop-shadow-[0_0_10px_#34d399]'
                              : 'border-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.7)]'
                          }`}
                        />
                        {/* Bottom-Right Corner */}
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-10 h-10 border-b-4 border-r-4 rounded-br-3xl transition-colors ${
                            scanFlash
                              ? 'border-emerald-400 drop-shadow-[0_0_10px_#34d399]'
                              : 'border-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.7)]'
                          }`}
                        />

                        {/* Animated Glowing Laser Sweep */}
                        {!scanFlash && (
                          <div className="absolute left-3 right-3 h-1 rounded-full bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_18px_#38bdf8] animate-scan-line" />
                        )}

                        {/* Instant Center Checkmark Badge on Scan Success */}
                        {scanFlash && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-16 h-16 rounded-full bg-emerald-500/95 text-white flex items-center justify-center shadow-2xl shadow-emerald-500/50 ring-4 ring-white/40">
                              <CheckCircle2 className="w-9 h-9" />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Subtle Guide Pill at Bottom when No Toast Active */}
                    {!cameraToast && (
                      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex justify-center">
                        <span className="px-3.5 py-1 rounded-full bg-slate-950/70 backdrop-blur-md border border-white/10 text-[11px] font-medium text-slate-100 whitespace-nowrap">
                          Đưa mã QR / mã vạch vào giữa khung
                        </span>
                      </div>
                    )}
                  </>
                ) : cameraStarting ? (
                  <div className="text-center px-6 py-10 space-y-3">
                    <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-indigo-500/25 to-sky-500/25 border border-indigo-400/30 text-sky-300 flex items-center justify-center mx-auto">
                      <Loader2 className="w-8 h-8 animate-spin" />
                    </div>
                    <p className="text-sm font-bold text-white">
                      Đang khởi động Camera sau...
                    </p>
                    <p className="text-xs text-slate-400 max-w-xs mx-auto">
                      Sẵn sàng quét tức thì mã QR, VietQR, CCCD & mã vạch 1D/2D.
                    </p>
                  </div>
                ) : scanCompleted && latestResult ? (
                  <div className="text-center px-6 py-8 space-y-3.5">
                    <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                      <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm sm:text-base font-bold text-white">
                        Đã quét thành công!
                      </p>
                      <p className="text-xs text-emerald-200 max-w-xs mx-auto truncate">
                        {latestResult.summary}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Camera đã tự động dừng để tránh quét lặp lại.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleScanNextCode}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 to-sky-500 hover:from-indigo-500 hover:to-sky-400 text-white text-xs font-bold shadow-lg shadow-indigo-500/30 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        Quét mã tiếp theo
                      </button>
                      <button
                        type="button"
                        onClick={scrollToResultCard}
                        className="inline-flex items-center gap-1 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold cursor-pointer"
                      >
                        Xem kết quả
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center px-6 py-10 space-y-3.5">
                    <div className="w-16 h-16 rounded-3xl bg-slate-800/90 border border-slate-700 text-slate-300 flex items-center justify-center mx-auto">
                      <Camera className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-white">Camera đang tạm dừng</p>
                      <p className="text-xs text-slate-400 max-w-xs mx-auto">
                        Nhấn nút bên dưới để mở lại khung quét tức thì.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startCamera()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 to-sky-500 hover:from-indigo-500 hover:to-sky-400 text-white text-xs font-bold shadow-lg shadow-indigo-500/30 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Bật Camera quét ngay
                    </button>
                  </div>
                )}

                {/* Floating Emerald Glass Success Toast Overlay (always visible on camera!) */}
                {cameraToast && (
                  <div className="absolute bottom-3 left-3 right-3 z-20 rounded-2xl bg-emerald-600/95 backdrop-blur-md text-white px-3.5 py-3 shadow-2xl border border-emerald-300/40 flex items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1.5">
                          <span>Quét thành công!</span>
                          {cameraToast.parsed.format && (
                            <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-mono">
                              {cameraToast.parsed.format}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-emerald-50 truncate mt-0.5">
                          {cameraToast.parsed.summary}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText('cam-toast', cameraToast.parsed.raw)}
                        className="px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-[11px] font-semibold cursor-pointer"
                      >
                        {copiedKey === 'cam-toast' ? 'Đã chép' : 'Chép'}
                      </button>
                      <button
                        type="button"
                        onClick={scrollToResultCard}
                        className="inline-flex items-center gap-0.5 px-3 py-1.5 rounded-xl bg-white text-emerald-700 hover:bg-emerald-50 text-[11px] font-bold shadow-xs cursor-pointer"
                      >
                        Chi tiết
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}

              {scanMode === 'attendance' && attendanceNotice && (
                <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{attendanceNotice}</span>
                </div>
              )}

              {/* Sleek Minimal Bottom Control Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => handleSelectCameraDevice(e.target.value)}
                    className="min-w-0 flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  >
                    <option value="">
                      {facingMode === 'environment'
                        ? 'Camera sau (Ưu tiên tự động)'
                        : 'Camera trước (Tự động)'}
                    </option>
                    {devices.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Camera #${i + 1}`}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={refreshCameras}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 shrink-0 cursor-pointer"
                    title="Làm mới danh sách camera"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5">
                  {scanMode === 'camera' && (
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={continuous}
                        onChange={(e) => setContinuous(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      Quét liên tục
                    </label>
                  )}

                  {!cameraActive ? (
                    <button
                      type="button"
                      onClick={() => startCamera()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs shrink-0 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Bật Camera
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        userStoppedRef.current = true;
                        stopCamera();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      <CameraOff className="w-3.5 h-3.5" />
                      Tắt Camera
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-slate-400 flex items-center gap-1.5 pt-1 border-t border-slate-100">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Xử lý 100% cục bộ trong RAM (NĐ 13/2023/NĐ-CP) — không lưu hình ảnh hay gửi ra Internet.</span>
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              {/* Modern Gradient-Accented Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center transition-all ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/70 scale-[1.01]'
                    : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white flex items-center justify-center mx-auto mb-3.5 shadow-md shadow-indigo-500/25">
                  {pdfScanning ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <Upload className="w-7 h-7" />
                  )}
                </div>
                <p className="text-sm sm:text-base font-bold text-slate-900">
                  Kéo thả ảnh hoặc tệp PDF vào đây
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Hỗ trợ PNG, JPG, WEBP, ảnh chụp màn hình (<kbd className="px-1.5 py-0.5 rounded bg-slate-200/80 font-mono text-[10px]">Ctrl+V</kbd>) và <strong>tệp PDF nhiều trang</strong>.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                  <button
                    type="button"
                    disabled={pdfScanning}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 hover:from-indigo-700 hover:to-sky-600 disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    Chọn ảnh hoặc PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleReadClipboardButton}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <ClipboardPaste className="w-4 h-4 text-indigo-600" />
                    Dán từ Clipboard
                  </button>
                </div>
              </div>

              {pdfScanning && (
                <div className="px-4 py-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  Đang quét mã QR / mã vạch trên các trang PDF cục bộ...
                </div>
              )}

              {imageStatus && (
                <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{imageStatus}</span>
                </div>
              )}

              {imageError && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{imageError}</span>
                </div>
              )}

              {imagePreviewUrl && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col items-center">
                  <span className="text-[11px] font-semibold text-slate-500 self-start mb-2">
                    Ảnh / trang PDF vừa giải mã
                  </span>
                  <img
                    src={imagePreviewUrl}
                    alt="QR uploaded preview"
                    className="max-h-64 rounded-xl object-contain"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Attendance Table OR Elevated Color-Coded Smart Decoded Result */}
        <div ref={resultCardRef} className="xl:col-span-5 space-y-4">
          {scanMode === 'attendance' ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                    Danh sách đã quét ({attendanceRecords.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Ghi chú trực tiếp và xuất ngay bảng Excel.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={attendanceRecords.length === 0}
                    onClick={() =>
                      exportAttendanceToExcel(
                        sessionTitle,
                        [...attendanceRecords].reverse()
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Xuất Excel
                  </button>
                  {attendanceRecords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttendanceRecords([]);
                        setAttendanceNotice(null);
                      }}
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Làm mới phiên"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {attendanceRecords.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <ClipboardCheck className="w-6 h-6" />
                  </div>
                  <p className="font-semibold text-slate-600">
                    Chưa có mã nào trong phiên điểm danh
                  </p>
                  <p className="max-w-xs mx-auto">
                    Đưa lần lượt từng mã QR học sinh hoặc tem thiết bị vào khung Camera để tự động ghi nhận.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                  {attendanceRecords.map((rec, idx) => (
                    <div key={rec.id} className="py-2.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 break-all">
                            <span className="text-indigo-600 font-mono mr-1.5">
                              #{attendanceRecords.length - idx}
                            </span>
                            {rec.summary}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {rec.categoryLabel} • {rec.scannedAt}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAttendanceRecords((prev) =>
                              prev.filter((r) => r.id !== rec.id)
                            )
                          }
                          className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={rec.note}
                        onChange={(e) => updateAttendanceNote(rec.id, e.target.value)}
                        placeholder="Thêm ghi chú (VD: Có mặt, Thiết bị tốt)..."
                        className="w-full px-2.5 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              {/* Color-Coded Header Banner when Result Exists */}
              {latestResult && resultAccent ? (
                <div
                  className={`bg-gradient-to-r ${resultAccent.gradient} px-5 py-4 text-white flex items-start justify-between gap-3`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
                      <ResultIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold leading-tight">
                          {latestResult.title}
                        </span>
                        {latestResult.format && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/20">
                            {latestResult.format}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-white/85 truncate mt-0.5">
                        {latestResult.summary}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="px-5 pt-5 pb-3 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    Kết quả giải mã thông minh
                  </h3>
                </div>
              )}

              <div className="p-5 space-y-4">
                {latestResult ? (
                  <>
                    {/* Structured Copyable Fields */}
                    <div className="space-y-2">
                      {latestResult.details.map((field, idx) => (
                        <div
                          key={`${field.label}-${idx}`}
                          className="flex items-start justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] text-slate-500">
                              {field.label}
                            </div>
                            <div className="text-xs font-semibold text-slate-900 break-all mt-0.5">
                              {field.value}
                            </div>
                          </div>
                          {field.copyable && (
                            <button
                              type="button"
                              onClick={() => copyText(`field-${idx}`, field.value)}
                              className="p-1.5 rounded-xl hover:bg-slate-200/70 text-slate-500 shrink-0 cursor-pointer"
                              title="Sao chép"
                            >
                              {copiedKey === `field-${idx}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Smart Action Buttons */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => copyText('raw', latestResult.raw)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                      >
                        {copiedKey === 'raw' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedKey === 'raw' ? 'Đã sao chép' : 'Chép toàn bộ'}
                      </button>

                      {latestResult.actionUrl && (
                        <button
                          type="button"
                          onClick={() => onRequestOpenUrl(latestResult.actionUrl!)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {latestResult.actionLabel || 'Mở'}
                        </button>
                      )}

                      {latestResult.category === 'vcard' && (
                        <button
                          type="button"
                          onClick={() => downloadVcf(latestResult.raw)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Lưu .vcf
                        </button>
                      )}
                    </div>

                      <button
                        type="button"
                        onClick={() =>
                          onReuseInGenerator(latestResult.raw, latestResult.summary)
                        }
                        className="w-full py-2.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Tạo lại mã QR đẹp hơn từ dữ liệu này →
                      </button>

                      {scanMode === 'camera' && !cameraActive && (
                        <button
                          type="button"
                          onClick={handleScanNextCode}
                          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-500 hover:from-indigo-700 hover:to-sky-600 text-white text-xs font-bold shadow-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                          Quét mã tiếp theo
                        </button>
                      )}
                  </>
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                      <ScanLine className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-slate-800">
                        Sẵn sàng nhận diện mã
                      </p>
                      <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                        Hướng Camera vào mã QR, VietQR, CCCD hoặc mã vạch sản phẩm. Kết quả phân tích chi tiết sẽ hiển thị tức thì tại đây.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Session Scan Feed */}
          {sessionScans.length > 0 && scanMode !== 'attendance' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-xs font-bold text-slate-700">
                  Vừa quét gần đây ({sessionScans.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setSessionScans([])}
                  className="text-[11px] text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  Xóa nhanh
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {sessionScans.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setLatestResult(sc.parsed)}
                    className="w-full py-2.5 px-2.5 hover:bg-slate-50 rounded-xl text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {sc.parsed.summary}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {sc.source} • {sc.time}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 shrink-0">
                      {CATEGORY_LABELS[sc.parsed.category]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
