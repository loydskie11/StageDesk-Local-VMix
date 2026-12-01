import React, { useEffect, useRef } from 'react';
import type { EndAction, LayerContent, OutputTelemetry } from '../shared/types';
import { buildMediaUrl, scaleModeToObjectFit } from '../shared/mapping';

export interface LayerControlHandle {
  play: () => void;
  pause: () => void;
  restart: () => void;
  seek: (time: number) => void;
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const volumeRafRef = useRef<number | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const lastContentKeyRef = useRef<string>('');

  const objectFit = scaleModeToObjectFit(content.scaleMode);

  // Expose imperative playback controls to OutputStage when this layer is active
  useEffect(() => {
    controlRef.current = {
      play: () => {
        void videoRef.current?.play().catch(() => {});
      },
      pause: () => {
        videoRef.current?.pause();
      },
      restart: () => {
        if (videoRef.current) {
          videoRef.current.currentTime = 0;
          void videoRef.current.play().catch(() => {});
        }
      },
      seek: (time: number) => {
        if (videoRef.current && Number.isFinite(time)) {
          videoRef.current.currentTime = Math.max(0, time);
        }
      },
    };
  }, [controlRef]);

  // Apply selected audio output device via setSinkId
  useEffect(() => {
    const el = videoRef.current as (HTMLVideoElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (!el || typeof el.setSinkId !== 'function') return;
    const sinkId = audioDeviceId || 'default';
    void el.setSinkId(sinkId).catch(() => {
      // Fallback gracefully if device was unplugged
    });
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

    const startVol = el.volume;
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
  }, [isActive, ftb, masterVolume, masterMuted, content.kind, content.cueVolume, transitionDurationMs]);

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
        if (content.autoPlay !== false) {
          el.currentTime = 0;
          void el.play().catch(() => {});
        } else {
          el.currentTime = 0;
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
  }, [isActive, content.kind, content.mediaId, content.filePath, content.autoPlay, transitionToken, transitionDurationMs]);

  // Attach Electron desktopCapturer stream when rendering Live Animated PPT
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

    if (content.kind !== 'ppt-live' || !content.liveSourceId) {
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
            activeKind: 'ppt-live',
            error: err instanceof Error ? err.message : 'Failed to capture Live PowerPoint window.',
          });
        }
      }
    };

    void attach();
    return () => {
      cancelled = true;
      cleanupStream();
    };
  }, [content.kind, content.liveSourceId, content.mediaId, isActive, onTelemetry]);

  // Report live playback telemetry when this layer is active (~10Hz)
  useEffect(() => {
    if (!isActive) return;

    const emit = () => {
      if (content.kind === 'video' && videoRef.current) {
        const v = videoRef.current;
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
  }, [isActive, content.kind, content.mediaId, onTelemetry]);

  const videoSrc = content.kind === 'video' && content.filePath ? buildMediaUrl(content.filePath) : undefined;
  const imageSrc = content.kind === 'image' && content.filePath ? buildMediaUrl(content.filePath) : undefined;
  const slideSrc =
    content.kind === 'ppt-slide' && content.slideImagePath ? buildMediaUrl(content.slideImagePath) : undefined;

  return (
    <div
      className="absolute inset-0 bg-black"
      style={{
        opacity: isActive ? 1 : 0,
        zIndex: isActive ? 20 : 10,
        transition: `opacity ${Math.max(0, transitionDurationMs)}ms ease`,
        pointerEvents: 'none',
      }}
    >
      {content.kind === 'video' && videoSrc && (
        <video
          ref={videoRef}
          src={videoSrc}
          loop={Boolean(content.loop)}
          playsInline
          preload="auto"
          className="h-full w-full"
          style={{ objectFit }}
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
          {/* Hidden preloaders for adjacent slides so Next/Prev flips in 0ms */}
          {content.preloadImagePaths?.map((p) => (
            <img key={p} src={buildMediaUrl(p)} alt="" className="hidden" aria-hidden="true" />
          ))}
        </>
      )}

      {content.kind === 'ppt-live' && (
        <div className="relative h-full w-full overflow-hidden bg-black">
          {/* Subtle vertical crop hides PowerPoint's thin windowed titlebar & bottom status strip */}
          <video
            ref={liveVideoRef}
            muted
            autoPlay
            playsInline
            className="absolute left-0 w-full"
            style={{
              top: '-5.2%',
              height: '109.5%',
              objectFit,
            }}
          />
        </div>
      )}
    </div>
  );
};
