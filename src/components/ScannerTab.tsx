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
} from 'lucide-react';
import type { HistoryItem, ParsedQRResult } from '../types/qr';
import { CATEGORY_LABELS, parseQRContent } from '../utils/qrPayload';
import {
  buildCameraConstraints,
  decodeImageData,
  decodeQRFromImageSource,
  loadFileAsImage,
  SUPPORTED_BARCODE_FORMATS_LABEL,
  type QRScanBox,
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
  const [continuous, setContinuous] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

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
  const rafRef = useRef<number | null>(null);
  const startRequestIdRef = useRef(0);
  const userStoppedRef = useRef(false);
  const lastScannedRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanModeRef = useRef<ScanMode>(scanMode);
  const dedupeRef = useRef<boolean>(dedupeAttendance);

  useEffect(() => {
    scanModeRef.current = scanMode;
  }, [scanMode]);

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

      // If in Attendance / Inventory mode, log to attendance table with deduplication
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
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStarting(false);
    setCameraActive(false);
  }, []);

  // Load camera list WITHOUT overriding selectedDeviceId (so mobile always defaults to rear camera!)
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
    return () => stopCamera();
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

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = Math.max(4, Math.round(width / 140));
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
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

        // Guard against unmount or superseded camera start request (e.g. React StrictMode / fast tab switch)
        if (requestId !== startRequestIdRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraStarting(false);
        setCameraActive(true);
        await refreshCameras();

        let frameCounter = 0;
        const tick = () => {
          const video = videoRef.current;
          const canvas = scanCanvasRef.current;
          if (!video || !canvas || !streamRef.current) return;

          if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const runMulti = frameCounter % 3 === 0;
              frameCounter++;
              const found = decodeImageData(imgData, 'attemptBoth', runMulti);
              drawOverlayBox(found?.location, canvas.width, canvas.height);

              if (found && found.data) {
                const now = Date.now();
                const isDuplicateBurst =
                  found.data === lastScannedRef.current.text &&
                  now - lastScannedRef.current.at < 2500;

                if (!isDuplicateBurst) {
                  lastScannedRef.current = { text: found.data, at: now };
                  const src =
                    scanModeRef.current === 'attendance'
                      ? 'Điểm danh Webcam'
                      : 'Webcam';
                  handleDecoded(found.data, src, found.format);
                  if (!continuous && scanModeRef.current !== 'attendance') {
                    userStoppedRef.current = true;
                    stopCamera();
                    return;
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (requestId !== startRequestIdRef.current) return;
        setCameraStarting(false);
        const msg = err instanceof Error ? err.message : '';
        if (/NotAllowed|Permission/i.test(msg)) {
          setCameraError(
            'Quyền sử dụng Camera bị từ chối. Thầy hãy cho phép truy cập Camera trên trình duyệt/điện thoại rồi bấm Bật Camera quét.'
          );
        } else if (/NotFound|DevicesNotFound/i.test(msg)) {
          setCameraError(
            'Không tìm thấy Camera trên thiết bị này. Thầy có thể chuyển sang tab Ảnh, PDF & Ctrl+V.'
          );
        } else {
          setCameraError(`Không thể bật Camera (${msg || 'Lỗi thiết bị'}).`);
        }
      }
    },
    [continuous, devices, facingMode, handleDecoded, refreshCameras, selectedDeviceId, stopCamera]
  );

  // Auto-start rear camera immediately when entering Camera / Attendance scan mode
  useEffect(() => {
    if (scanMode === 'camera' || scanMode === 'attendance') {
      if (!streamRef.current && !userStoppedRef.current) {
        startCamera();
      }
    } else {
      userStoppedRef.current = false;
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

  // Process uploaded images AND PDF files!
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
                `Đã giải mã ${summary.hits.length} mã QR từ tệp PDF (${summary.totalPages} trang).`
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
          'Không tìm thấy mã QR hợp lệ trong ảnh/PDF. Thầy hãy thử ảnh rõ nét hơn hoặc cắt gọn vùng chứa mã QR.'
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

  // Global Ctrl+V Paste listener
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
        setImageError('Không có hình ảnh nào trong Clipboard. Hãy chụp màn hình hoặc sao chép ảnh mã QR trước.');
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

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Quét đa định dạng (QR, Mã vạch 1D/2D, PDF & Điểm danh)
          </h2>
          <p className="text-sm text-slate-500">
            Hỗ trợ: <span className="font-medium text-slate-700">{SUPPORTED_BARCODE_FORMATS_LABEL}</span> • nhấn <kbd className="px-1.5 py-0.5 text-xs font-mono bg-slate-200/80 rounded">Ctrl+V</kbd> để dán ảnh trực tiếp.
          </p>
        </div>

        {/* 3-Mode Switcher */}
        <div className="inline-flex flex-wrap bg-slate-200/70 p-1 rounded-xl self-start gap-1">
          <button
            type="button"
            onClick={() => setScanMode('camera')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              scanMode === 'camera'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="w-4 h-4" />
            Quét Webcam
          </button>
          <button
            type="button"
            onClick={() => setScanMode('image')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              scanMode === 'image'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            Ảnh, PDF & Ctrl+V
          </button>
          <button
            type="button"
            onClick={() => setScanMode('attendance')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              scanMode === 'attendance'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            Điểm danh / Kiểm kê
            {attendanceRecords.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px]">
                {attendanceRecords.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main 2-column area */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Camera or Image/PDF Viewport */}
        <div className="xl:col-span-7 space-y-4">
          {isCameraView ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
              {scanMode === 'attendance' && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-emerald-900 mb-1">
                      Tên phiên Điểm danh / Kiểm kê
                    </label>
                    <input
                      type="text"
                      value={sessionTitle}
                      onChange={(e) => setSessionTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg"
                    />
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900 cursor-pointer shrink-0 pt-3 sm:pt-4">
                    <input
                      type="checkbox"
                      checked={dedupeAttendance}
                      onChange={(e) => setDedupeAttendance(e.target.checked)}
                      className="rounded border-emerald-300 text-emerald-600"
                    />
                    Tự động chống quét trùng
                  </label>
                </div>
              )}

              {/* Camera Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => handleSelectCameraDevice(e.target.value)}
                    className="min-w-0 flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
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
                    onClick={handleToggleFacing}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shrink-0 cursor-pointer"
                    title="Đổi nhanh giữa Camera sau và Camera trước"
                  >
                    <SwitchCamera className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="hidden min-[380px]:inline">
                      {facingMode === 'environment' ? 'Cam sau' : 'Cam trước'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={refreshCameras}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 shrink-0 cursor-pointer"
                    title="Làm mới danh sách camera"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    {scanMode === 'attendance'
                      ? 'Bắt đầu quét điểm danh'
                      : 'Bật Camera quét'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      userStoppedRef.current = true;
                      stopCamera();
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs shrink-0 cursor-pointer"
                  >
                    <CameraOff className="w-4 h-4" />
                    Tắt Camera
                  </button>
                )}
              </div>

              {/* Camera Viewport */}
              <div className="relative aspect-video bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center">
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
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-2xl border-2 border-white/40 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]">
                      <div className="absolute left-2 right-2 h-0.5 bg-emerald-400 shadow-[0_0_12px_#34d399] animate-scan-line" />
                    </div>
                  </div>
                ) : cameraStarting ? (
                  <div className="text-center px-6 py-10 space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 text-indigo-300 flex items-center justify-center mx-auto">
                      <Loader2 className="w-7 h-7 animate-spin" />
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Đang tự động bật Camera...
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Đưa mã QR hoặc mã vạch vào khung hình để quét ngay.
                    </p>
                  </div>
                ) : (
                  <div className="text-center px-6 py-10 space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-slate-800 text-slate-300 flex items-center justify-center mx-auto">
                      <Camera className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Camera đang tắt
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      {scanMode === 'attendance'
                        ? 'Bật Camera để quét liên tục thẻ học sinh / tem thiết bị, tự động chống trùng và xuất Excel.'
                        : 'Nhấn Bật Camera quét và đưa mã QR vào khung hình để giải mã tự động.'}
                    </p>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}

              {scanMode === 'attendance' && attendanceNotice && (
                <div className="px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                  {attendanceNotice}
                </div>
              )}

              {/* Camera Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-4">
                  {scanMode === 'camera' && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={continuous}
                        onChange={(e) => setContinuous(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      Quét liên tục nhiều mã
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={() => setMirror(!mirror)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                      mirror
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    Lật gương
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  {soundEnabled ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                      Âm thanh: Bật
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                      Âm thanh: Tắt
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-100">
                Bảo mật NĐ 13/2023/NĐ-CP: Hình ảnh từ Webcam chỉ giải mã tức thời trong bộ nhớ RAM, tuyệt đối không ghi hình hay truyền ra Internet.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
              {/* Dropzone supporting Images AND PDF */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/70'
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
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                  {pdfScanning ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <Upload className="w-6 h-6" />
                  )}
                </div>
                <p className="text-sm font-bold text-slate-800">
                  Kéo thả ảnh hoặc tệp PDF chứa mã QR vào đây
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Hỗ trợ PNG, JPG, WEBP, ảnh chụp màn hình và <strong>tệp PDF nhiều trang</strong> (tự động quét nhiều mã QR trên cùng 1 trang PDF!)
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
                  <button
                    type="button"
                    disabled={pdfScanning}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    Chọn ảnh hoặc PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleReadClipboardButton}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <ClipboardPaste className="w-4 h-4 text-indigo-600" />
                    Dán từ Clipboard (Ctrl+V)
                  </button>
                </div>
              </div>

              {pdfScanning && (
                <div className="px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang quét mã QR trên các trang PDF cục bộ...
                </div>
              )}

              {imageStatus && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                  {imageStatus}
                </div>
              )}

              {imageError && (
                <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{imageError}</span>
                </div>
              )}

              {imagePreviewUrl && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col items-center">
                  <span className="text-[11px] font-medium text-slate-400 self-start mb-2">
                    Xem trước ảnh / trang PDF vừa quét
                  </span>
                  <img
                    src={imagePreviewUrl}
                    alt="QR uploaded preview"
                    className="max-h-64 rounded-lg object-contain"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Attendance Table (when in attendance mode) OR Smart Decoded Result */}
        <div className="xl:col-span-5 space-y-4">
          {scanMode === 'attendance' ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                    Danh sách đã quét ({attendanceRecords.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Có thể ghi chú trực tiếp và xuất ngay tệp Excel.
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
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
                      className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Làm mới phiên"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {attendanceRecords.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-xs space-y-1">
                  <p className="font-semibold text-slate-500">
                    Chưa có mã nào được quét trong phiên này
                  </p>
                  <p>
                    Bật Camera ở bên trái và đưa lần lượt từng mã QR vào khung hình.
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
                        className="w-full px-2.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  Kết quả giải mã thông minh
                </h3>
                {latestResult && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {latestResult.format && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                        {latestResult.format}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {CATEGORY_LABELS[latestResult.category]}
                    </span>
                  </div>
                )}
              </div>

              {latestResult ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 p-3.5">
                    <div className="text-xs font-bold text-emerald-900">
                      {latestResult.title}
                    </div>
                    <div className="text-xs text-emerald-800 mt-1 break-all">
                      {latestResult.summary}
                    </div>
                  </div>

                  {/* Structured fields */}
                  <div className="space-y-2">
                    {latestResult.details.map((field, idx) => (
                      <div
                        key={`${field.label}-${idx}`}
                        className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500">
                            {field.label}
                          </div>
                          <div className="text-xs font-semibold text-slate-800 break-all mt-0.5">
                            {field.value}
                          </div>
                        </div>
                        {field.copyable && (
                          <button
                            type="button"
                            onClick={() => copyText(`field-${idx}`, field.value)}
                            className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500 shrink-0 cursor-pointer"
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
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {copiedKey === 'raw' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'raw' ? 'Đã chép' : 'Chép toàn bộ'}
                    </button>

                    {latestResult.actionUrl && (
                      <button
                        type="button"
                        onClick={() => onRequestOpenUrl(latestResult.actionUrl!)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {latestResult.actionLabel || 'Mở'}
                      </button>
                    )}

                    {latestResult.category === 'vcard' && (
                      <button
                        type="button"
                        onClick={() => downloadVcf(latestResult.raw)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Lưu danh bạ (.vcf)
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onReuseInGenerator(latestResult.raw, latestResult.summary)
                    }
                    className="w-full py-2 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Tạo lại mã QR đẹp hơn từ dữ liệu này →
                  </button>
                </div>
              ) : (
                <div className="py-10 text-center text-slate-400 space-y-1.5">
                  <p className="text-sm font-medium text-slate-500">
                    Chưa có dữ liệu quét
                  </p>
                  <p className="text-xs">
                    Kết quả phân tích chi tiết (URL, VietQR, Wi-Fi, Danh bạ...) sẽ hiển thị tại đây ngay khi quét được mã.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Session Scan Feed */}
          {sessionScans.length > 0 && scanMode !== 'attendance' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-700">
                  Vừa quét trong phiên ({sessionScans.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setSessionScans([])}
                  className="text-[11px] text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  Xóa danh sách phiên
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {sessionScans.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setLatestResult(sc.parsed)}
                    className="w-full py-2 px-2 hover:bg-slate-50 rounded-lg text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {sc.parsed.summary}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {sc.source} • {sc.time}
                      </p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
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
