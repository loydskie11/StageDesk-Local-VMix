import React, { useEffect, useLayoutEffect, useRef } from 'react';
import type { EndAction, LayerContent, OutputTelemetry, WebNavCommand, WindowCropConfig } from '../shared/types';
import { buildMediaUrl, scaleModeToObjectFit } from '../shared/mapping';
import { applyLayerCrossfadeTransition, type CrossfadeAnimation } from '../shared/transition';
import { WebcamFeed } from './WebcamFeed';
import type { ElectronWebviewElement } from '../vite-env';

export interface LayerControlHandle {
  play: () => void;
  pause: () => void;
  restart: () => void;
  seek: (time: number) => void;
  webNav: (cmd: WebNavCommand) => void;
}

interface CompositorLayerProps {
  layerId: 'A' | 'B';
  content: LayerContent;
  isActive: boolean;
  transitionDurationMs: number;
  transitionToken: number;
  ftb: boolean;
  masterVolume: number;
  masterMuted: boolean;
  audioDeviceId: string;
  controlRef: React.MutableRefObject<LayerControlHandle | null>;
  onTelemetry: (telemetry: OutputTelemetry) => void;
  onVideoEnded: (payload: { mediaId?: string; cueId?: string; endAction?: EndAction }) => void;
}

export function computeCropBoxStyle(crop?: WindowCropConfig): React.CSSProperties {
  const t = Math.max(0, Math.min(40, crop?.topPercent ?? 0));
  const b = Math.max(0, Math.min(40, crop?.bottomPercent ?? 0));
  const l = Math.max(0, Math.min(40, crop?.leftPercent ?? 0));
  const r = Math.max(0, Math.min(40, crop?.rightPercent ?? 0));
  const visW = Math.max(20, 100 - l - r);
  const visH = Math.max(20, 100 - t - b);
  return {
    width: `${(100 / visW) * 100}%`,
    height: `${(100 / visH) * 100}%`,
    left: `${-(l / visW) * 100}%`,
    top: `${-(t / visH) * 100}%`,
  };
}

export const CompositorLayer: React.FC<CompositorLayerProps> = ({
  content,
  isActive,
  transitionDurationMs,
  transitionToken,
  ftb,
  masterVolume,
  masterMuted,
  audioDeviceId,
  controlRef,
  onTelemetry,
  onVideoEnded,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<CrossfadeAnimation | null>(null);
  const prevTokenRef = useRef<number>(transitionToken);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const webviewRef = useRef<ElectronWebviewElement | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const volumeRafRef = useRef<number | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const lastContentKeyRef = useRef<string>('');
  const lastAudioTakeRef = useRef<string>('');
  const pendingTrimSeekRef = useRef<boolean>(false);
  const trimEndFiredRef = useRef<boolean>(false);

  const trimStart =
    typeof content.trimStartSec === 'number' && Number.isFinite(content.trimStartSec)
      ? Math.max(0, content.trimStartSec)
      : 0;
  const trimEnd =
    typeof content.trimEndSec === 'number' &&
    Number.isFinite(content.trimEndSec) &&
    content.trimEndSec > trimStart + 0.1
      ? content.trimEndSec
      : undefined;

  const objectFit = scaleModeToObjectFit(content.scaleMode);
  const isCaptureKind = content.kind === 'ppt-live' || content.kind === 'window-capture';

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (prevTokenRef.current === transitionToken) {
      if (!animRef.current || animRef.current.playState !== 'running') {
        el.style.opacity = isActive ? '1' : '0';
      }
      return;
    }

    prevTokenRef.current = transitionToken;
    animRef.current = applyLayerCrossfadeTransition(el, isActive, transitionDurationMs, animRef.current);
  }, [transitionToken, isActive, transitionDurationMs]);

  useEffect(() => {
    return () => {
      animRef.current?.cancel();
      animRef.current = null;
    };
  }, []);

  // Expose imperative playback & web navigation controls to OutputStage
  useEffect(() => {
    controlRef.current = {
      play: () => {
        if (videoRef.current && trimEnd !== undefined && videoRef.current.currentTime >= trimEnd - 0.05) {
          trimEndFiredRef.current = false;
          videoRef.current.currentTime = trimStart;
        }
        void videoRef.current?.play().catch(() => {});
      },
      pause: () => {
        videoRef.current?.pause();
      },
      restart: () => {
        if (videoRef.current) {
          trimEndFiredRef.current = false;
          pendingTrimSeekRef.current = false;
          videoRef.current.currentTime = trimStart;
          void videoRef.current.play().catch(() => {});
        }
      },
      seek: (time: number) => {
        if (videoRef.current && Number.isFinite(time)) {
          const clamped =
            trimEnd !== undefined ? Math.min(trimEnd, Math.max(trimStart, time)) : Math.max(trimStart, time);
          if (trimEnd === undefined || clamped < trimEnd - 0.15) {
            trimEndFiredRef.current = false;
          }
          videoRef.current.currentTime = clamped;
        }
      },
      webNav: (cmd: WebNavCommand) => {
        const wv = webviewRef.current;
        if (!wv) return;
        try {
          if (cmd.action === 'back') wv.goBack();
          else if (cmd.action === 'forward') wv.goForward();
          else if (cmd.action === 'reload') wv.reload();
          else if (cmd.action === 'navigate') void wv.loadURL(cmd.url);
          else if (cmd.action === 'zoom') wv.setZoomFactor(cmd.zoomFactor);
        } catch {
          // Ignore navigation errors while webview is still mounting
        }
      },
    };
  }, [controlRef, trimStart, trimEnd]);

  // Apply zoom and mute on Electron <webview>
  useEffect(() => {
    const wv = webviewRef.current;
    if (!wv || content.kind !== 'web-url') return;

    const applySettings = () => {
      try {
        if (typeof content.webZoom === 'number') {
          wv.setZoomFactor(content.webZoom);
        }
        wv.setAudioMuted(!isActive || ftb || masterMuted);
      } catch {
        // Not ready yet
      }
    };

    applySettings();
    wv.addEventListener('dom-ready', applySettings);
    return () => wv.removeEventListener('dom-ready', applySettings);
  }, [content.kind, content.webUrl, content.webZoom, isActive, ftb, masterMuted]);

  // Apply selected audio output device via setSinkId
  useEffect(() => {
    const el = videoRef.current as (HTMLVideoElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (!el || typeof el.setSinkId !== 'function') return;
    const sinkId = audioDeviceId || 'default';
    void el.setSinkId(sinkId).catch(() => {});
  }, [audioDeviceId, content.filePath]);

  // Smooth volume ramp on transitions, FTB, mute, or slider moves
  useEffect(() => {
    const el = videoRef.current;
    if (!el || content.kind !== 'video') return;

    const cueVol = typeof content.cueVolume === 'number' ? content.cueVolume : 1;
    const targetVol = isActive && !ftb && !masterMuted ? Math.max(0, Math.min(1, masterVolume * cueVol)) : 0;

    if (volumeRafRef.current !== null) {
      cancelAnimationFrame(volumeRafRef.current);
      volumeRafRef.current = null;
    }

    const audioTakeKey = `${transitionToken}|${isActive}|${content.mediaId ?? ''}|${content.filePath ?? ''}`;
    const isNewFadeIn = isActive && lastAudioTakeRef.current !== audioTakeKey && transitionDurationMs > 16;
    lastAudioTakeRef.current = audioTakeKey;

    if (isNewFadeIn) {
      el.volume = 0;
    }

    const startVol = isNewFadeIn ? 0 : el.volume;
    const duration = Math.max(0, transitionDurationMs);

    if (duration <= 16 || Math.abs(targetVol - startVol) < 0.005) {
      el.volume = targetVol;
      return;
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      el.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * progress));
      if (progress < 1) {
        volumeRafRef.current = requestAnimationFrame(tick);
      } else {
        volumeRafRef.current = null;
      }
    };
    volumeRafRef.current = requestAnimationFrame(tick);

    return () => {
      if (volumeRafRef.current !== null) {
        cancelAnimationFrame(volumeRafRef.current);
        volumeRafRef.current = null;
      }
    };
  }, [isActive, ftb, masterVolume, masterMuted, content.kind, content.mediaId, content.filePath, content.cueVolume, transitionDurationMs, transitionToken]);

  // Handle video start when layer becomes active, and delayed pause when fading out
  useEffect(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }

    const el = videoRef.current;
    if (!el || content.kind !== 'video') return;

    const contentKey = `${content.mediaId ?? ''}|${content.filePath ?? ''}|${transitionToken}`;

    if (isActive) {
      if (lastContentKeyRef.current !== contentKey) {
        lastContentKeyRef.current = contentKey;
        trimEndFiredRef.current = false;
        if (el.readyState >= 1) {
          el.currentTime = trimStart;
          pendingTrimSeekRef.current = false;
        } else {
          pendingTrimSeekRef.current = trimStart > 0;
        }
        if (content.autoPlay !== false) {
          void el.play().catch(() => {});
        } else {
          el.pause();
        }
      }
    } else {
      pauseTimerRef.current = window.setTimeout(() => {
        el.pause();
      }, Math.max(50, transitionDurationMs + 60));
    }

    return () => {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
    };
  }, [isActive, content.kind, content.mediaId, content.filePath, content.autoPlay, transitionToken, transitionDurationMs, trimStart]);

  // Attach Electron desktopCapturer stream for Live PPT OR Chrome/Window Capture
  useEffect(() => {
    const cleanupStream = () => {
      if (liveStreamRef.current) {
        liveStreamRef.current.getTracks().forEach((t) => t.stop());
        liveStreamRef.current = null;
      }
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = null;
      }
    };

    if (!isCaptureKind || !content.liveSourceId) {
      cleanupStream();
      return;
    }

    let cancelled = false;
    const attach = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: content.liveSourceId,
              minFrameRate: 30,
              maxFrameRate: 60,
            },
          } as unknown as MediaTrackConstraints,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        cleanupStream();
        liveStreamRef.current = stream;
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          void liveVideoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (isActive) {
          onTelemetry({
            currentTime: 0,
            duration: 0,
            paused: false,
            ended: false,
            mediaId: content.mediaId,
            activeKind: content.kind,
            error: err instanceof Error ? err.message : 'Failed to capture live window stream.',
          });
        }
      }
    };

    void attach();
    return () => {
      cancelled = true;
      cleanupStream();
    };
  }, [isCaptureKind, content.kind, content.liveSourceId, content.mediaId, isActive, onTelemetry]);

  // Report live playback telemetry when this layer is active (~10Hz)
  useEffect(() => {
    if (!isActive) return;

    const enforceTrimBounds = (v: HTMLVideoElement) => {
      if (trimEnd === undefined || v.currentTime < trimEnd - 0.04) return;
      if (content.loop) {
        v.currentTime = trimStart;
        return;
      }
      if (!trimEndFiredRef.current && !v.paused) {
        trimEndFiredRef.current = true;
        v.pause();
        v.currentTime = trimEnd;
        onVideoEnded({
          mediaId: content.mediaId,
          cueId: content.cueId,
          endAction: content.endAction,
        });
      }
    };

    const emit = () => {
      if (content.kind === 'video' && videoRef.current) {
        const v = videoRef.current;
        enforceTrimBounds(v);
        onTelemetry({
          currentTime: Number.isFinite(v.currentTime) ? v.currentTime : 0,
          duration: Number.isFinite(v.duration) ? v.duration : 0,
          paused: v.paused,
          ended: v.ended,
          mediaId: content.mediaId,
          activeKind: 'video',
        });
      } else {
        onTelemetry({
          currentTime: 0,
          duration: 0,
          paused: false,
          ended: false,
          mediaId: content.mediaId,
          activeKind: content.kind,
        });
      }
    };

    emit();
    const timer = window.setInterval(emit, 120);
    return () => window.clearInterval(timer);
  }, [isActive, content.kind, content.mediaId, content.cueId, content.loop, content.endAction, trimStart, trimEnd, onTelemetry, onVideoEnded]);

  const videoSrc = content.kind === 'video' && content.filePath ? buildMediaUrl(content.filePath) : undefined;
  const imageSrc = content.kind === 'image' && content.filePath ? buildMediaUrl(content.filePath) : undefined;
  const slideSrc =
    content.kind === 'ppt-slide' && content.slideImagePath ? buildMediaUrl(content.slideImagePath) : undefined;

  const captureCropStyle: React.CSSProperties =
    content.kind === 'ppt-live'
      ? { top: '-5.2%', height: '109.5%', left: '0%', width: '100%' }
      : computeCropBoxStyle(content.windowCrop);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 bg-black"
      style={{
        zIndex: isActive ? 20 : 10,
        pointerEvents: 'none',
      }}
    >
      {content.kind === 'video' && videoSrc && (
        <video
          ref={videoRef}
          src={videoSrc}
          loop={Boolean(content.loop) && trimEnd === undefined}
          playsInline
          preload="auto"
          className="h-full w-full"
          style={{ objectFit }}
          onLoadedMetadata={(e) => {
            if (isActive && pendingTrimSeekRef.current) {
              pendingTrimSeekRef.current = false;
              e.currentTarget.currentTime = trimStart;
            }
          }}
          onTimeUpdate={(e) => {
            if (!isActive || trimEnd === undefined) return;
            const v = e.currentTarget;
            if (v.currentTime >= trimEnd - 0.04) {
              if (content.loop) {
                v.currentTime = trimStart;
              } else if (!trimEndFiredRef.current && !v.paused) {
                trimEndFiredRef.current = true;
                v.pause();
                v.currentTime = trimEnd;
                onVideoEnded({
                  mediaId: content.mediaId,
                  cueId: content.cueId,
                  endAction: content.endAction,
                });
              }
            }
          }}
          onEnded={() => {
            if (isActive && !content.loop) {
              onVideoEnded({
                mediaId: content.mediaId,
                cueId: content.cueId,
                endAction: content.endAction,
              });
            }
          }}
          onError={() => {
            if (isActive) {
              onTelemetry({
                currentTime: 0,
                duration: 0,
                paused: true,
                ended: false,
                mediaId: content.mediaId,
                activeKind: 'video',
                error: 'Video playback failed (unsupported codec or missing file).',
              });
            }
          }}
        />
      )}

      {content.kind === 'image' && imageSrc && (
        <img
          src={imageSrc}
          alt={content.title ?? 'Graphic'}
          draggable={false}
          className="h-full w-full select-none"
          style={{ objectFit }}
        />
      )}

      {content.kind === 'ppt-slide' && slideSrc && (
        <>
          <img
            src={slideSrc}
            alt={content.title ?? 'Slide'}
            draggable={false}
            className="h-full w-full select-none"
            style={{ objectFit }}
          />
          {content.preloadImagePaths?.map((p) => (
            <img key={p} src={buildMediaUrl(p)} alt="" className="hidden" aria-hidden="true" />
          ))}
        </>
      )}

      {isCaptureKind && (
        <div className="relative h-full w-full overflow-hidden bg-black">
          <video
            ref={liveVideoRef}
            muted
            autoPlay
            playsInline
            className="absolute"
            style={{
              ...captureCropStyle,
              objectFit,
            }}
          />
        </div>
      )}

      {content.kind === 'web-url' && content.webUrl && (
        <div className="relative h-full w-full overflow-hidden bg-black">
          <webview
            ref={webviewRef}
            key={content.mediaId ?? content.webUrl}
            src={content.webUrl}
            partition="persist:stagedesk-browser"
            className="h-full w-full"
          />
        </div>
      )}

      {content.kind === 'webcam' && (
        <WebcamFeed
          deviceId={content.webcamDeviceId}
          scaleMode={content.scaleMode}
          mirrored={Boolean(content.webcamMirrored)}
          onStreamError={(msg) => {
            if (isActive) {
              onTelemetry({
                currentTime: 0,
                duration: 0,
                paused: false,
                ended: false,
                mediaId: content.mediaId,
                activeKind: 'webcam',
                error: msg,
              });
            }
          }}
        />
      )}
    </div>
  );
};
