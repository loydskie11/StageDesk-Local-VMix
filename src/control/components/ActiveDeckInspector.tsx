import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Crop,
  ExternalLink,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Images,
  Layers,
  Music,
  Play,
  Plus,
  Presentation,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { isSlideDeckType, normalizeWebUrl, useSwitcherStore } from '../store/useSwitcherStore';
import { buildMediaUrl, formatTimecode } from '../../shared/mapping';
import type { BgmCommand, EndAction, ScaleMode, WebNavCommand, WindowCropConfig } from '../../shared/types';
import { OverlaysPanel } from './OverlaysPanel';
import { BgmDeckPanel } from './BgmDeckPanel';

interface ActiveDeckInspectorProps {
  onSlideStep: (delta: 1 | -1, target: 'program' | 'preview') => void;
  onSlideGoto: (slideIndex: number, target: 'program' | 'preview') => void;
  onReExportPpt: (mediaId: string) => void;
  onReRenderPdf: (mediaId: string) => void;
  onAddSlideshowImages: (mediaId: string) => void;
  onStartLivePpt: (mediaId: string) => void;
  onStopLivePpt: () => void;
  onSwitchCaptureWindow: (mediaId: string) => void;
  onOpenInteractiveBrowser: (mediaId: string, url: string) => void;
  onWebNav: (cmd: WebNavCommand) => void;
  onPickStandby: () => void;
  onPickLogo: () => void;
  onPickCustomImageOverlay: () => void;
  onImportAudio: () => void;
  onDropAudioFiles: (paths: string[]) => void;
  onBgmCommand: (cmd: BgmCommand) => void;
  onSyncOutput: () => void;
}

export const ActiveDeckInspector: React.FC<ActiveDeckInspectorProps> = ({
  onSlideStep,
  onSlideGoto,
  onReExportPpt,
  onReRenderPdf,
  onAddSlideshowImages,
  onStartLivePpt,
  onStopLivePpt,
  onSwitchCaptureWindow,
  onOpenInteractiveBrowser,
  onWebNav,
  onPickStandby,
  onPickLogo,
  onPickCustomImageOverlay,
  onImportAudio,
  onDropAudioFiles,
  onBgmCommand,
  onSyncOutput,
}) => {
  const inspectorTarget = useSwitcherStore((s) => s.inspectorTarget);
  const setInspectorTarget = useSwitcherStore((s) => s.setInspectorTarget);
  const mediaBin = useSwitcherStore((s) => s.mediaBin);
  const rundown = useSwitcherStore((s) => s.rundown);
  const preview = useSwitcherStore((s) => s.preview);
  const program = useSwitcherStore((s) => s.program);
  const livePpt = useSwitcherStore((s) => s.livePpt);
  const overlays = useSwitcherStore((s) => s.overlays);
  const bgmTelemetry = useSwitcherStore((s) => s.bgmTelemetry);

  const updateMediaItem = useSwitcherStore((s) => s.updateMediaItem);
  const updateCue = useSwitcherStore((s) => s.updateCue);
  const removeSlideshowSlide = useSwitcherStore((s) => s.removeSlideshowSlide);
  const reorderSlideshowSlide = useSwitcherStore((s) => s.reorderSlideshowSlide);
  const refreshActiveProgramLayer = useSwitcherStore((s) => s.refreshActiveProgramLayer);

  const isOverlayTab = inspectorTarget === 'overlays';
  const isBgmTab = inspectorTarget === 'bgm';
  const isLiveTarget = inspectorTarget === 'program';
  const deckTarget: 'program' | 'preview' = isLiveTarget ? 'program' : 'preview';

  const targetMediaId = isLiveTarget ? program.mediaId : preview.mediaId;
  const targetCueId = isLiveTarget ? program.cueId : preview.cueId;
  const media = !isOverlayTab && !isBgmTab ? mediaBin.find((m) => m.id === targetMediaId) : undefined;
  const cue = !isOverlayTab && !isBgmTab ? rundown.find((c) => c.id === targetCueId) : undefined;

  const activeSlideIndex = isLiveTarget ? program.slideIndex : preview.slideIndex;
  const isThisDeckLiveAnimated =
    media?.type === 'ppt' && livePpt.running && livePpt.mediaId === media.id;

  const activeSlideObj = media?.slides?.find((s) => s.index === activeSlideIndex);
  const anyOverlayActive =
    overlays.standby.enabled ||
    overlays.logo.enabled ||
    overlays.lowerThird.enabled ||
    overlays.images.some((i) => i.enabled) ||
    overlays.timer.enabled;

  const [urlDraft, setUrlDraft] = useState(media?.webUrl ?? '');
  useEffect(() => {
    setUrlDraft(media?.webUrl ?? '');
  }, [media?.id, media?.webUrl]);

  const updateWindowCrop = (patch: Partial<WindowCropConfig>) => {
    if (!media || media.type !== 'window-capture') return;
    const current = media.windowCrop ?? { topPercent: 0, bottomPercent: 0, leftPercent: 0, rightPercent: 0 };
    updateMediaItem(media.id, { windowCrop: { ...current, ...patch } });
    if (isLiveTarget) {
      refreshActiveProgramLayer();
      onSyncOutput();
    }
  };

  const updateCueAndMaybeSync = (patch: Parameters<typeof updateCue>[1]) => {
    if (!cue) return;
    updateCue(cue.id, patch);
    if (isLiveTarget) {
      refreshActiveProgramLayer();
      onSyncOutput();
    }
  };

  const currentScaleOverride: ScaleMode | undefined = cue ? cue.scaleMode : media?.scaleMode;
  const setDeckScaleMode = (mode: ScaleMode | undefined) => {
    if (cue) {
      updateCue(cue.id, { scaleMode: mode });
    } else if (media) {
      updateMediaItem(media.id, { scaleMode: mode });
    }
    if (isLiveTarget) {
      refreshActiveProgramLayer();
      onSyncOutput();
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/80">
      {/* Header with 4 Broadcast Tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2">
        <div className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 p-0.5 text-[11px]">
          <button
            onClick={() => setInspectorTarget('program')}
            className={`rounded px-2.5 py-1 font-bold transition ${
              inspectorTarget === 'program' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            PROGRAM
          </button>
          <button
            onClick={() => setInspectorTarget('preview')}
            className={`rounded px-2.5 py-1 font-bold transition ${
              inspectorTarget === 'preview' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            PREVIEW
          </button>
          <button
            onClick={() => setInspectorTarget('overlays')}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 font-bold transition ${
              inspectorTarget === 'overlays' ? 'bg-amber-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3 w-3" />
            <span>OVERLAYS</span>
            {anyOverlayActive && <span className="h-1.5 w-1.5 rounded-full bg-amber-300 animate-pulse" />}
          </button>
          <button
            onClick={() => setInspectorTarget('bgm')}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 font-bold transition ${
              inspectorTarget === 'bgm' ? 'bg-sky-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Music className="h-3 w-3" />
            <span>BGM</span>
            {bgmTelemetry.playing && <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />}
          </button>
        </div>

        {media && (
          <span className="truncate max-w-52 text-xs text-zinc-400" title={media.filePath}>
            {cue?.label ?? media.name}
          </span>
        )}
      </div>

      {/* TAB: OVERLAYS & STANDBY */}
      {isOverlayTab && (
        <OverlaysPanel
          onPickStandby={onPickStandby}
          onPickLogo={onPickLogo}
          onPickCustomImageOverlay={onPickCustomImageOverlay}
          onSyncOutput={onSyncOutput}
        />
      )}

      {/* TAB: INDEPENDENT AUDIO / BGM DECK */}
      {isBgmTab && (
        <BgmDeckPanel
          onImportAudio={onImportAudio}
          onDropAudioFiles={onDropAudioFiles}
          onBgmCommand={onBgmCommand}
          onSyncOutput={onSyncOutput}
        />
      )}

      {/* EMPTY STATE FOR PROGRAM/PREVIEW */}
      {!isOverlayTab && !isBgmTab && !media && (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-zinc-500">
          <Layers className="h-8 w-8 opacity-30 mb-2" />
          <p className="text-xs font-medium text-zinc-400">
            No {isLiveTarget ? 'Program' : 'Preview'} media selected
          </p>
          <p className="mt-1 text-[11px] max-w-xs">
            Select a PPT, PDF, Image Slideshow, Poster, or AVP — or switch to <strong>OVERLAYS</strong> for
            Standby/Logos/Lower-Thirds and <strong>BGM</strong> for background music.
          </p>
        </div>
      )}

      {/* MULTI-SLIDE DECK INSPECTOR (PPT, PDF, OR IMAGE SLIDESHOW) */}
      {media && isSlideDeckType(media.type) && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/70 px-3 py-2">
            {/* Left Mode / Action Controls */}
            <div className="flex items-center gap-1.5">
              {media.type === 'ppt' && (
                <>
                  <button
                    onClick={() => {
                      updateMediaItem(media.id, { pptMode: 'slides' });
                      if (isLiveTarget) {
                        refreshActiveProgramLayer();
                        onSyncOutput();
                      }
                    }}
                    className={`rounded border px-2 py-1 text-[11px] font-semibold transition ${
                      media.pptMode !== 'live'
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Exported Slides
                  </button>

                  <button
                    onClick={() => {
                      updateMediaItem(media.id, { pptMode: 'live' });
                      if (!isThisDeckLiveAnimated) {
                        onStartLivePpt(media.id);
                      } else if (isLiveTarget) {
                        refreshActiveProgramLayer();
                        onSyncOutput();
                      }
                    }}
                    className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition ${
                      media.pptMode === 'live'
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Run real PowerPoint animations, Morph transitions & embedded slide videos"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Live Animated</span>
                  </button>

                  {isThisDeckLiveAnimated ? (
                    <button
                      onClick={onStopLivePpt}
                      className="flex items-center gap-1 rounded bg-red-600/80 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-500"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" />
                      <span>Stop Live</span>
                    </button>
                  ) : (
                    media.pptMode === 'live' && (
                      <button
                        onClick={() => onStartLivePpt(media.id)}
                        className="flex items-center gap-1 rounded bg-amber-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        <span>Launch Live</span>
                      </button>
                    )
                  )}

                  <button
                    onClick={() => onReExportPpt(media.id)}
                    disabled={media.exportStatus === 'exporting'}
                    className="rounded border border-zinc-800 bg-zinc-900 p-1 text-zinc-400 hover:text-white disabled:opacity-40"
                    title="Re-export slides via PowerPoint"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${media.exportStatus === 'exporting' ? 'animate-spin' : ''}`} />
                  </button>
                </>
              )}

              {media.type === 'pdf' && (
                <>
                  <span className="flex items-center gap-1.5 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[11px] font-semibold text-rose-200">
                    <FileText className="h-3.5 w-3.5" />
                    <span>Canva / PDF Deck</span>
                  </span>
                  <button
                    onClick={() => onReRenderPdf(media.id)}
                    disabled={media.exportStatus === 'exporting'}
                    className="rounded border border-zinc-800 bg-zinc-900 p-1 text-zinc-400 hover:text-white disabled:opacity-40"
                    title="Re-render PDF pages"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${media.exportStatus === 'exporting' ? 'animate-spin' : ''}`} />
                  </button>
                </>
              )}

              {media.type === 'slideshow' && (
                <>
                  <span className="flex items-center gap-1.5 rounded border border-violet-500/40 bg-violet-500/15 px-2 py-1 text-[11px] font-semibold text-violet-200">
                    <Images className="h-3.5 w-3.5" />
                    <span>Image Slideshow</span>
                  </span>
                  <button
                    onClick={() => onAddSlideshowImages(media.id)}
                    className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Images</span>
                  </button>
                </>
              )}
            </div>

            {/* Right: Per-Deck Scaling Pills + Slide Step Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-0.5 rounded border border-zinc-800 bg-zinc-900 p-0.5 text-[10px]"
                title="Change display fit for this presentation only (updates live)"
              >
                {(
                  [
                    { label: 'Auto', value: undefined },
                    { label: 'Fit', value: 'contain' },
                    { label: 'Fill', value: 'cover' },
                    { label: 'Stretch', value: 'stretch' },
                  ] as Array<{ label: string; value: ScaleMode | undefined }>
                ).map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => setDeckScaleMode(opt.value)}
                    className={`rounded px-1.5 py-0.5 font-semibold transition ${
                      currentScaleOverride === opt.value
                        ? 'bg-emerald-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onSlideStep(-1, deckTarget)}
                  className="flex items-center gap-1 rounded bg-zinc-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-700 active:scale-95"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>{media.type === 'ppt' && media.pptMode === 'live' ? 'PREV STEP' : 'PREV'}</span>
                </button>
                <span className="min-w-16 text-center font-mono text-xs font-bold text-zinc-200">
                  {activeSlideIndex} / {media.slideCount || media.slides?.length || 0}
                </span>
                <button
                  onClick={() => onSlideStep(1, deckTarget)}
                  className={`flex items-center gap-1 rounded px-3 py-1.5 text-xs font-bold text-white active:scale-95 ${
                    isLiveTarget ? 'bg-red-600 hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  <span>{media.type === 'ppt' && media.pptMode === 'live' ? 'NEXT STEP' : 'NEXT'}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Live Mode Status Notice */}
          {media.type === 'ppt' && media.pptMode === 'live' && (
            <div className="flex items-center justify-between border-b border-amber-500/20 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200">
              <span>
                {isThisDeckLiveAnimated
                  ? 'Live PowerPoint active — NEXT STEP triggers animations, builds, and slide transitions.'
                  : livePpt.error || 'Click "Launch Live" to open PowerPoint in windowed capture mode.'}
              </span>
            </div>
          )}

          {/* Slide / Page Thumbnail Grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {media.exportStatus === 'exporting' && (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-300">
                {media.type === 'pdf' ? (
                  <FileText className="h-8 w-8 text-rose-400 animate-pulse" />
                ) : (
                  <Presentation className="h-8 w-8 text-amber-400 animate-pulse" />
                )}
                <div className="text-xs font-semibold">
                  {media.type === 'pdf'
                    ? `Rendering PDF pages (${media.exportProgress?.current ?? 0}/${media.exportProgress?.total ?? '?'})...`
                    : `Rendering slides with Microsoft PowerPoint (${media.exportProgress?.current ?? 0}/${media.exportProgress?.total ?? '?'})...`}
                </div>
                <div className="h-2 w-56 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{
                      width: `${
                        media.exportProgress?.total
                          ? Math.round((media.exportProgress.current / media.exportProgress.total) * 100)
                          : 15
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {media.exportStatus === 'error' && (
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 p-4 text-center">
                <AlertTriangle className="h-6 w-6 text-red-400" />
                <div className="text-xs font-semibold text-red-200">
                  {media.type === 'pdf' ? 'PDF Render Failed' : 'PowerPoint Export Failed'}
                </div>
                <div className="text-[11px] text-red-300/90 max-w-md">{media.exportError}</div>
                <button
                  onClick={() => (media.type === 'pdf' ? onReRenderPdf(media.id) : onReExportPpt(media.id))}
                  className="mt-1 rounded bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-500"
                >
                  Retry
                </button>
              </div>
            )}

            {media.slides && media.slides.length > 0 && (
              <div className="grid grid-cols-3 xl:grid-cols-4 gap-2.5">
                {media.slides.map((slide, idx) => {
                  const isActive = slide.index === activeSlideIndex;
                  const borderClass = isActive
                    ? isLiveTarget
                      ? 'border-red-500 ring-2 ring-red-500/50'
                      : 'border-emerald-500 ring-2 ring-emerald-500/50'
                    : 'border-zinc-800 hover:border-zinc-600';

                  return (
                    <div
                      key={`${slide.index}-${slide.imagePath}`}
                      onClick={() => onSlideGoto(slide.index, deckTarget)}
                      className={`group relative flex flex-col overflow-hidden rounded-md border bg-zinc-950 text-left transition cursor-pointer ${borderClass}`}
                    >
                      <div className="relative aspect-video w-full bg-black overflow-hidden">
                        <img
                          src={buildMediaUrl(slide.imagePath)}
                          alt={slide.title}
                          loading="lazy"
                          draggable={false}
                          className="h-full w-full object-contain"
                        />
                        <span
                          className={`absolute left-1 top-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isActive
                              ? isLiveTarget
                                ? 'bg-red-600 text-white'
                                : 'bg-emerald-500 text-zinc-950'
                              : 'bg-black/75 text-zinc-200'
                          }`}
                        >
                          {slide.index}
                        </span>

                        {media.type === 'slideshow' && (
                          <div
                            className="absolute right-1 top-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {idx > 0 && (
                              <button
                                onClick={() => reorderSlideshowSlide(media.id, idx, idx - 1)}
                                className="rounded bg-black/80 p-0.5 text-zinc-200 hover:bg-zinc-700"
                                title="Move Earlier"
                              >
                                <ChevronLeft className="h-3 w-3" />
                              </button>
                            )}
                            {idx < (media.slides?.length ?? 0) - 1 && (
                              <button
                                onClick={() => reorderSlideshowSlide(media.id, idx, idx + 1)}
                                className="rounded bg-black/80 p-0.5 text-zinc-200 hover:bg-zinc-700"
                                title="Move Later"
                              >
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              onClick={() => removeSlideshowSlide(media.id, slide.index)}
                              className="rounded bg-black/80 p-0.5 text-zinc-300 hover:bg-red-600 hover:text-white"
                              title="Remove Image"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="truncate px-1.5 py-1 text-[10px] text-zinc-400 group-hover:text-zinc-200">
                        {slide.title || `Slide ${slide.index}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {activeSlideObj?.notes && (
            <div className="max-h-20 shrink-0 overflow-y-auto border-t border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px] text-zinc-300">
              <span className="mr-1.5 font-bold text-amber-400 uppercase">Notes:</span>
              {activeSlideObj.notes}
            </div>
          )}
        </div>
      )}

      {/* LIVE WINDOW CAPTURE INSPECTOR (GOOGLE CHROME / APPS) */}
      {media?.type === 'window-capture' && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-cyan-500/30 bg-zinc-950 p-3">
            <div className="flex items-center gap-3 min-w-0">
              <AppWindow className="h-8 w-8 shrink-0 text-cyan-400" />
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">{cue?.label ?? media.name}</div>
                <div className="truncate text-[11px] text-zinc-400">
                  Capturing: {media.windowTitle || 'Selected Window'}
                </div>
              </div>
            </div>
            <button
              onClick={() => onSwitchCaptureWindow(media.id)}
              className="shrink-0 rounded bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Switch Window
            </button>
          </div>

          {/* Crop Controls (Hide Chrome Tabs / Address Bar) */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/75 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-zinc-300 uppercase">
                <Crop className="h-3.5 w-3.5 text-cyan-400" />
                <span>Window Edge Crop (Live)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    updateWindowCrop({ topPercent: 0, bottomPercent: 0, leftPercent: 0, rightPercent: 0 })
                  }
                  className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-[10px] font-semibold text-zinc-200 hover:bg-zinc-700"
                >
                  Full Window (0%)
                </button>
                <button
                  onClick={() =>
                    updateWindowCrop({ topPercent: 11, bottomPercent: 0, leftPercent: 0, rightPercent: 0 })
                  }
                  className="rounded border border-cyan-500/50 bg-cyan-500/20 px-2 py-1 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                >
                  Hide Chrome Bar (11%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[11px]">
              {(
                [
                  { key: 'topPercent', label: 'Top Crop (Tabs / URL Bar)' },
                  { key: 'bottomPercent', label: 'Bottom Crop' },
                  { key: 'leftPercent', label: 'Left Crop' },
                  { key: 'rightPercent', label: 'Right Crop' },
                ] as const
              ).map((edge) => {
                const val = media.windowCrop?.[edge.key] ?? 0;
                return (
                  <label key={edge.key} className="block">
                    <div className="mb-1 flex justify-between text-zinc-400">
                      <span>{edge.label}</span>
                      <span className="font-mono text-cyan-300">{val}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      step={1}
                      value={val}
                      onChange={(e) => updateWindowCrop({ [edge.key]: Number(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Display Fit */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
            <div className="mb-2 text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
              Window Display Fit
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { label: 'Auto (Global)', value: undefined },
                  { label: 'Fit', value: 'contain' },
                  { label: 'Fill', value: 'cover' },
                  { label: 'Stretch', value: 'stretch' },
                ] as Array<{ label: string; value: ScaleMode | undefined }>
              ).map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => setDeckScaleMode(opt.value)}
                  className={`rounded border px-2 py-1.5 text-xs font-medium transition ${
                    currentScaleOverride === opt.value
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 text-[11px] text-zinc-400">
            <strong className="text-zinc-200">Tip:</strong> Keep Google Chrome open behind StageDesk (do not minimize it
            to the taskbar) so Windows continues rendering live frames. Chrome audio plays through your Windows default
            audio output automatically.
          </div>
        </div>
      )}

      {/* BUILT-IN WEB URL INSPECTOR */}
      {media?.type === 'web-url' && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-cyan-500/30 bg-zinc-950 p-3">
            <div className="flex items-center gap-3 min-w-0">
              <Globe className="h-8 w-8 shrink-0 text-cyan-300" />
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">{cue?.label ?? media.name}</div>
                <div className="truncate font-mono text-[11px] text-cyan-300">{media.webUrl}</div>
              </div>
            </div>

            <button
              onClick={() => onOpenInteractiveBrowser(media.id, media.webUrl || urlDraft)}
              className="flex shrink-0 items-center gap-1.5 rounded bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500"
              title="Open this URL in an interactive StageDesk browser window captured live to Display 2 (great for clicking/spinning wheels)"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Interactive Capture</span>
            </button>
          </div>

          {/* Browser Navigation & Address Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!urlDraft.trim()) return;
              const clean = normalizeWebUrl(urlDraft);
              updateMediaItem(media.id, { webUrl: clean, filePath: clean });
              if (isLiveTarget) {
                onWebNav({ action: 'navigate', url: clean });
                refreshActiveProgramLayer();
                onSyncOutput();
              }
            }}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/75 p-2.5"
          >
            <button
              type="button"
              disabled={!isLiveTarget}
              onClick={() => onWebNav({ action: 'back' })}
              className="rounded border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-35"
              title="Back"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!isLiveTarget}
              onClick={() => onWebNav({ action: 'forward' })}
              className="rounded border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-35"
              title="Forward"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!isLiveTarget}
              onClick={() => onWebNav({ action: 'reload' })}
              className="rounded border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-35"
              title="Reload Page on Output"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <input
              type="text"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
            >
              Go
            </button>
          </form>

          {/* Zoom Slider */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/75 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-300">Page Zoom</span>
              <span className="font-mono text-cyan-300">{Math.round((media.webZoom ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.05}
              value={media.webZoom ?? 1}
              onChange={(e) => {
                const z = Number(e.target.value);
                updateMediaItem(media.id, { webZoom: z });
                if (isLiveTarget) {
                  onWebNav({ action: 'zoom', zoomFactor: z });
                  refreshActiveProgramLayer();
                  onSyncOutput();
                }
              }}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 text-[11px] text-zinc-400">
            Need to click buttons, spin a raffle wheel, or sign in interactively on Display 1 while Display 2 mirrors
            every click live? Click <strong className="text-cyan-300">Interactive Capture</strong> above!
          </div>
        </div>
      )}

      {/* SINGLE STILL IMAGE INSPECTOR */}
      {media?.type === 'image' && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3">
            <ImageIcon className="h-8 w-8 shrink-0 text-violet-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-white">{cue?.label ?? media.name}</div>
              <div className="truncate text-[11px] text-zinc-500">{media.filePath}</div>
            </div>
          </div>

          <div className="relative aspect-video max-h-52 w-full overflow-hidden rounded-lg border border-zinc-800 bg-black">
            <img
              src={buildMediaUrl(media.filePath)}
              alt={media.name}
              className="h-full w-full object-contain"
            />
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
            <div className="mb-2 text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
              Image Display Fit
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { label: 'Auto (Global)', value: undefined },
                  { label: 'Fit', value: 'contain' },
                  { label: 'Fill', value: 'cover' },
                  { label: 'Stretch', value: 'stretch' },
                ] as Array<{ label: string; value: ScaleMode | undefined }>
              ).map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => setDeckScaleMode(opt.value)}
                  className={`rounded border px-2 py-1.5 text-xs font-medium transition ${
                    currentScaleOverride === opt.value
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AVP VIDEO INSPECTOR */}
      {media?.type === 'video' && (
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <div className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3">
            <Film className="h-8 w-8 shrink-0 text-sky-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-white">{cue?.label ?? media.name}</div>
              <div className="truncate text-[11px] text-zinc-500">{media.filePath}</div>
              <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-mono text-zinc-300">
                <span className="rounded bg-zinc-800 px-2 py-0.5">
                  Duration: {media.duration ? formatTimecode(media.duration) : 'Unknown'}
                </span>
                {media.width && media.height && (
                  <span className="rounded bg-zinc-800 px-2 py-0.5">
                    {media.width} × {media.height}
                  </span>
                )}
              </div>
            </div>
          </div>

          {media.warning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <span>{media.warning}</span>
            </div>
          )}

          {cue ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div className="mb-2 text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                  Cue Scaling Override
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { label: 'Global Default', value: undefined },
                      { label: 'Fit (Contain)', value: 'contain' },
                      { label: 'Fill (Cover)', value: 'cover' },
                      { label: 'Stretch', value: 'stretch' },
                    ] as Array<{ label: string; value: ScaleMode | undefined }>
                  ).map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => updateCueAndMaybeSync({ scaleMode: opt.value })}
                      className={`rounded border px-2 py-1.5 text-xs font-medium transition ${
                        cue.scaleMode === opt.value
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-2.5">
                <div className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                  Playback Behavior
                </div>
                <label className="flex items-center justify-between text-xs text-zinc-200 cursor-pointer">
                  <span>Loop Continuously</span>
                  <input
                    type="checkbox"
                    checked={Boolean(cue.loop)}
                    onChange={(e) => updateCueAndMaybeSync({ loop: e.target.checked })}
                    className="accent-emerald-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-zinc-200 cursor-pointer">
                  <span>Auto-Play on Cut/Fade</span>
                  <input
                    type="checkbox"
                    checked={cue.autoPlay !== false}
                    onChange={(e) => updateCueAndMaybeSync({ autoPlay: e.target.checked })}
                    className="accent-emerald-500"
                  />
                </label>

                <div className="pt-1">
                  <div className="mb-1 text-[11px] text-zinc-400">When AVP Finishes:</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { label: 'Hold', value: 'hold' },
                        { label: 'FTB', value: 'ftb' },
                        { label: 'Auto-Next', value: 'next' },
                      ] as Array<{ label: string; value: EndAction }>
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => updateCueAndMaybeSync({ endAction: opt.value })}
                        className={`rounded border py-1 text-[11px] font-semibold ${
                          (cue.endAction ?? 'hold') === opt.value
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="col-span-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-300">Cue Volume Trim</span>
                  <span className="font-mono text-emerald-300">{Math.round((cue.volume ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={cue.volume ?? 1}
                  onChange={(e) => updateCueAndMaybeSync({ volume: Number(e.target.value) })}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div className="mb-2 text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                  AVP Display Fit
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { label: 'Auto (Global)', value: undefined },
                      { label: 'Fit', value: 'contain' },
                      { label: 'Fill', value: 'cover' },
                      { label: 'Stretch', value: 'stretch' },
                    ] as Array<{ label: string; value: ScaleMode | undefined }>
                  ).map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => setDeckScaleMode(opt.value)}
                      className={`rounded border px-2 py-1.5 text-xs font-medium transition ${
                        currentScaleOverride === opt.value
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-400">
                Add this AVP to the <strong className="text-zinc-200">Event Rundown</strong> to configure per-cue
                Looping, End Actions, and Volume trim.
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
