import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  X,
  QrCode,
  Camera,
  Upload,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { verifyTable, VerifyTableResponse } from '../api/client';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTableVerified: (verification: VerifyTableResponse) => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  onTableVerified,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const verifyingRef = useRef(false);

  const [cameraStatus, setCameraStatus] = useState<'starting' | 'active' | 'denied' | 'unsupported'>('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const parseQrPayload = (rawText: string): { table: string; token?: string; session?: string } | null => {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return null;

    try {
      const normalizedUrl = trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? new URL(trimmed)
        : trimmed.startsWith('/') || trimmed.startsWith('?')
        ? new URL(trimmed.startsWith('?') ? `/${trimmed}` : trimmed, window.location.origin)
        : trimmed.includes('table=')
        ? new URL(`/?${trimmed.replace(/^\?/, '')}`, window.location.origin)
        : null;

      if (normalizedUrl) {
        const table = normalizedUrl.searchParams.get('table');
        const token = normalizedUrl.searchParams.get('token') || undefined;
        const session = normalizedUrl.searchParams.get('session') || undefined;
        if (table) {
          return { table, token, session };
        }
      }
    } catch {}

    return null;
  };

  const handleDecodedPayload = useCallback(
    async (rawText: string) => {
      if (verifyingRef.current) return;
      const parsed = parseQrPayload(rawText);
      if (!parsed || (!parsed.token && !parsed.session)) {
        setScanError('Not a valid FOODY table QR code. Please scan the QR code sticker on your dining table.');
        return;
      }

      verifyingRef.current = true;
      setVerifying(true);
      setScanError(null);

      try {
        const verification = await verifyTable(parsed.table, parsed.token, parsed.session);
        if (verification && verification.valid && verification.sessionToken) {
          stopCamera();
          setVerifiedSuccess(`Table ${verification.tableNumber} verified! Switching to Dine-In...`);
          setTimeout(() => {
            onTableVerified(verification);
          }, 350);
        } else {
          setScanError(
            verification?.message ||
              'This table QR code or link is invalid or already used. Please scan your table QR code again.'
          );
          verifyingRef.current = false;
        }
      } catch (err: any) {
        setScanError(err?.message || 'Unable to verify table QR code. Please try again.');
        verifyingRef.current = false;
      } finally {
        setVerifying(false);
      }
    },
    [onTableVerified, stopCamera]
  );

  const startCamera = useCallback(async () => {
    stopCamera();
    verifyingRef.current = false;
    setScanError(null);
    setCameraError(null);
    setVerifiedSuccess(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('unsupported');
      setCameraError('Live camera access is not supported in this browser. Upload a QR photo or paste the QR link below.');
      return;
    }

    setCameraStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraStatus('active');

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && video.videoHeight > 0 && !verifyingRef.current) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              handleDecodedPayload(code.data);
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err: any) {
      setCameraStatus('denied');
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or upload a photo of the table QR code.'
          : 'Camera unavailable on this device. You can upload a photo of the QR code or paste the link below.'
      );
    }
  }, [handleDecodedPayload, stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      verifyingRef.current = false;
      setScanError(null);
      setVerifiedSuccess(null);
      return;
    }
    startCamera();
    return () => {
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas');
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setScanError('Unable to read image. Please try again.');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          handleDecodedPayload(code.data);
        } else {
          setScanError('No QR code detected in that photo. Try getting a clearer view of the table QR sticker.');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setScanError('Failed to load the selected image.');
    };
    img.src = objectUrl;
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleDecodedPayload(manualInput.trim());
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-stone-950 text-white border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shadow-xs">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-black text-base leading-tight text-white">
                Scan Table QR Code
              </h3>
              <p className="text-[11px] text-stone-400">
                Point your camera at the dining table QR sticker
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR scanner"
            className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewfinder */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="relative aspect-square w-full max-w-[320px] mx-auto rounded-2xl overflow-hidden bg-stone-900 border-2 border-stone-800 shadow-inner flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Scanning Frame Overlay */}
            {cameraStatus === 'active' && !verifiedSuccess && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
                <div className="relative w-full h-full">
                  <span className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-amber-400 rounded-tl-xl" />
                  <span className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-amber-400 rounded-tr-xl" />
                  <span className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-amber-400 rounded-bl-xl" />
                  <span className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-amber-400 rounded-br-xl" />
                  <div className="absolute inset-x-2 top-1/2 h-0.5 bg-amber-400/80 shadow-[0_0_8px_#f59e0b] animate-pulse" />
                </div>
              </div>
            )}

            {/* Loading / Camera Fallback States */}
            {cameraStatus === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-stone-300 p-6 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
                <p className="text-xs font-semibold">Starting camera...</p>
              </div>
            )}

            {(cameraStatus === 'denied' || cameraStatus === 'unsupported') && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-stone-300 p-6 text-center bg-stone-900">
                <div className="w-12 h-12 rounded-2xl bg-stone-800 text-amber-400 flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
              </div>
            )}

            {verifying && (
              <div className="absolute inset-0 bg-stone-950/70 backdrop-blur-2xs flex flex-col items-center justify-center gap-2 text-white">
                <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
                <p className="text-xs font-bold">Verifying table QR...</p>
              </div>
            )}

            {verifiedSuccess && (
              <div className="absolute inset-0 bg-emerald-950/90 flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                <p className="text-sm font-black">{verifiedSuccess}</p>
              </div>
            )}
          </div>

          {scanError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
          )}

          {/* Photo Scan & Manual Fallback Controls */}
          <div className="grid grid-cols-2 gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-amber-700" />
              <span>Scan QR Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setShowManualEntry((v) => !v)}
              className="py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-stone-600" />
              <span>{showManualEntry ? 'Hide Link Box' : 'Paste QR Link'}</span>
            </button>
          </div>

          {showManualEntry && (
            <form onSubmit={handleManualSubmit} className="flex gap-2 pt-1">
              <input
                type="text"
                placeholder="Paste table QR URL (e.g. /?table=01&token=...)"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={verifying || !manualInput.trim()}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black cursor-pointer disabled:opacity-50"
              >
                Verify
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
