import { Camera, FileText, Trash2, Upload } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

interface LicenseCaptureProps {
  file: File | null;
  previewUrl: string | null;
  error?: string;
  onFileChange: (file: File | null, nextPreviewUrl: string | null) => void;
  onError: (message: string) => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function LicenseCapture({
  file,
  previewUrl,
  error,
  onFileChange,
  onError,
}: LicenseCaptureProps) {
  const [captureMode, setCaptureMode] = useState<'upload' | 'camera'>('upload');
  const [isDragOver, setIsDragOver] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<string>(
    'Hold your original license flat inside the frame with clear lighting.'
  );
  const [cameraReady, setCameraReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleIncomingFile = (candidate: File) => {
    if (!ALLOWED_TYPES.includes(candidate.type)) {
      onError('Please upload a JPG, PNG, or PDF copy of your original license.');
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      onError('File exceeds the 10 MB limit. Please upload a smaller scan or photo.');
      return;
    }

    onError('');
    const nextUrl = candidate.type.startsWith('image/')
      ? URL.createObjectURL(candidate)
      : null;
    stopCamera();
    setCaptureMode('upload');
    onFileChange(candidate, nextUrl);
  };

  const openCamera = async () => {
    setCaptureMode('camera');
    onError('');
    setCameraReady(false);
    setCameraStatus('Requesting camera permission...');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus(
        'Camera capture is not supported in this browser. Switch to Upload File instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraReady(true);
      setCameraStatus('Hold your original license flat inside the frame and capture.');
    } catch {
      setCameraReady(false);
      setCameraStatus(
        'Camera access was blocked or unavailable. Please upload a clear photo or PDF.'
      );
    }
  };

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) {
      setCameraStatus('Camera feed is still starting. Please wait a moment.');
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) return;

    context.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], 'original-license-capture.jpg', {
          type: 'image/jpeg',
        });
        handleIncomingFile(capturedFile);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleSwitchToUpload = () => {
    stopCamera();
    setCaptureMode('upload');
  };

  const handleRemoveFile = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onFileChange(null, null);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="license-file-input" className="text-[13px] font-semibold text-[#0f172a]">
          Original License Verification
        </label>
        <span className="text-xs text-[#64748b]">JPG, PNG, or PDF · Max 10 MB</span>
      </div>

      {/* Mode tabs */}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="License capture method">
        <button
          type="button"
          onClick={handleSwitchToUpload}
          className={`flex min-h-[40px] items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
            captureMode === 'upload'
              ? 'border-[#0f766e] bg-[#f0fdfa] text-[#115e59]'
              : 'border-[#e2e8f0] bg-[#f1f5f9] text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]'
          }`}
        >
          <Upload className="h-3.5 w-3.5 shrink-0" />
          Upload File
        </button>
        <button
          type="button"
          onClick={openCamera}
          className={`flex min-h-[40px] items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
            captureMode === 'camera'
              ? 'border-[#0f766e] bg-[#f0fdfa] text-[#115e59]'
              : 'border-[#e2e8f0] bg-[#f1f5f9] text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]'
          }`}
        >
          <Camera className="h-3.5 w-3.5 shrink-0" />
          Use Camera
        </button>
      </div>

      {/* Hidden native input */}
      <input
        ref={fileInputRef}
        id="license-file-input"
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) handleIncomingFile(picked);
        }}
      />

      {/* Upload Dropzone */}
      {captureMode === 'upload' && !file && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) handleIncomingFile(dropped);
          }}
          className={`cursor-pointer rounded-lg border-[1.5px] border-dashed px-4 py-5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] ${
            isDragOver
              ? 'border-[#0f766e] bg-[#f0fdfa]'
              : error
              ? 'border-[#b91c1c] bg-[#fef2f2]'
              : 'border-[#cbd5e1] bg-[#f8fafc] hover:border-[#0f766e] hover:bg-[#f0fdfa]/50'
          }`}
        >
          <Upload className="mx-auto mb-2 h-5 w-5 text-[#475569]" />
          <p className="text-sm font-semibold text-[#0f172a]">
            Drag and drop your original license here
          </p>
          <p className="mt-0.5 text-xs text-[#64748b]">
            or <span className="font-semibold text-[#0f766e] underline">browse files</span> from your device
          </p>
        </div>
      )}

      {/* Live Camera Capture Frame */}
      {captureMode === 'camera' && (
        <div className="rounded-lg border border-[#e2e8f0] bg-[#0f172a] p-3 text-[#f8fafc]">
          <div className="relative overflow-hidden rounded-md bg-[#020617]">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="aspect-[16/10] w-full object-cover"
            />
            {cameraReady && (
              <div className="pointer-events-none absolute inset-4 rounded border border-dashed border-white/60" />
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />
          <p className="mt-2.5 text-center text-xs text-[#cbd5e1]">{cameraStatus}</p>
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              disabled={!cameraReady}
              onClick={handleCaptureSnapshot}
              className="min-h-[40px] rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Capture License Photo
            </button>
            <button
              type="button"
              onClick={handleSwitchToUpload}
              className="min-h-[40px] rounded-md border border-[#475569] bg-transparent px-4 py-2 text-xs font-semibold text-[#f8fafc] transition-colors hover:bg-white/10"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Selected File / Snapshot Preview */}
      {file && captureMode === 'upload' && (
        <div className="flex items-center gap-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Preview of submitted original license"
              referrerPolicy="no-referrer"
              className="h-11 w-14 shrink-0 rounded border border-[#e2e8f0] object-cover"
            />
          ) : (
            <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded border border-[#e2e8f0] bg-[#f1f5f9] text-[#0f172a]">
              <FileText className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#0f172a]">{file.name}</p>
            <p className="text-xs text-[#64748b] tabular-nums">{formatFileSize(file.size)}</p>
          </div>
          <button
            type="button"
            onClick={handleRemoveFile}
            className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-[#b91c1c] transition-colors hover:bg-[#fef2f2]"
            aria-label="Remove attached license file"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[#b91c1c]">
          {error}
        </p>
      )}
    </div>
  );
}
