import React, { useEffect, useRef, useState } from 'react';
import {
  AppWindow,
  FastForward,
  FileText,
  Film,
  Globe,
  Pause,
  Play,
  Presentation,
  Radio,
  RotateCcw,
  Scissors,
  Sparkles,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isSlideDeckType, useSwitcherStore } from '../store/useSwitcherStore';
import { buildMediaUrl, formatTimecode, scaleModeToObjectFit } from '../../shared/mapping';
import { OverlayLayer } from '../../output/OverlayLayer';
import { computeCropBoxStyle } from '../../output/CompositorLayer';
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
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);
  const [previewDuration, setPreviewDuration] = useState(0);
  const [previewMuted, setPreviewMuted] = useState(true);

  const previewMedia = mediaBin.find((m) => m.id === preview.mediaId);
  const previewCue = rundown.find((c) => c.id === preview.cueId);
  const previewScale: ScaleMode = previewCue?.scaleMode ?? previewMedia?.scaleMode ?? outputConfig.scaleMode;

  const activeLayerContent: LayerContent = program.activeLayer === 'A' ? program.layerA : program.layerB;
  const programMedia = mediaBin.find((m) => m.id === program.mediaId);

  // Safety reset: pause & re-mute Preview AVP whenever switching preview media or taking live (CUT/FADE)
  useEffect(() => {
    const pv = previewVideoRef.current;
    if (pv) {
      pv.pause();
      pv.muted = true;
    }
    setPreviewPlaying(false);
    setPreviewMuted(true);
    setPreviewTime(0);
    setPreviewDuration(previewMedia?.duration ?? 0);
  }, [previewMedia?.filePath, previewMedia?.duration, program.transitionToken]);

  const togglePreviewPlay = () => {
    const pv = previewVideoRef.current;
    if (!pv) return;
    if (pv.paused) {
      void pv.play().catch(() => {});
    } else {
      pv.pause();
    }
  };

  const restartPreviewVideo = () => {
    const pv = previewVideoRef.current;
    if (!pv) return;
    pv.currentTime = 0;
    setPreviewTime(0);
    void pv.play().catch(() => {});
  };

  const seekPreviewVideo = (time: number) => {
    const pv = previewVideoRef.current;
    if (!pv || !Number.isFinite(time)) return;
    pv.currentTime = Math.max(0, time);
    setPreviewTime(pv.currentTime);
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

  const remaining = Math.max(0, (telemetry.duration || 0) - (telemetry.currentTime || 0));
  const countdownColor =
    activeLayerContent.kind !== 'video' || !telemetry.duration
      ? 'text-zinc-500'
      : remaining <= 5
        ? 'text-red-400 animate-pulse'
        : remaining <= 15
          ? 'text-amber-400'
          : 'text-emerald-400';

  const durationPresets = [250, 500, 1000, 1500];

  return (
    <section className="grid shrink-0 grid-cols-[1fr_220px_1fr] gap-3 border-b border-zinc-800 bg-zinc-950 p-3">
      {/* LEFT: PREVIEW MONITOR (GREEN) */}
      <div
        onClick={() => setInspectorTarget('preview')}
        className="flex flex-col overflow-hidden rounded-lg border-2 border-emerald-500/60 bg-zinc-900 shadow-lg cursor-pointer"
      >
        <div className="flex items-center justify-between bg-emerald-950/60 px-3 py-1.5 border-b border-emerald-500/30">
          <div className="flex items-center gap-2 min-w-0">
            <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-zinc-950">
              PREVIEW
            </span>
            <span className="truncate text-xs font-semibold text-emerald-100">
              {previewCue?.label ?? previewMedia?.name ?? 'Empty — Select an AVP, PPT, PDF, or Image'}
            </span>
          </div>
          {previewMedia && isSlideDeckType(previewMedia.type) && (
            <span className="shrink-0 rounded bg-zinc-900/80 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300">
              {previewIsLivePpt
                ? `LIVE PPT • ${livePpt.currentSlide}/${livePpt.totalSlides || previewMedia.slideCount || '?'}`
                : `${previewMedia.type === 'pdf' ? 'Page' : 'Slide'} ${preview.slideIndex}/${
                    previewMedia.slideCount || previewMedia.slides?.length || 0
                  }`}
            </span>
          )}
          {previewMedia?.type === 'video' && previewMedia.duration && (
            <span className="shrink-0 font-mono text-[11px] text-emerald-300">
              {formatTimecode(previewMedia.duration)}
            </span>
          )}
        </div>

        <div className="relative aspect-video w-full max-h-[240px] bg-black flex items-center justify-center overflow-hidden">
          {!previewMedia && (
            <div className="flex flex-col items-center gap-1.5 text-zinc-600">
              <Film className="h-7 w-7 opacity-40" />
              <span className="text-xs">Click any Cue or Media item to preview</span>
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
                }}
                onTimeUpdate={(e) => setPreviewTime(e.currentTarget.currentTime)}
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
                <div className="pointer-events-none absolute right-2 top-2 rounded bg-amber-500/90 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-950">
                  PREVIEW AUDIO ON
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

          {previewMedia?.type === 'window-capture' && !previewMedia.windowSourceId && (
            <div className="flex flex-col items-center gap-1.5 text-zinc-400 px-4 text-center">
              <AppWindow className="h-7 w-7 text-cyan-400" />
              <span className="text-xs">Window source disconnected — click Switch Window in Deck Control</span>
            </div>
          )}

          {previewMedia?.type === 'web-url' && (
            <div className="flex flex-col items-center justify-center gap-2 px-6 text-center">
              <Globe className="h-8 w-8 text-cyan-400" />
              <div className="text-xs font-bold text-white">{previewCue?.label ?? previewMedia.name}</div>
              <div className="max-w-full truncate rounded bg-zinc-900 px-2.5 py-1 font-mono text-[10px] text-cyan-300 border border-zinc-800">
                {previewMedia.webUrl}
              </div>
              <span className="text-[10px] text-zinc-500">Ready — Fade or Cut to display live on Output</span>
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
                <FileText className="h-7 w-7 text-rose-400" />
              ) : (
                <Presentation className="h-7 w-7 text-amber-400" />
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
            className="flex h-9 items-center gap-2 border-t border-zinc-800 bg-zinc-900/95 px-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={togglePreviewPlay}
              className="rounded p-1 text-emerald-300 hover:bg-zinc-800"
              title="Play / Pause Preview AVP (does not affect LED wall)"
            >
              {previewPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            </button>

            <button
              onClick={restartPreviewVideo}
              className="rounded p-1 text-zinc-300 hover:bg-zinc-800"
              title="Restart Preview from 00:00"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <span className="font-mono text-[11px] text-zinc-300 w-10 text-right">
              {formatTimecode(previewTime)}
            </span>

            <input
              type="range"
              min={0}
              max={Math.max(1, previewDuration || previewMedia.duration || 1)}
              step={0.1}
              value={Math.min(previewTime, previewDuration || previewMedia.duration || 1)}
              onChange={(e) => seekPreviewVideo(Number(e.target.value))}
              className="h-1.5 flex-1 accent-emerald-500"
              title="Scrub Preview AVP"
            />

            <span className="font-mono text-[11px] text-zinc-500 w-10">
              {formatTimecode(previewDuration || previewMedia.duration || 0)}
            </span>

            <button
              onClick={togglePreviewMute}
              className={`rounded p-1 border-l border-zinc-800 pl-2 ${
                previewMuted
                  ? 'text-zinc-400 hover:text-zinc-200'
                  : 'text-amber-300 bg-amber-950/60'
              }`}
              title={
                previewMuted
                  ? 'Preview audio is MUTED (click to audition sound — auto-mutes on CUT/FADE)'
                  : 'Preview audio is ON (click to mute)'
              }
            >
              {previewMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : (
          <div className="flex h-9 items-center justify-between border-t border-zinc-800 bg-zinc-900/90 px-3 text-[11px] text-zinc-400">
            <span className="truncate">
              {previewMedia
                ? previewMedia.type === 'ppt'
                  ? previewMedia.pptMode === 'live'
                    ? 'Mode: Live Animated PowerPoint'
                    : 'Mode: Instant Exported Slides'
                  : previewMedia.type === 'pdf'
                    ? 'Canva / PDF Deck'
                    : previewMedia.type === 'slideshow'
                      ? 'Image Slideshow'
                      : previewMedia.type === 'window-capture'
                        ? 'Live Chrome / Window Capture'
                        : previewMedia.type === 'web-url'
                          ? 'Built-in Web URL'
                          : 'Still Graphic / Poster'
                : 'Ready to cue'}
            </span>
            <span className="font-mono text-zinc-500">Enter = CUT • Space = FADE</span>
          </div>
        )}
      </div>

      {/* CENTER: TRANSITION & OVERLAY QUICK STRIP */}
      <div className="flex flex-col justify-between gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 p-2.5">
        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onCut}
              className="flex h-10 items-center justify-center gap-1.5 rounded-md bg-zinc-100 text-xs font-black tracking-wider text-zinc-950 shadow hover:bg-white active:scale-[0.98] transition"
              title="Instant Cut Preview to Program (Enter / F1)"
            >
              <Scissors className="h-3.5 w-3.5" />
              <span>CUT</span>
            </button>

            <button
              onClick={onFade}
              className="flex h-10 items-center justify-center gap-1.5 rounded-md bg-emerald-600 text-xs font-black tracking-wider text-white shadow hover:bg-emerald-500 active:scale-[0.98] transition"
              title="Smooth Crossfade Preview to Program (Space / F2)"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>FADE</span>
            </button>
          </div>

          {/* Fade Duration Presets */}
          <div className="grid grid-cols-4 gap-1">
            {durationPresets.map((ms) => (
              <button
                key={ms}
                onClick={() => setTransitionDurationMs(ms)}
                className={`rounded py-0.5 font-mono text-[10px] font-semibold transition ${
                  program.transitionDurationMs === ms
                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {ms >= 1000 ? `${ms / 1000}s` : `${ms}m`}
              </button>
            ))}
          </div>
        </div>

        {/* Workflow Toggles */}
        <div className="flex flex-col gap-1 border-y border-zinc-800 py-1.5 text-[11px]">
          <label className="flex items-center justify-between gap-2 text-zinc-300 cursor-pointer">
            <span>Auto-Play AVP</span>
            <input
              type="checkbox"
              checked={autoPlayOnTake}
              onChange={(e) => setAutoPlayOnTake(e.target.checked)}
              className="accent-emerald-500"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-zinc-300 cursor-pointer">
            <span>Auto-Cue Next</span>
            <input
              type="checkbox"
              checked={autoAdvancePreview}
              onChange={(e) => setAutoAdvancePreview(e.target.checked)}
              className="accent-emerald-500"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-zinc-300 cursor-pointer">
            <span>Live ←/→ Slides</span>
            <input
              type="checkbox"
              checked={directLiveSlideNav}
              onChange={(e) => setDirectLiveSlideNav(e.target.checked)}
              className="accent-emerald-500"
            />
          </label>
        </div>

        {/* Quick Layer C Overlay Pills */}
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
            className={`rounded border py-1 text-[10px] font-bold transition ${
              overlays.logo.enabled
                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Toggle School/Event Logo Overlay"
          >
            LOGO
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
            className={`rounded border py-1 text-[10px] font-bold transition ${
              overlays.lowerThird.enabled
                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Toggle Animated Lower-Third Title Card"
          >
            L3
          </button>
          <button
            onClick={() => {
              toggleTimerVisible();
              onSyncOutput();
            }}
            className={`rounded border py-1 text-[10px] font-bold transition ${
              overlays.timer.enabled
                ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Toggle Event Countdown Timer Overlay ON/OFF"
          >
            TMR
          </button>
        </div>

        {/* STANDBY + FTB + Blank */}
        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={onToggleStandby}
              className={`flex h-8 items-center justify-center gap-1 rounded-md border text-[10px] font-extrabold tracking-wider transition ${
                overlays.standby.enabled
                  ? 'border-sky-400 bg-sky-500 text-zinc-950'
                  : 'border-sky-500/40 bg-sky-950/40 text-sky-200 hover:bg-sky-900/50'
              }`}
              title="Toggle Standby Motion Backdrop (F11)"
            >
              <Tv className="h-3 w-3" />
              <span>STANDBY</span>
            </button>
            <button
              onClick={onToggleFtb}
              className={`flex h-8 items-center justify-center rounded-md border text-[10px] font-extrabold tracking-wider transition ${
                program.ftb
                  ? 'border-red-400 bg-red-600 text-white animate-pulse'
                  : 'border-red-500/40 bg-red-950/50 text-red-200 hover:bg-red-900/60'
              }`}
              title="Emergency Fade to Black (F12)"
            >
              <span>{program.ftb ? 'FTB ON' : 'FTB (F12)'}</span>
            </button>
          </div>
          <button
            onClick={onClearBlack}
            className="rounded border border-zinc-800 bg-zinc-950 py-1 text-[10px] font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            Clear Program to Blank
          </button>
        </div>
      </div>

      {/* RIGHT: PROGRAM / LIVE MONITOR (RED) */}
      <div
        onClick={() => setInspectorTarget('program')}
        className="flex flex-col overflow-hidden rounded-lg border-2 border-red-500/75 bg-zinc-900 shadow-lg cursor-pointer"
      >
        <div className="flex items-center justify-between bg-red-950/60 px-3 py-1.5 border-b border-red-500/30">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
              <Radio className="h-3 w-3" />
              PROGRAM
            </span>
            <span className="truncate text-xs font-semibold text-red-100">
              {overlays.standby.enabled && overlays.standby.filePath
                ? `STANDBY — ${overlays.standby.label}`
                : activeLayerContent.title ?? programMedia?.name ?? 'Black / Standby'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeLayerContent.kind === 'ppt-slide' && (
              <span className="rounded bg-zinc-900/90 px-1.5 py-0.5 font-mono text-[11px] text-red-200">
                {programMedia?.type === 'pdf' ? 'Page' : 'Slide'} {activeLayerContent.slideIndex}/
                {activeLayerContent.slideCount}
              </span>
            )}
            {activeLayerContent.kind === 'ppt-live' && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] text-amber-300">
                LIVE PPT • {livePpt.currentSlide}/{livePpt.totalSlides || '?'}
              </span>
            )}
            {activeLayerContent.kind === 'video' && (
              <span className={`font-mono text-xs font-bold ${countdownColor}`}>
                -{formatTimecode(remaining)}
              </span>
            )}
          </div>
        </div>

        <div className="relative aspect-video w-full max-h-[240px] bg-black flex items-center justify-center overflow-hidden">
          {activeLayerContent.kind === 'black' && (
            <span className="font-mono text-xs tracking-widest text-zinc-700 uppercase">Program Black</span>
          )}

          {activeLayerContent.kind === 'video' && activeLayerContent.filePath && (
            <video
              ref={programMirrorVideoRef}
              key={activeLayerContent.filePath}
              src={buildMediaUrl(activeLayerContent.filePath)}
              muted
              loop={Boolean(activeLayerContent.loop)}
              playsInline
              className="h-full w-full"
              style={{ objectFit: scaleModeToObjectFit(activeLayerContent.scaleMode) }}
            />
          )}

          {activeLayerContent.kind === 'image' && activeLayerContent.filePath && (
            <img
              src={buildMediaUrl(activeLayerContent.filePath)}
              alt={activeLayerContent.title ?? 'Program Image'}
              draggable={false}
              className="h-full w-full select-none"
              style={{ objectFit: scaleModeToObjectFit(activeLayerContent.scaleMode) }}
            />
          )}

          {activeLayerContent.kind === 'ppt-slide' && activeLayerContent.slideImagePath && (
            <img
              src={buildMediaUrl(activeLayerContent.slideImagePath)}
              alt={activeLayerContent.title ?? 'Program Slide'}
              draggable={false}
              className="h-full w-full select-none"
              style={{ objectFit: scaleModeToObjectFit(activeLayerContent.scaleMode) }}
            />
          )}

          {activeLayerContent.kind === 'ppt-live' && activeLayerContent.liveSourceId && (
            <LiveStreamPreview
              sourceId={activeLayerContent.liveSourceId}
              scaleMode={activeLayerContent.scaleMode}
              isPptLive
            />
          )}

          {activeLayerContent.kind === 'window-capture' && activeLayerContent.liveSourceId && (
            <LiveStreamPreview
              sourceId={activeLayerContent.liveSourceId}
              scaleMode={activeLayerContent.scaleMode}
              windowCrop={activeLayerContent.windowCrop}
            />
          )}

          {activeLayerContent.kind === 'web-url' && (
            <div className="flex flex-col items-center justify-center gap-1.5 px-6 text-center">
              <Globe className="h-8 w-8 text-cyan-400 animate-pulse" />
              <div className="text-xs font-bold text-white">LIVE WEB PAGE ON OUTPUT</div>
              <div className="max-w-full truncate rounded bg-zinc-900 px-2.5 py-1 font-mono text-[10px] text-cyan-300 border border-zinc-800">
                {activeLayerContent.webUrl}
              </div>
            </div>
          )}

          {/* Live Mirror of Layer C (Standby, Logo Bug, Animated Lower-Third) */}
          <OverlayLayer
            overlays={overlays}
            activeLayerKind={activeLayerContent.kind}
            transitionDurationMs={350}
            compact
          />

          {/* FTB Overlay Banner */}
          {program.ftb && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/85">
              <span className="rounded border border-red-500/60 bg-red-950/80 px-3 py-1 font-mono text-xs font-bold tracking-widest text-red-200">
                FADE TO BLACK ACTIVE
              </span>
            </div>
          )}

          {outputConfig.showTestPattern && (
            <div className="absolute right-2 top-2 z-40 rounded bg-emerald-500/90 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-950">
              TEST GRID ON
            </div>
          )}

          {!outputConfig.isLive && (
            <div className="absolute left-2 bottom-2 z-40 rounded bg-zinc-950/85 border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300">
              Output window closed — click GO LIVE or Test Win
            </div>
          )}
        </div>

        {/* PROGRAM TRANSPORT & MASTER AUDIO BAR */}
        <div
          className="flex h-9 items-center gap-2 border-t border-zinc-800 bg-zinc-900/95 px-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={telemetry.paused ? onVideoPlay : onVideoPause}
            disabled={activeLayerContent.kind !== 'video'}
            className="rounded p-1 text-zinc-200 hover:bg-zinc-800 disabled:opacity-35"
            title="Play / Pause Program AVP (P)"
          >
            {telemetry.paused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4 fill-current" />}
          </button>

          <button
            onClick={onVideoRestart}
            disabled={activeLayerContent.kind !== 'video'}
            className="rounded p-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-35"
            title="Restart AVP from 00:00"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <span className="font-mono text-[11px] text-zinc-300 w-10 text-right">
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
            className="h-1.5 flex-1 accent-red-500 disabled:opacity-30"
          />

          <span className="font-mono text-[11px] text-zinc-500 w-10">
            {formatTimecode(telemetry.duration)}
          </span>

          <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
            <button
              onClick={() => {
                setOutputConfig({ masterMuted: !outputConfig.masterMuted });
                onSyncOutput();
              }}
              className={`rounded p-1 ${
                outputConfig.masterMuted ? 'text-red-400 bg-red-950/50' : 'text-zinc-300 hover:bg-zinc-800'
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
              className="h-1.5 w-16 accent-emerald-500"
              title={`Master Volume: ${Math.round(outputConfig.masterVolume * 100)}%`}
            />
          </div>

          {activeLayerContent.kind === 'video' && activeLayerContent.loop && (
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300" title="Looping">
              <FastForward className="inline h-2.5 w-2.5 mr-0.5" />
              LOOP
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
