import React, { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import type { ScaleMode } from '../shared/types';
import { scaleModeToObjectFit } from '../shared/mapping';

interface WebcamFeedProps {
  deviceId?: string;
  scaleMode?: ScaleMode;
  mirrored?: boolean;
  pausedByLivePriority?: boolean;
  pausedLabel?: string;
  onStreamError?: (message: string) => void;
}

/**
 * Shared getUserMedia webcam viewer used across Preview, Program Output, Inspector, and Picker.
 */
export const WebcamFeed: React.FC<WebcamFeedProps> = ({
  deviceId,
  scaleMode = 'contain',
  mirrored = false,
  pausedByLivePriority = false,
  pausedLabel = 'Camera active on Live Display',
  onStreamError,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onErrorRef = useRef(onStreamError);
  onErrorRef.current = onStreamError;

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (pausedByLivePriority) {
      setErrorMsg(null);
      if (videoRef.current) videoRef.current.srcObject = null;
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;

    const attach = async () => {
      setErrorMsg(null);
      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: deviceId
            ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
            : { width: { ideal: 1920 }, height: { ideal: 1080 } },
        };

        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (err) {
          if (deviceId && err instanceof DOMException && err.name === 'OverconstrainedError') {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
            });
          } else {
            throw err;
          }
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to access camera device.';
        setErrorMsg(msg);
        onErrorRef.current?.(msg);
      }
    };

    void attach();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [deviceId, pausedByLivePriority]);

  if (pausedByLivePriority) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-black px-4 text-center">
        <Camera className="h-6 w-6 text-zinc-400" />
        <span className="text-xs font-medium text-zinc-300">{pausedLabel}</span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-black px-4 text-center">
        <Camera className="h-6 w-6 text-zinc-500" />
        <span className="text-xs font-medium text-zinc-300">Camera unavailable</span>
        <span className="max-w-full truncate text-[10px] text-zinc-500">{errorMsg}</span>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      muted
      autoPlay
      playsInline
      className="h-full w-full bg-black"
      style={{
        objectFit: scaleModeToObjectFit(scaleMode),
        transform: mirrored ? 'scaleX(-1)' : undefined,
      }}
    />
  );
};
