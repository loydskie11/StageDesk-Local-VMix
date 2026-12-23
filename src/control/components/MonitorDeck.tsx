import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AppWindow,
  FastForward,
  FileText,
  Film,
  Globe,
  Pause,
  Play,
  Presentation,
  RotateCcw,
  Scissors,
  Sparkles,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isSlideDeckType, useSwitcherStore } from '../store/useSwitcherStore';
import { buildMediaUrl, formatTimecode, normalizeTrimRange, scaleModeToObjectFit } from '../../shared/mapping';
import { applyLayerCrossfadeTransition, type CrossfadeAnimation } from '../../shared/transition';
import { OverlayLayer } from '../../output/OverlayLayer';
import { computeCropBoxStyle } from '../../output/CompositorLayer';
import { WebcamFeed } from '../../output/WebcamFeed';
import type { LayerContent, ScaleMode, WindowCropConfig } from '../../shared/types';

interface MonitorDeckProps {
  onCut: () => void;
  onFade: () => void;
  onToggleFtb: () => void;
  onToggleStandby: () => void;
  onClearBlack: () => void;
  onVideoPlay: () => void;
  onVideoPause: () => void;
  onVideoRestart: () => void;
  onVideoSeek: (time: number) => void;
  onSyncOutput: () => void;
}

const LiveStreamPreview: React.FC<{
  sourceId: string;
  scaleMode: ScaleMode;
  isPptLive?: boolean;
  windowCrop?: WindowCropConfig;
}> = ({ sourceId, scaleMode, isPptLive = false, windowCrop }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    const attach = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: sourceId,
              minFrameRate: 15,
              maxFrameRate: 30,
            },
          } as unknown as MediaTrackConstraints,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      } catch {
        // Ignore preview attach failure
      }
    };
    void attach();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [sourceId]);

  const cropStyle: React.CSSProperties = isPptLive
    ? { top: '-5.2%', height: '109.5%', left: '0%', width: '100%' }
    : computeCropBoxStyle(windowCrop);

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <video
        ref={videoRef}
        muted
        autoPlay
        playsInline
        className="absolute"
        style={{
          ...cropStyle,
          objectFit: scaleModeToObjectFit(scaleMode),
        }}
      />
    </div>
  );
};

const ProgramMonitorLayer: React.FC<{
  content: LayerContent;
  isActive: boolean;
  transitionDurationMs: number;
  transitionToken: number;
  activeVideoRef: React.MutableRefObject<HTMLVideoElement | null>;
}> = ({ content, isActive, transitionDurationMs, transitionToken, activeVideoRef }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const animRef = useRef<CrossfadeAnimation | null>(null);
  const prevTokenRef = useRef<number>(transitionToken);
  const pauseTimerRef = useRef<number | null>(null);
  const pendingTrimSeekRef = useRef<boolean>(false);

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

  useEffect(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    const v = localVideoRef.current;
    if (!v || content.kind !== 'video') return;

    if (isActive) {
      activeVideoRef.current = v;
      if (v.readyState >= 1) {
        v.currentTime = trimStart;
        pendingTrimSeekRef.current = false;
      } else {
        pendingTrimSeekRef.current = trimStart > 0;
      }
      if (content.autoPlay !== false) {
        void v.play().catch(() => {});
      } else {
        v.pause();
      }
    } else {
      pauseTimerRef.current = window.setTimeout(() => {
        v.pause();
      }, Math.max(50, transitionDurationMs + 60));
    }

    return () => {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
    };
  }, [isActive, content.kind, content.filePath, content.autoPlay, transitionToken, transitionDurationMs, activeVideoRef, trimStart]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 flex items-center justify-center bg-black"
      style={{ zIndex: isActive ? 20 : 10, pointerEvents: 'none' }}
    >
      {content.kind === 'black' && (
        <span className="font-mono text-[11px] tracking-[0.2em] text-zinc-700 uppercase">Standby / Black</span>
      )}

      {content.kind === 'video' && content.filePath && (
        <video
          ref={(el) => {
            localVideoRef.current = el;
            if (isActive) activeVideoRef.current = el;
          }}
          key={content.filePath}
          src={buildMediaUrl(content.filePath)}
          muted
          loop={Boolean(content.loop) && trimEnd === undefined}
          playsInline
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
              } else if (!v.paused) {
                v.pause();
                v.currentTime = trimEnd;
              }
            }
          }}
          className="h-full w-full"
          style={{ objectFit: scaleModeToObjectFit(content.scaleMode) }}
        />
      )}

      {content.kind === 'image' && content.filePath && (
        <img
          src={buildMediaUrl(content.filePath)}
          alt={content.title ?? 'Program Image'}
          draggable={false}
          className="h-full w-full select-none"
          style={{ objectFit: scaleModeToObjectFit(content.scaleMode) }}
        />
      )}

      {content.kind === 'ppt-slide' && content.slideImagePath && (
        <img
          src={buildMediaUrl(content.slideImagePath)}
          alt={content.title ?? 'Program Slide'}
          draggable={false}
          className="h-full w-full select-none"
          style={{ objectFit: scaleModeToObjectFit(content.scaleMode) }}
        />
      )}

      {isActive && content.kind === 'ppt-live' && content.liveSourceId && (
        <LiveStreamPreview
          sourceId={content.liveSourceId}
          scaleMode={content.scaleMode}
          isPptLive
        />
      )}

      {isActive && content.kind === 'window-capture' && content.liveSourceId && (
        <LiveStreamPreview
          sourceId={content.liveSourceId}
          scaleMode={content.scaleMode}
          windowCrop={content.windowCrop}
        />
      )}

      {isActive && content.kind === 'webcam' && (
        <WebcamFeed
          deviceId={content.webcamDeviceId}
          scaleMode={content.scaleMode}
          mirrored={Boolean(content.webcamMirrored)}
          pausedLabel="Webcam LIVE on Display 2"
        />
      )}

      {content.kind === 'web-url' && (
        <div className="flex flex-col items-center justify-center gap-1.5 px-6 text-center">
          <Globe className="h-7 w-7 text-zinc-300" />
          <div className="text-xs font-semibold text-zinc-200">Live Web Output</div>
          <div className="max-w-full truncate rounded border border-white/[0.07] bg-[#111317] px-2.5 py-0.5 font-mono text-[10px] text-zinc-400">
            {content.webUrl}
          </div>
        </div>
      )}
    </div>
  );
};

export const MonitorDeck: React.FC<MonitorDeckProps> = ({
  onCut,
  onFade,
  onToggleFtb,
  onToggleStandby,
  onClearBlack,
  onVideoPlay,
  onVideoPause,
  onVideoRestart,
  onVideoSeek,
  onSyncOutput,
}) => {
  const mediaBin = useSwitcherStore((s) => s.mediaBin);
  const rundown = useSwitcherStore((s) => s.rundown);
  const preview = useSwitcherStore((s) => s.preview);
  const program = useSwitcherStore((s) => s.program);
  const overlays = useSwitcherStore((s) => s.overlays);
  const telemetry = useSwitcherStore((s) => s.telemetry);
  const outputConfig = useSwitcherStore((s) => s.outputConfig);
  const livePpt = useSwitcherStore((s) => s.livePpt);
  const autoPlayOnTake = useSwitcherStore((s) => s.autoPlayOnTake);
  const autoAdvancePreview = useSwitcherStore((s) => s.autoAdvancePreview);
  const directLiveSlideNav = useSwitcherStore((s) => s.directLiveSlideNav);

  const setTransitionDurationMs = useSwitcherStore((s) => s.setTransitionDurationMs);
  const previewSeekRequest = useSwitcherStore((s) => s.previewSeekRequest);
  const setPreviewTimeSec = useSwitcherStore((s) => s.setPreviewTimeSec);
  const setAutoPlayOnTake = useSwitcherStore((s) => s.setAutoPlayOnTake);
  const setAutoAdvancePreview = useSwitcherStore((s) => s.setAutoAdvancePreview);
  const setDirectLiveSlideNav = useSwitcherStore((s) => s.setDirectLiveSlideNav);
  const setOutputConfig = useSwitcherStore((s) => s.setOutputConfig);
  const setInspectorTarget = useSwitcherStore((s) => s.setInspectorTarget);
  const toggleLogoOverlay = useSwitcherStore((s) => s.toggleLogoOverlay);
  const toggleLowerThird = useSwitcherStore((s) => s.toggleLowerThird);
  const toggleTimerVisible = useSwitcherStore((s) => s.toggleTimerVisible);

  const programMirrorVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const prevPreviewPlayheadRef = useRef<number>(0);
  const pendingPreviewTrimSeekRef = useRef<boolean>(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);
  const [previewDuration, setPreviewDuration] = useState(0);
  const [previewMuted, setPreviewMuted] = useState(true);

  const previewMedia = mediaBin.find((m) => m.id === preview.mediaId);
  const previewCue = rundown.find((c) => c.id === preview.cueId);
  const previewScale: ScaleMode = previewCue?.scaleMode ?? previewMedia?.scaleMode ?? outputConfig.scaleMode;
  const previewTotalDur = previewDuration || previewMedia?.duration || 0;
  const previewTrim =
    previewMedia?.type === 'video'
      ? normalizeTrimRange(previewCue?.trimStartSec, previewCue?.trimEndSec, previewTotalDur)
      : null;
  const previewTrimStart = previewTrim?.startSec ?? 0;
  const previewTrimEnd = previewTrim?.endSec;

  const activeLayerContent: LayerContent = program.activeLayer === 'A' ? program.layerA : program.layerB;
  const programMedia = mediaBin.find((m) => m.id === program.mediaId);

  // Safety reset: pause, re-mute, and jump Preview AVP to cue In point when cue/media changes
  useEffect(() => {
    const pv = previewVideoRef.current;
    const initialStart = previewCue?.trimStartSec ?? 0;
    if (pv) {
      pv.pause();
      pv.muted = true;
      if (pv.readyState >= 1) {
        pv.currentTime = initialStart;
        pendingPreviewTrimSeekRef.current = false;
      } else {
        pendingPreviewTrimSeekRef.current = initialStart > 0;
      }
    }
    prevPreviewPlayheadRef.current = initialStart;
    setPreviewPlaying(false);
    setPreviewMuted(true);
    setPreviewTime(initialStart);
    setPreviewTimeSec(initialStart);
    setPreviewDuration(previewMedia?.duration ?? 0);
  }, [previewMedia?.filePath, previewMedia?.duration, previewCue?.id, previewCue?.trimStartSec, program.transitionToken, setPreviewTimeSec]);

  // Live scrub Preview frame when trim handles are dragged in the inspector
  useEffect(() => {
    if (!previewSeekRequest) return;
    const pv = previewVideoRef.current;
    const target = Math.max(0, previewSeekRequest.time);
    if (pv) {
      if (!pv.paused) pv.pause();
      if (pv.readyState >= 1) {
        pv.currentTime = target;
      }
    }
    prevPreviewPlayheadRef.current = target;
    setPreviewTime(target);
  }, [previewSeekRequest]);

  const togglePreviewPlay = () => {
    const pv = previewVideoRef.current;
    if (!pv) return;
    if (pv.paused) {
      if (previewTrimEnd !== undefined && pv.currentTime >= previewTrimEnd - 0.05) {
        pv.currentTime = previewTrimStart;
        prevPreviewPlayheadRef.current = previewTrimStart;
        setPreviewTime(previewTrimStart);
        setPreviewTimeSec(previewTrimStart);
      }
      void pv.play().catch(() => {});
    } else {
      pv.pause();
    }
  };

  const restartPreviewVideo = () => {
    const pv = previewVideoRef.current;
    if (!pv) return;
    pv.currentTime = previewTrimStart;
    prevPreviewPlayheadRef.current = previewTrimStart;
    setPreviewTime(previewTrimStart);
    setPreviewTimeSec(previewTrimStart);
    void pv.play().catch(() => {});
  };

  const seekPreviewVideo = (time: number) => {
    const pv = previewVideoRef.current;
    if (!pv || !Number.isFinite(time)) return;
    const clamped = Math.max(0, time);
    pv.currentTime = clamped;
    prevPreviewPlayheadRef.current = clamped;
    setPreviewTime(pv.currentTime);
    setPreviewTimeSec(pv.currentTime);
  };

  const togglePreviewMute = () => {
    const nextMuted = !previewMuted;
    setPreviewMuted(nextMuted);
    if (previewVideoRef.current) {
      previewVideoRef.current.muted = nextMuted;
    }
  };

  useEffect(() => {
    const v = programMirrorVideoRef.current;
    if (!v || activeLayerContent.kind !== 'video') return;
    if (telemetry.mediaId !== activeLayerContent.mediaId) return;

    if (telemetry.paused && !v.paused) {
      v.pause();
    } else if (!telemetry.paused && v.paused) {
      void v.play().catch(() => {});
    }

    if (Number.isFinite(telemetry.currentTime) && Math.abs(v.currentTime - telemetry.currentTime) > 0.6) {
      v.currentTime = telemetry.currentTime;
    }
  }, [telemetry, activeLayerContent.kind, activeLayerContent.mediaId]);

  const previewSlide =
    previewMedia && isSlideDeckType(previewMedia.type)
      ? previewMedia.slides?.find((s) => s.index === preview.slideIndex) ?? previewMedia.slides?.[0]
      : undefined;

  const previewIsLivePpt =
    previewMedia?.type === 'ppt' &&
    previewMedia.pptMode === 'live' &&
    livePpt.running &&
    livePpt.mediaId === previewMedia.id &&
    Boolean(livePpt.sourceId);

  const activeTrimStart = activeLayerContent.trimStartSec ?? 0;
  const activeTrimEnd =
    activeLayerContent.trimEndSec && activeLayerContent.trimEndSec > activeTrimStart
      ? activeLayerContent.trimEndSec
      : telemetry.duration || 0;
  const remaining = Math.max(0, activeTrimEnd - (telemetry.currentTime || activeTrimStart));
  const countdownColor =
    activeLayerContent.kind !== 'video' || !telemetry.duration
      ? 'text-zinc-500'
      : remaining <= 5
        ? 'text-red-400'
        : remaining <= 15
          ? 'text-amber-400'
          : 'text-zinc-300';

  const durationPresets = [250, 500, 1000, 1500];

  return (
    <section className="grid shrink-0 grid-cols-[1fr_208px_1fr] gap-2.5 border-b border-white/[0.07] bg-[#0a0b0d] p-2.5">
      {/* LEFT: PREVIEW MONITOR (Subtle Green Tally Only) */}
      <div
        onClick={() => setInspectorTarget('preview')}
        className="flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#111317] cursor-pointer transition hover:border-white/[0.15]"
      >
        <div className="h-[2px] w-full bg-emerald-500/75" />
        <div className="flex h-8 items-center justify-between border-b border-white/[0.06] bg-[#13161b] px-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="shrink-0 text-[10px] font-bold tracking-[0.14em] text-zinc-400 uppercase">
              Preview
            </span>
            <span className="truncate text-xs font-medium text-zinc-200">
              {previewCue?.label ?? previewMedia?.name ?? 'No source cued'}
            </span>
          </div>
          {previewMedia && isSlideDeckType(previewMedia.type) && (
            <span className="shrink-0 font-mono text-[11px] text-zinc-400 tabular-nums">
              {previewIsLivePpt
                ? `LIVE ${livePpt.currentSlide}/${livePpt.totalSlides || previewMedia.slideCount || '?'}`
                : `${preview.slideIndex} / ${previewMedia.slideCount || previewMedia.slides?.length || 0}`}
            </span>
          )}
          {previewMedia?.type === 'video' && (previewTrim?.isTrimmed || previewMedia.duration) && (
            <span className="shrink-0 font-mono text-[11px] text-zinc-400 tabular-nums">
              {previewTrim?.isTrimmed
                ? `${formatTimecode(previewTrim.durationSec)} · Slice`
                : formatTimecode(previewMedia.duration ?? 0)}
            </span>
          )}
        </div>

        <div className="relative aspect-video w-full max-h-[242px] bg-black flex items-center justify-center overflow-hidden">
          {!previewMedia && (
            <div className="flex flex-col items-center gap-1.5 text-zinc-600">
              <Film className="h-6 w-6 opacity-35" />
              <span className="text-[11px]">Select a cue or media item to preview</span>
            </div>
          )}

          {previewMedia?.type === 'video' && (
            <>
              <video
                ref={previewVideoRef}
                key={previewMedia.filePath}
                src={buildMediaUrl(previewMedia.filePath)}
                muted={previewMuted}
                playsInline
                preload="metadata"
                onPlay={() => setPreviewPlaying(true)}
                onPause={() => setPreviewPlaying(false)}
                onEnded={() => setPreviewPlaying(false)}
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d)) setPreviewDuration(d);
                  if (pendingPreviewTrimSeekRef.current) {
                    pendingPreviewTrimSeekRef.current = false;
                    e.currentTarget.currentTime = previewTrimStart;
                  }
                }}
                onTimeUpdate={(e) => {
                  const pv = e.currentTarget;
                  const t = pv.currentTime;
                  if (
                    !pv.paused &&
                    previewTrimEnd !== undefined &&
                    prevPreviewPlayheadRef.current < previewTrimEnd - 0.04 &&
                    t >= previewTrimEnd - 0.04
                  ) {
                    pv.pause();
                    pv.currentTime = previewTrimEnd;
                    prevPreviewPlayheadRef.current = previewTrimEnd;
                    setPreviewTime(previewTrimEnd);
                    setPreviewTimeSec(previewTrimEnd);
                    return;
                  }
                  prevPreviewPlayheadRef.current = t;
                  setPreviewTime(t);
                  setPreviewTimeSec(t);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setInspectorTarget('preview');
                  togglePreviewPlay();
                }}
                className="h-full w-full cursor-pointer"
                style={{ objectFit: scaleModeToObjectFit(previewScale) }}
                title="Click video to Play / Pause Preview"
              />
              {!previewMuted && (
                <div className="pointer-events-none absolute right-2 top-2 rounded border border-amber-500/40 bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                  AUDIO ON
                </div>
              )}
            </>
          )}

          {previewMedia?.type === 'image' && (
            <img
              src={buildMediaUrl(previewMedia.filePath)}
              alt={previewMedia.name}
              draggable={false}
              className="h-full w-full select-none"
              style={{ objectFit: scaleModeToObjectFit(previewScale) }}
            />
          )}

          {previewIsLivePpt && livePpt.sourceId && (
            <LiveStreamPreview sourceId={livePpt.sourceId} scaleMode={previewScale} isPptLive />
          )}

          {previewMedia?.type === 'window-capture' && previewMedia.windowSourceId && (
            <LiveStreamPreview
              sourceId={previewMedia.windowSourceId}
              scaleMode={previewScale}
              windowCrop={previewMedia.windowCrop}
            />
          )}

          {previewMedia?.type === 'webcam' && (
            <WebcamFeed
              deviceId={previewMedia.webcamDeviceId}
              scaleMode={previewScale}
              mirrored={Boolean(previewMedia.webcamMirrored)}
              pausedByLivePriority={
                Boolean(outputConfig.isLive) &&
                activeLayerContent.kind === 'webcam' &&
                activeLayerContent.webcamDeviceId === previewMedia.webcamDeviceId
              }
              pausedLabel="Webcam currently LIVE on Display 2"
            />
          )}

          {previewMedia?.type === 'window-capture' && !previewMedia.windowSourceId && (
            <div className="flex flex-col items-center gap-1.5 text-zinc-500 px-4 text-center">
              <AppWindow className="h-6 w-6 text-zinc-400" />
              <span className="text-xs">Window disconnected — pick a window in Deck Control</span>
            </div>
          )}

          {previewMedia?.type === 'web-url' && (
            <div className="flex flex-col items-center justify-center gap-1.5 px-6 text-center">
              <Globe className="h-7 w-7 text-zinc-400" />
              <div className="text-xs font-semibold text-zinc-200">{previewCue?.label ?? previewMedia.name}</div>
              <div className="max-w-full truncate rounded border border-white/[0.07] bg-[#111317] px-2.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {previewMedia.webUrl}
              </div>
            </div>
          )}

          {previewMedia && isSlideDeckType(previewMedia.type) && !previewIsLivePpt && previewSlide && (
            <img
              src={buildMediaUrl(previewSlide.imagePath)}
              alt={previewSlide.title}
              draggable={false}
              className="h-full w-full select-none"
              style={{ objectFit: scaleModeToObjectFit(previewScale) }}
            />
          )}

          {previewMedia && isSlideDeckType(previewMedia.type) && !previewIsLivePpt && !previewSlide && (
            <div className="flex flex-col items-center gap-1.5 text-zinc-400 px-4 text-center">
              {previewMedia.type === 'pdf' ? (
                <FileText className="h-6 w-6 text-zinc-400" />
              ) : (
                <Presentation className="h-6 w-6 text-zinc-400" />
              )}
              <span className="text-xs">
                {previewMedia.exportStatus === 'exporting'
                  ? `Rendering (${previewMedia.exportProgress?.current ?? 0}/${previewMedia.exportProgress?.total ?? '?'})...`
                  : previewMedia.exportError || 'No slides ready yet'}
              </span>
            </div>
          )}
        </div>

        {previewMedia?.type === 'video' ? (
          <div
            className="flex h-9 items-center gap-2 border-t border-white/[0.06] bg-[#13161b] px-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={togglePreviewPlay}
              className="rounded p-1 text-zinc-200 hover:bg-white/[0.08]"
              title="Play / Pause Preview AVP"
            >
              {previewPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            </button>

            <button
              onClick={restartPreviewVideo}
              className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200"
              title="Restart Preview from 00:00"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <span className="w-10 text-right font-mono text-[11px] text-zinc-300 tabular-nums">
              {formatTimecode(previewTime)}
            </span>

            <input
              type="range"
              min={0}
              max={Math.max(1, previewDuration || previewMedia.duration || 1)}
              step={0.1}
              value={Math.min(previewTime, previewDuration || previewMedia.duration || 1)}
              onChange={(e) => seekPreviewVideo(Number(e.target.value))}
              className="flex-1"
              title="Scrub Preview AVP"
            />

            <span className="w-10 font-mono text-[11px] text-zinc-500 tabular-nums">
              {formatTimecode(previewDuration || previewMedia.duration || 0)}
            </span>

            <button
              onClick={togglePreviewMute}
              className={`rounded border-l border-white/[0.07] p-1 pl-2 ${
                previewMuted ? 'text-zinc-500 hover:text-zinc-200' : 'text-amber-300'
              }`}
              title={previewMuted ? 'Preview audio muted (click to audition)' : 'Preview audio ON (click to mute)'}
            >
              {previewMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : (
          <div className="flex h-9 items-center justify-between border-t border-white/[0.06] bg-[#13161b] px-3 text-[11px] text-zinc-500">
            <span className="truncate">
              {previewMedia
                ? previewMedia.type === 'ppt'
                  ? previewMedia.pptMode === 'live'
                    ? 'Live Animated PowerPoint'
                    : 'Exported PPT Slides'
                  : previewMedia.type === 'pdf'
                    ? 'PDF Deck'
                    : previewMedia.type === 'slideshow'
                      ? 'Image Slideshow'
                      : previewMedia.type === 'window-capture'
                        ? 'Live Window Capture'
                        : previewMedia.type === 'web-url'
                          ? 'Built-in Web URL'
                          : 'Still Graphic'
                : 'Ready to cue'}
            </span>
            <span className="shrink-0 font-mono text-[10px] text-zinc-500">Enter: Cut · Space: Fade</span>
          </div>
        )}
      </div>

      {/* CENTER: TRANSITION CONSOLE (Hardware-Style Monochrome) */}
      <div
        data-tour="transition"
        className="flex flex-col justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#111317] p-2.5"
      >
        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onCut}
              className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.12] bg-[#1d2027] text-xs font-bold tracking-wider text-zinc-100 hover:bg-[#262a33] active:scale-[0.98] transition"
              title="Instant Cut Preview to Program (Enter / F1)"
            >
              <Scissors className="h-3.5 w-3.5 text-zinc-400" />
              <span>CUT</span>
            </button>

            <button
              onClick={onFade}
              className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-zinc-100 text-xs font-bold tracking-wider text-zinc-950 hover:bg-white active:scale-[0.98] transition"
              title="Smooth Crossfade Preview to Program (Space / F2)"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>FADE</span>
            </button>
          </div>

          {/* Fade Duration Presets */}
          <div className="grid grid-cols-4 gap-1" title="Fade Transition Duration">
            {durationPresets.map((ms) => {
              const label = ms >= 1000 ? `${ms / 1000}s` : `${ms}ms`;
              return (
                <button
                  key={ms}
                  onClick={() => setTransitionDurationMs(ms)}
                  title={`Set Fade duration to ${label}`}
                  className={`rounded py-1 font-mono text-[10px] font-medium transition ${
                    program.transitionDurationMs === ms
                      ? 'bg-white/[0.16] text-white'
                      : 'bg-[#0a0b0d] text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Workflow Toggles */}
        <div className="flex flex-col gap-1.5 border-y border-white/[0.06] py-2 text-[11px]">
          <label className="flex items-center justify-between gap-2 text-zinc-400 hover:text-zinc-200 cursor-pointer">
            <span>Auto-Play AVP</span>
            <input
              type="checkbox"
              checked={autoPlayOnTake}
              onChange={(e) => setAutoPlayOnTake(e.target.checked)}
              className="accent-zinc-200"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-zinc-400 hover:text-zinc-200 cursor-pointer">
            <span>Auto-Cue Next</span>
            <input
              type="checkbox"
              checked={autoAdvancePreview}
              onChange={(e) => setAutoAdvancePreview(e.target.checked)}
              className="accent-zinc-200"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-zinc-400 hover:text-zinc-200 cursor-pointer">
            <span>Live ←/→ Slides</span>
            <input
              type="checkbox"
              checked={directLiveSlideNav}
              onChange={(e) => setDirectLiveSlideNav(e.target.checked)}
              className="accent-zinc-200"
            />
          </label>
        </div>

        {/* Quick Layer C Tally Pills */}
        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={() => {
              if (!overlays.logo.filePath) {
                setInspectorTarget('overlays');
              } else {
                toggleLogoOverlay();
                onSyncOutput();
              }
            }}
            className={`flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-semibold transition ${
              overlays.logo.enabled
                ? 'border-red-500/50 bg-red-500/15 text-red-200'
                : 'border-white/[0.07] bg-[#0a0b0d] text-zinc-400 hover:text-zinc-200'
            }`}
            title="Toggle School/Event Logo Overlay"
          >
            {overlays.logo.enabled && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
            <span>LOGO</span>
          </button>
          <button
            onClick={() => {
              if (overlays.lowerThird.presets.length === 0) {
                setInspectorTarget('overlays');
              } else {
                toggleLowerThird();
                onSyncOutput();
              }
            }}
            className={`flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-semibold transition ${
              overlays.lowerThird.enabled
                ? 'border-red-500/50 bg-red-500/15 text-red-200'
                : 'border-white/[0.07] bg-[#0a0b0d] text-zinc-400 hover:text-zinc-200'
            }`}
            title="Toggle Animated Lower-Third Title Card"
          >
            {overlays.lowerThird.enabled && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
            <span>L3</span>
          </button>
          <button
            onClick={() => {
              toggleTimerVisible();
              onSyncOutput();
            }}
            className={`flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-semibold transition ${
              overlays.timer.enabled
                ? 'border-red-500/50 bg-red-500/15 text-red-200'
                : 'border-white/[0.07] bg-[#0a0b0d] text-zinc-400 hover:text-zinc-200'
            }`}
            title="Toggle Event Countdown Timer Overlay ON/OFF"
          >
            {overlays.timer.enabled && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
            <span>TMR</span>
          </button>
        </div>

        {/* STANDBY + FTB + Blank */}
        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={onToggleStandby}
              className={`flex h-7 items-center justify-center gap-1 whitespace-nowrap rounded-md border text-[10px] font-bold tracking-wider transition ${
                overlays.standby.enabled
                  ? 'border-white/30 bg-white text-zinc-950'
                  : 'border-white/[0.08] bg-[#191c22] text-zinc-300 hover:bg-[#22262e] hover:text-white'
              }`}
              title="Toggle Standby Motion Backdrop (F11)"
            >
              <Tv className="h-3 w-3" />
              <span>STANDBY</span>
            </button>
            <button
              onClick={onToggleFtb}
              className={`flex h-7 items-center justify-center whitespace-nowrap rounded-md border text-[10px] font-bold tracking-wider transition ${
                program.ftb
                  ? 'border-red-500 bg-red-600 text-white'
                  : 'border-red-500/30 bg-red-950/25 text-red-300 hover:bg-red-950/50'
              }`}
              title="Emergency Fade to Black (F12)"
            >
              <span>{program.ftb ? 'FTB ON' : 'FTB'}</span>
            </button>
          </div>
          <button
            onClick={onClearBlack}
            className="rounded-md py-1 text-[10px] font-medium text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-300 transition"
          >
            Clear to Blank
          </button>
        </div>
      </div>

      {/* RIGHT: PROGRAM / LIVE MONITOR (Subtle Red Tally Only) */}
      <div
        onClick={() => setInspectorTarget('program')}
        className="flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#111317] cursor-pointer transition hover:border-white/[0.15]"
      >
        <div className="h-[2px] w-full bg-red-500/85" />
        <div className="flex h-8 items-center justify-between border-b border-white/[0.06] bg-[#13161b] px-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" />
            <span className="shrink-0 text-[10px] font-bold tracking-[0.14em] text-zinc-400 uppercase">
              Program
            </span>
            <span className="truncate text-xs font-medium text-zinc-100">
              {overlays.standby.enabled && overlays.standby.filePath
                ? `Standby — ${overlays.standby.label}`
                : activeLayerContent.title ?? programMedia?.name ?? 'Blank'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeLayerContent.kind === 'ppt-slide' && (
              <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                {activeLayerContent.slideIndex} / {activeLayerContent.slideCount}
              </span>
            )}
            {activeLayerContent.kind === 'ppt-live' && (
              <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                LIVE {livePpt.currentSlide}/{livePpt.totalSlides || '?'}
              </span>
            )}
            {activeLayerContent.kind === 'video' && (
              <span className={`font-mono text-xs font-semibold tabular-nums ${countdownColor}`}>
                -{formatTimecode(remaining)}
              </span>
            )}
          </div>
        </div>

        <div className="relative aspect-video w-full max-h-[242px] bg-black flex items-center justify-center overflow-hidden">
          <ProgramMonitorLayer
            content={program.layerA}
            isActive={program.activeLayer === 'A'}
            transitionDurationMs={program.transitionType === 'cut' ? 0 : program.transitionDurationMs}
            transitionToken={program.transitionToken}
            activeVideoRef={programMirrorVideoRef}
          />
          <ProgramMonitorLayer
            content={program.layerB}
            isActive={program.activeLayer === 'B'}
            transitionDurationMs={program.transitionType === 'cut' ? 0 : program.transitionDurationMs}
            transitionToken={program.transitionToken}
            activeVideoRef={programMirrorVideoRef}
          />

          {/* Live Mirror of Layer C (Standby, Custom Images, Logo, Lower-Third, Timer) */}
          <OverlayLayer
            overlays={overlays}
            activeLayerKind={activeLayerContent.kind}
            transitionDurationMs={Math.max(300, program.transitionDurationMs || 500)}
            compact
          />

          {/* FTB Overlay Banner */}
          {program.ftb && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/85">
              <span className="rounded border border-red-500/40 bg-black px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.18em] text-red-300">
                FADE TO BLACK
              </span>
            </div>
          )}

          {outputConfig.showTestPattern && (
            <div className="absolute right-2 top-2 z-40 rounded border border-white/20 bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
              TEST GRID
            </div>
          )}

          {!outputConfig.isLive && (
            <div className="absolute left-2 bottom-2 z-40 rounded border border-white/[0.1] bg-black/80 px-2 py-0.5 text-[10px] text-zinc-400">
              Output offline — click Go Live or Test Win
            </div>
          )}
        </div>

        {/* PROGRAM TRANSPORT & MASTER AUDIO BAR */}
        <div
          className="flex h-9 items-center gap-2 border-t border-white/[0.06] bg-[#13161b] px-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={telemetry.paused ? onVideoPlay : onVideoPause}
            disabled={activeLayerContent.kind !== 'video'}
            className="rounded p-1 text-zinc-200 hover:bg-white/[0.08] disabled:opacity-30"
            title="Play / Pause Program AVP (P)"
          >
            {telemetry.paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5 fill-current" />}
          </button>

          <button
            onClick={onVideoRestart}
            disabled={activeLayerContent.kind !== 'video'}
            className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200 disabled:opacity-30"
            title="Restart AVP from 00:00"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <span className="w-10 text-right font-mono text-[11px] text-zinc-300 tabular-nums">
            {formatTimecode(telemetry.currentTime)}
          </span>

          <input
            type="range"
            min={0}
            max={Math.max(1, telemetry.duration || 1)}
            step={0.1}
            value={Math.min(telemetry.currentTime || 0, telemetry.duration || 1)}
            disabled={activeLayerContent.kind !== 'video' || !telemetry.duration}
            onChange={(e) => onVideoSeek(Number(e.target.value))}
            className="flex-1"
          />

          <span className="w-10 font-mono text-[11px] text-zinc-500 tabular-nums">
            {formatTimecode(telemetry.duration)}
          </span>

          <div className="flex items-center gap-1.5 border-l border-white/[0.07] pl-2">
            <button
              onClick={() => {
                setOutputConfig({ masterMuted: !outputConfig.masterMuted });
                onSyncOutput();
              }}
              className={`rounded p-1 ${
                outputConfig.masterMuted ? 'text-red-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Mute / Unmute Program Audio"
            >
              {outputConfig.masterMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={outputConfig.masterMuted ? 0 : outputConfig.masterVolume}
              onChange={(e) => {
                setOutputConfig({ masterVolume: Number(e.target.value), masterMuted: false });
                onSyncOutput();
              }}
              className="w-14"
              title={`Master Volume: ${Math.round(outputConfig.masterVolume * 100)}%`}
            />
          </div>

          {activeLayerContent.kind === 'video' && activeLayerContent.loop && (
            <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[9px] font-semibold text-zinc-300" title="Looping">
              <FastForward className="inline h-2.5 w-2.5 mr-0.5" />
              LOOP
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
