import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Camera,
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
  RotateCcw,
  Scissors,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { isSlideDeckType, normalizeWebUrl, useSwitcherStore } from '../store/useSwitcherStore';
import {
  buildMediaUrl,
  formatTimecode,
  formatTimecodeTenths,
  MIN_TRIM_SPAN_SEC,
  normalizeTrimRange,
} from '../../shared/mapping';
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
  onOpenWebcamPicker: () => void;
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
  onOpenWebcamPicker,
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
  const previewTimeSec = useSwitcherStore((s) => s.previewTimeSec);

  const updateMediaItem = useSwitcherStore((s) => s.updateMediaItem);
  const updateCue = useSwitcherStore((s) => s.updateCue);
  const splitCue = useSwitcherStore((s) => s.splitCue);
  const showToast = useSwitcherStore((s) => s.showToast);
  const requestPreviewSeek = useSwitcherStore((s) => s.requestPreviewSeek);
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
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#111317]">
      {/* Clean Monochrome Segmented Tabs Header */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#13161b] px-3">
        <div className="flex items-center gap-0.5 rounded-md border border-white/[0.07] bg-[#0a0b0d] p-0.5 text-[11px]">
          <button
            onClick={() => setInspectorTarget('program')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-medium transition ${
              inspectorTarget === 'program'
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            <span>Program</span>
          </button>
          <button
            onClick={() => setInspectorTarget('preview')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-medium transition ${
              inspectorTarget === 'preview'
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Preview</span>
          </button>
          <button
            onClick={() => setInspectorTarget('overlays')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-medium transition ${
              inspectorTarget === 'overlays'
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3 w-3 text-zinc-400" />
            <span>Overlays</span>
            {anyOverlayActive && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
          </button>
          <button
            onClick={() => setInspectorTarget('bgm')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 font-medium transition ${
              inspectorTarget === 'bgm'
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Music className="h-3 w-3 text-zinc-400" />
            <span>BGM</span>
            {bgmTelemetry.playing && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
          </button>
        </div>

        {media && (
          <span className="truncate max-w-48 text-[11px] text-zinc-500" title={media.filePath}>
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
          <Layers className="h-7 w-7 opacity-25 mb-2" />
          <p className="text-xs font-medium text-zinc-400">
            No {isLiveTarget ? 'Program' : 'Preview'} source active
          </p>
          <p className="mt-1 text-[11px] max-w-xs text-zinc-500">
            Select an item from the Rundown or Media Bin, or open Overlays / BGM above.
          </p>
        </div>
      )}

      {/* MULTI-SLIDE DECK INSPECTOR (PPT, PDF, OR IMAGE SLIDESHOW) */}
      {media && isSlideDeckType(media.type) && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0e1014] px-3 py-2">
            {/* Left Mode / Action Controls */}
            <div className="flex items-center gap-1.5">
              {media.type === 'ppt' && (
                <>
                  <div className="flex rounded-md border border-white/[0.07] bg-[#0a0b0d] p-0.5 text-[11px]">
                    <button
                      onClick={() => {
                        updateMediaItem(media.id, { pptMode: 'slides' });
                        if (isLiveTarget) {
                          refreshActiveProgramLayer();
                          onSyncOutput();
                        }
                      }}
                      className={`whitespace-nowrap rounded px-2 py-0.5 font-medium transition ${
                        media.pptMode !== 'live' ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Slides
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
                      className={`flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 font-medium transition ${
                        media.pptMode === 'live' ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                      title="Run real PowerPoint animations, Morph transitions & embedded slide videos"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Live PPT</span>
                    </button>
                  </div>

                  {isThisDeckLiveAnimated ? (
                    <button
                      onClick={onStopLivePpt}
                      className="flex items-center gap-1 whitespace-nowrap rounded-md border border-red-500/40 bg-red-950/40 px-2 py-1 text-[11px] font-medium text-red-200 hover:bg-red-900/50"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    media.pptMode === 'live' && (
                      <button
                        onClick={() => onStartLivePpt(media.id)}
                        className="flex items-center gap-1 whitespace-nowrap rounded-md bg-zinc-100 px-2 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white"
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        <span>Launch</span>
                      </button>
                    )
                  )}

                  <button
                    onClick={() => onReExportPpt(media.id)}
                    disabled={media.exportStatus === 'exporting'}
                    className="rounded-md border border-white/[0.07] bg-[#181b21] p-1 text-zinc-400 hover:text-white disabled:opacity-40"
                    title="Re-export slides via PowerPoint"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${media.exportStatus === 'exporting' ? 'animate-spin' : ''}`} />
                  </button>
                </>
              )}

              {media.type === 'pdf' && (
                <>
                  <span className="flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-[#181b21] px-2 py-1 text-[11px] font-medium text-zinc-300">
                    <FileText className="h-3.5 w-3.5 text-zinc-400" />
                    <span>PDF Deck</span>
                  </span>
                  <button
                    onClick={() => onReRenderPdf(media.id)}
                    disabled={media.exportStatus === 'exporting'}
                    className="rounded-md border border-white/[0.07] bg-[#181b21] p-1 text-zinc-400 hover:text-white disabled:opacity-40"
                    title="Re-render PDF pages"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${media.exportStatus === 'exporting' ? 'animate-spin' : ''}`} />
                  </button>
                </>
              )}

              {media.type === 'slideshow' && (
                <>
                  <span className="flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-[#181b21] px-2 py-1 text-[11px] font-medium text-zinc-300">
                    <Images className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Image Deck</span>
                  </span>
                  <button
                    onClick={() => onAddSlideshowImages(media.id)}
                    className="flex items-center gap-1 whitespace-nowrap rounded-md border border-white/[0.08] bg-[#191c22] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-[#22262e]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add</span>
                  </button>
                </>
              )}
            </div>

            {/* Right: Per-Deck Scaling Pills + Slide Step Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-0.5 rounded-md border border-white/[0.07] bg-[#0a0b0d] p-0.5 text-[10px]"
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
                    className={`rounded px-1.5 py-0.5 font-medium transition ${
                      currentScaleOverride === opt.value
                        ? 'bg-white/[0.14] text-white'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => onSlideStep(-1, deckTarget)}
                  className="flex h-7 items-center gap-0.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-[#191c22] px-2.5 text-xs font-medium text-zinc-200 hover:bg-[#242832] active:scale-95 transition"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <span className="min-w-14 text-center font-mono text-xs text-zinc-300 tabular-nums">
                  {activeSlideIndex}/{media.slideCount || media.slides?.length || 0}
                </span>
                <button
                  onClick={() => onSlideStep(1, deckTarget)}
                  className="flex h-7 items-center gap-0.5 whitespace-nowrap rounded-md bg-zinc-100 px-2.5 text-xs font-semibold text-zinc-950 hover:bg-white active:scale-95 transition"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {media.type === 'ppt' && media.pptMode === 'live' && (
            <div className="border-b border-white/[0.06] bg-[#0a0b0d] px-3 py-1.5 text-[11px] text-zinc-400">
              {isThisDeckLiveAnimated
                ? 'Live PowerPoint connected — Next triggers animations, builds, and slide transitions.'
                : livePpt.error || 'Click Launch to open PowerPoint in windowed capture mode.'}
            </div>
          )}

          {/* Slide / Page Thumbnail Grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {media.exportStatus === 'exporting' && (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-400">
                {media.type === 'pdf' ? (
                  <FileText className="h-7 w-7 text-zinc-400" />
                ) : (
                  <Presentation className="h-7 w-7 text-zinc-400" />
                )}
                <div className="text-xs font-medium text-zinc-300">
                  Rendering ({media.exportProgress?.current ?? 0}/{media.exportProgress?.total ?? '?'})...
                </div>
                <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full bg-zinc-200 transition-all"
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
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-950/20 p-4 text-center">
                <AlertTriangle className="h-5 w-5 text-red-400" />
                <div className="text-xs font-semibold text-red-200">
                  {media.type === 'pdf' ? 'PDF Render Failed' : 'PowerPoint Export Failed'}
                </div>
                <div className="text-[11px] text-red-300/80 max-w-md">{media.exportError}</div>
                <button
                  onClick={() => (media.type === 'pdf' ? onReRenderPdf(media.id) : onReExportPpt(media.id))}
                  className="mt-1 rounded-md bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-950 hover:bg-white"
                >
                  Retry
                </button>
              </div>
            )}

            {media.slides && media.slides.length > 0 && (
              <div className="grid grid-cols-3 xl:grid-cols-4 gap-2">
                {media.slides.map((slide, idx) => {
                  const isActive = slide.index === activeSlideIndex;
                  const borderClass = isActive
                    ? isLiveTarget
                      ? 'border-red-500/80 ring-1 ring-red-500/40'
                      : 'border-emerald-500/80 ring-1 ring-emerald-500/40'
                    : 'border-white/[0.07] hover:border-white/25';

                  return (
                    <div
                      key={`${slide.index}-${slide.imagePath}`}
                      onClick={() => onSlideGoto(slide.index, deckTarget)}
                      className={`group relative flex flex-col overflow-hidden rounded-md border bg-[#0a0b0d] text-left transition cursor-pointer ${borderClass}`}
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
                          className={`absolute left-1 top-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            isActive
                              ? isLiveTarget
                                ? 'bg-red-600 text-white'
                                : 'bg-emerald-600 text-white'
                              : 'bg-black/80 text-zinc-300'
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
            <div className="max-h-20 shrink-0 overflow-y-auto border-t border-white/[0.06] bg-[#0a0b0d] px-3 py-2 text-[11px] text-zinc-400">
              <span className="mr-1.5 font-semibold text-zinc-200 uppercase">Notes:</span>
              {activeSlideObj.notes}
            </div>
          )}
        </div>
      )}

      {/* LIVE WINDOW CAPTURE INSPECTOR */}
      {media?.type === 'window-capture' && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="flex items-center gap-3 min-w-0">
              <AppWindow className="h-6 w-6 shrink-0 text-zinc-400" />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">{cue?.label ?? media.name}</div>
                <div className="truncate text-[11px] text-zinc-500">
                  Window: {media.windowTitle || 'Selected Window'}
                </div>
              </div>
            </div>
            <button
              onClick={() => onSwitchCaptureWindow(media.id)}
              className="shrink-0 whitespace-nowrap rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white transition"
            >
              Switch Window
            </button>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                <Crop className="h-3.5 w-3.5" />
                <span>Edge Crop</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    updateWindowCrop({ topPercent: 0, bottomPercent: 0, leftPercent: 0, rightPercent: 0 })
                  }
                  className="rounded-md border border-white/[0.08] bg-[#191c22] px-2 py-1 text-[10px] font-medium text-zinc-300 hover:bg-[#22262e]"
                >
                  Full (0%)
                </button>
                <button
                  onClick={() =>
                    updateWindowCrop({ topPercent: 11, bottomPercent: 0, leftPercent: 0, rightPercent: 0 })
                  }
                  className="rounded-md border border-white/[0.15] bg-white/[0.08] px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/[0.14]"
                >
                  Hide Chrome Bar (11%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[11px]">
              {(
                [
                  { key: 'topPercent', label: 'Top (Tabs / URL)' },
                  { key: 'bottomPercent', label: 'Bottom' },
                  { key: 'leftPercent', label: 'Left' },
                  { key: 'rightPercent', label: 'Right' },
                ] as const
              ).map((edge) => {
                const val = media.windowCrop?.[edge.key] ?? 0;
                return (
                  <label key={edge.key} className="block">
                    <div className="mb-1 flex justify-between text-zinc-400">
                      <span>{edge.label}</span>
                      <span className="font-mono text-zinc-200">{val}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      step={1}
                      value={val}
                      onChange={(e) => updateWindowCrop({ [edge.key]: Number(e.target.value) })}
                      className="w-full"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Display Fit
            </div>
            <div className="grid grid-cols-4 gap-1.5">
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
                  className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${
                    currentScaleOverride === opt.value
                      ? 'border-white/25 bg-white/[0.12] text-white'
                      : 'border-white/[0.06] bg-[#16191f] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BUILT-IN WEB URL INSPECTOR */}
      {media?.type === 'web-url' && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="flex items-center gap-3 min-w-0">
              <Globe className="h-6 w-6 shrink-0 text-zinc-400" />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">{cue?.label ?? media.name}</div>
                <div className="truncate font-mono text-[11px] text-zinc-400">{media.webUrl}</div>
              </div>
            </div>

            <button
              onClick={() => onOpenInteractiveBrowser(media.id, media.webUrl || urlDraft)}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white transition"
              title="Open in an interactive StageDesk browser window captured live to Display 2"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Interactive</span>
            </button>
          </div>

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
            className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-2"
          >
            <button
              type="button"
              disabled={!isLiveTarget}
              onClick={() => onWebNav({ action: 'back' })}
              className="rounded-md border border-white/[0.07] bg-[#181b21] p-1.5 text-zinc-300 hover:bg-[#22262e] disabled:opacity-30"
              title="Back"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!isLiveTarget}
              onClick={() => onWebNav({ action: 'forward' })}
              className="rounded-md border border-white/[0.07] bg-[#181b21] p-1.5 text-zinc-300 hover:bg-[#22262e] disabled:opacity-30"
              title="Forward"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!isLiveTarget}
              onClick={() => onWebNav({ action: 'reload' })}
              className="rounded-md border border-white/[0.07] bg-[#181b21] p-1.5 text-zinc-300 hover:bg-[#22262e] disabled:opacity-30"
              title="Reload"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <input
              type="text"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              className="flex-1 rounded-md border border-white/[0.08] bg-[#111317] px-2.5 py-1 font-mono text-xs text-white focus:border-white/30 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-950 hover:bg-white"
            >
              Go
            </button>
          </form>

          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-400">Page Zoom</span>
              <span className="font-mono text-zinc-200">{Math.round((media.webZoom ?? 1) * 100)}%</span>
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
              className="w-full"
            />
          </div>
        </div>
      )}

      {/* WEBCAM / LIVE CAMERA INSPECTOR */}
      {media?.type === 'webcam' && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="flex items-center gap-3 min-w-0">
              <Camera className="h-6 w-6 shrink-0 text-zinc-400" />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">{cue?.label ?? media.name}</div>
                <div className="truncate text-[11px] text-zinc-500">
                  Camera: {media.webcamLabel || 'Default Camera Input'}
                </div>
              </div>
            </div>
            <button
              onClick={onOpenWebcamPicker}
              className="shrink-0 whitespace-nowrap rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white transition"
            >
              Change Camera
            </button>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3 space-y-2.5">
            <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Camera Options
            </div>
            <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
              <span>Mirror Horizontally (Flip Left / Right)</span>
              <input
                type="checkbox"
                checked={Boolean(media.webcamMirrored)}
                onChange={(e) => {
                  updateMediaItem(media.id, { webcamMirrored: e.target.checked });
                  if (isLiveTarget) {
                    refreshActiveProgramLayer();
                    onSyncOutput();
                  }
                }}
                className="accent-zinc-200"
              />
            </label>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Display Fit
            </div>
            <div className="grid grid-cols-4 gap-1.5">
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
                  className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${
                    currentScaleOverride === opt.value
                      ? 'border-white/25 bg-white/[0.12] text-white'
                      : 'border-white/[0.06] bg-[#16191f] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SINGLE STILL IMAGE INSPECTOR */}
      {media?.type === 'image' && (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <div className="flex items-center gap-3 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <ImageIcon className="h-6 w-6 shrink-0 text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">{cue?.label ?? media.name}</div>
              <div className="truncate text-[11px] text-zinc-500">{media.filePath}</div>
            </div>
          </div>

          <div className="relative aspect-video max-h-52 w-full overflow-hidden rounded-lg border border-white/[0.07] bg-black">
            <img src={buildMediaUrl(media.filePath)} alt={media.name} className="h-full w-full object-contain" />
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Display Fit
            </div>
            <div className="grid grid-cols-4 gap-1.5">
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
                  className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${
                    currentScaleOverride === opt.value
                      ? 'border-white/25 bg-white/[0.12] text-white'
                      : 'border-white/[0.06] bg-[#16191f] text-zinc-400 hover:text-zinc-200'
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
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <div className="flex items-start gap-3 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <Film className="h-6 w-6 shrink-0 text-zinc-400 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">{cue?.label ?? media.name}</div>
              <div className="truncate text-[11px] text-zinc-500">{media.filePath}</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-mono text-zinc-400">
                <span className="rounded bg-white/[0.06] px-2 py-0.5">
                  {media.duration ? formatTimecode(media.duration) : 'Unknown'}
                </span>
                {media.width && media.height && (
                  <span className="rounded bg-white/[0.06] px-2 py-0.5">
                    {media.width} × {media.height}
                  </span>
                )}
              </div>
            </div>
          </div>

          {media.warning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-950/20 p-3 text-xs text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <span>{media.warning}</span>
            </div>
          )}

          {cue ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
                <div className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                  Display Fit
                </div>
                <div className="grid grid-cols-2 gap-1.5">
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
                      onClick={() => updateCueAndMaybeSync({ scaleMode: opt.value })}
                      className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${
                        cue.scaleMode === opt.value
                          ? 'border-white/25 bg-white/[0.12] text-white'
                          : 'border-white/[0.06] bg-[#16191f] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3 space-y-2.5">
                <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                  Playback
                </div>
                <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                  <span>Loop Continuously</span>
                  <input
                    type="checkbox"
                    checked={Boolean(cue.loop)}
                    onChange={(e) => updateCueAndMaybeSync({ loop: e.target.checked })}
                    className="accent-zinc-200"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                  <span>Auto-Play on Take</span>
                  <input
                    type="checkbox"
                    checked={cue.autoPlay !== false}
                    onChange={(e) => updateCueAndMaybeSync({ autoPlay: e.target.checked })}
                    className="accent-zinc-200"
                  />
                </label>

                <div className="pt-1">
                  <div className="mb-1 text-[11px] text-zinc-500">On Finish:</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { label: 'Hold', value: 'hold' },
                        { label: 'FTB', value: 'ftb' },
                        { label: 'Next', value: 'next' },
                      ] as Array<{ label: string; value: EndAction }>
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => updateCueAndMaybeSync({ endAction: opt.value })}
                        className={`rounded-md border py-1 text-[11px] font-medium ${
                          (cue.endAction ?? 'hold') === opt.value
                            ? 'border-white/25 bg-white/[0.12] text-white'
                            : 'border-white/[0.06] bg-[#16191f] text-zinc-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="col-span-2 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-400">Cue Volume Trim</span>
                  <span className="font-mono text-zinc-200">{Math.round((cue.volume ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={cue.volume ?? 1}
                  onChange={(e) => updateCueAndMaybeSync({ volume: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              {(() => {
                const totalDur = media.duration ?? 0;
                const trim = normalizeTrimRange(cue.trimStartSec, cue.trimEndSec, totalDur);
                const trimEndVal = trim.endSec ?? totalDur;
                const hasValidDur = totalDur > MIN_TRIM_SPAN_SEC;
                const startPct = hasValidDur ? (trim.startSec / totalDur) * 100 : 0;
                const endPct = hasValidDur ? (trimEndVal / totalDur) * 100 : 100;
                const playheadPct = hasValidDur
                  ? Math.max(0, Math.min(100, (previewTimeSec / totalDur) * 100))
                  : 0;

                const applyTrim = (nextStart: number, nextEnd: number, scrubToSec?: number) => {
                  if (!hasValidDur) return;
                  const cleanStart = Math.round(Math.max(0, Math.min(nextStart, totalDur - MIN_TRIM_SPAN_SEC)) * 10) / 10;
                  const cleanEnd = Math.round(Math.max(cleanStart + MIN_TRIM_SPAN_SEC, Math.min(totalDur, nextEnd)) * 10) / 10;
                  updateCueAndMaybeSync({
                    trimStartSec: cleanStart > 0.05 ? cleanStart : undefined,
                    trimEndSec: cleanEnd < totalDur - 0.05 ? cleanEnd : undefined,
                  });
                  if (!isLiveTarget && typeof scrubToSec === 'number') {
                    requestPreviewSeek(scrubToSec);
                  }
                };

                const startHandleDrag = (which: 'in' | 'out') => (downEv: React.PointerEvent<HTMLDivElement>) => {
                  if (!hasValidDur) return;
                  downEv.preventDefault();
                  downEv.stopPropagation();
                  const trackEl = downEv.currentTarget.parentElement;
                  if (!trackEl) return;
                  downEv.currentTarget.setPointerCapture(downEv.pointerId);

                  const updateFromPointer = (clientX: number) => {
                    const rect = trackEl.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
                    const sec = ratio * totalDur;
                    if (which === 'in') {
                      const clampedIn = Math.min(sec, trimEndVal - MIN_TRIM_SPAN_SEC);
                      applyTrim(clampedIn, trimEndVal, clampedIn);
                    } else {
                      const clampedOut = Math.max(sec, trim.startSec + MIN_TRIM_SPAN_SEC);
                      applyTrim(trim.startSec, clampedOut, clampedOut);
                    }
                  };

                  const onMove = (moveEv: PointerEvent) => updateFromPointer(moveEv.clientX);
                  const onUp = () => {
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                  };
                  window.addEventListener('pointermove', onMove);
                  window.addEventListener('pointerup', onUp);
                };

                const canSplit =
                  !isLiveTarget &&
                  hasValidDur &&
                  previewTimeSec > trim.startSec + MIN_TRIM_SPAN_SEC &&
                  previewTimeSec < trimEndVal - MIN_TRIM_SPAN_SEC;

                return (
                  <div className="col-span-2 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Scissors className="h-3.5 w-3.5 text-zinc-400" />
                        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                          Slice / Trim Clip
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
                          {trim.isTrimmed
                            ? `Slice ${formatTimecode(trim.durationSec)} / ${formatTimecode(totalDur)}`
                            : `Full · ${formatTimecode(totalDur)}`}
                        </span>
                        {trim.isTrimmed && (
                          <button
                            onClick={() => {
                              updateCueAndMaybeSync({ trimStartSec: undefined, trimEndSec: undefined });
                              if (!isLiveTarget) requestPreviewSeek(0);
                            }}
                            className="flex items-center gap-1 rounded border border-white/[0.08] bg-[#16191f] px-1.5 py-0.5 text-[10px] font-medium text-zinc-300 hover:text-white transition"
                            title="Reset clip back to full video duration"
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Dual-Handle Timeline Track */}
                    <div className="relative h-7 w-full rounded-md border border-white/[0.08] bg-[#16191f] select-none overflow-hidden">
                      {/* Left & Right Trimmed-Out Shading */}
                      <div
                        className="pointer-events-none absolute inset-y-0 left-0 bg-black/65"
                        style={{ width: `${startPct}%` }}
                      />
                      <div
                        className="pointer-events-none absolute inset-y-0 right-0 bg-black/65"
                        style={{ width: `${Math.max(0, 100 - endPct)}%` }}
                      />

                      {/* Highlighted Active Slice Bar */}
                      <div
                        className="pointer-events-none absolute inset-y-0 border-y border-white/40 bg-white/[0.14]"
                        style={{ left: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
                      />

                      {/* Preview Playhead Hairline */}
                      {!isLiveTarget && hasValidDur && (
                        <div
                          className="pointer-events-none absolute inset-y-0 w-[1.5px] bg-emerald-400/90"
                          style={{ left: `${playheadPct}%` }}
                        />
                      )}

                      {/* Left Handle (In) */}
                      <div
                        onPointerDown={startHandleDrag('in')}
                        className="absolute inset-y-0 z-10 flex w-3 -translate-x-1/2 cursor-ew-resize items-center justify-center group"
                        style={{ left: `${startPct}%` }}
                        title="Drag Start (In) frame"
                      >
                        <div className="h-5 w-1.5 rounded-sm bg-white shadow group-hover:scale-110 transition" />
                      </div>

                      {/* Right Handle (Out) */}
                      <div
                        onPointerDown={startHandleDrag('out')}
                        className="absolute inset-y-0 z-10 flex w-3 -translate-x-1/2 cursor-ew-resize items-center justify-center group"
                        style={{ left: `${endPct}%` }}
                        title="Drag End (Out) frame"
                      >
                        <div className="h-5 w-1.5 rounded-sm bg-white shadow group-hover:scale-110 transition" />
                      </div>
                    </div>

                    {/* Precision Nudge + Set In/Out + Split Cue Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1">
                        <span className="text-zinc-500 mr-0.5">In</span>
                        <button
                          onClick={() => applyTrim(trim.startSec - 0.5, trimEndVal, Math.max(0, trim.startSec - 0.5))}
                          disabled={!hasValidDur || trim.startSec <= 0}
                          className="rounded border border-white/[0.08] bg-[#16191f] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 hover:text-white disabled:opacity-35"
                        >
                          -0.5s
                        </button>
                        <span className="w-12 text-center font-mono text-zinc-100 tabular-nums">
                          {formatTimecodeTenths(trim.startSec)}
                        </span>
                        <button
                          onClick={() => applyTrim(trim.startSec + 0.5, trimEndVal, Math.min(trimEndVal - MIN_TRIM_SPAN_SEC, trim.startSec + 0.5))}
                          disabled={!hasValidDur || trim.startSec + MIN_TRIM_SPAN_SEC >= trimEndVal}
                          className="rounded border border-white/[0.08] bg-[#16191f] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 hover:text-white disabled:opacity-35"
                        >
                          +0.5s
                        </button>
                        <button
                          onClick={() => applyTrim(previewTimeSec, trimEndVal, previewTimeSec)}
                          disabled={isLiveTarget || !hasValidDur || previewTimeSec >= trimEndVal - MIN_TRIM_SPAN_SEC}
                          className="ml-1 rounded border border-white/[0.12] bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white disabled:opacity-35"
                          title="Set In point to current Preview playhead"
                        >
                          Set In
                        </button>
                      </div>

                      <button
                        onClick={() => {
                          const res = splitCue(cue.id, previewTimeSec);
                          if (res) {
                            showToast(`Split "${cue.label}" into Part 1 & Part 2 in Rundown`, 'success');
                          }
                        }}
                        disabled={!canSplit}
                        className="flex items-center gap-1 rounded-md border border-white/[0.12] bg-white/[0.08] px-2.5 py-1 text-[10px] font-semibold text-zinc-100 hover:bg-white/[0.16] disabled:opacity-35 transition"
                        title={
                          isLiveTarget
                            ? 'Switch inspector to Preview to split at playhead'
                            : 'Split this cue into 2 sequential Rundown cues at the Preview playhead'
                        }
                      >
                        <Scissors className="h-3 w-3" />
                        <span>Split at Playhead</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => applyTrim(trim.startSec, previewTimeSec, previewTimeSec)}
                          disabled={isLiveTarget || !hasValidDur || previewTimeSec <= trim.startSec + MIN_TRIM_SPAN_SEC}
                          className="mr-1 rounded border border-white/[0.12] bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-zinc-200 hover:bg-white/[0.14] hover:text-white disabled:opacity-35"
                          title="Set Out point to current Preview playhead"
                        >
                          Set Out
                        </button>
                        <button
                          onClick={() => applyTrim(trim.startSec, trimEndVal - 0.5, Math.max(trim.startSec + MIN_TRIM_SPAN_SEC, trimEndVal - 0.5))}
                          disabled={!hasValidDur || trimEndVal - MIN_TRIM_SPAN_SEC <= trim.startSec}
                          className="rounded border border-white/[0.08] bg-[#16191f] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 hover:text-white disabled:opacity-35"
                        >
                          -0.5s
                        </button>
                        <span className="w-12 text-center font-mono text-zinc-100 tabular-nums">
                          {formatTimecodeTenths(trimEndVal)}
                        </span>
                        <button
                          onClick={() => applyTrim(trim.startSec, trimEndVal + 0.5, Math.min(totalDur, trimEndVal + 0.5))}
                          disabled={!hasValidDur || trimEndVal >= totalDur}
                          className="rounded border border-white/[0.08] bg-[#16191f] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 hover:text-white disabled:opacity-35"
                        >
                          +0.5s
                        </button>
                        <span className="text-zinc-500 ml-0.5">Out</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
                <div className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                  Display Fit
                </div>
                <div className="grid grid-cols-4 gap-1.5">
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
                      className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${
                        currentScaleOverride === opt.value
                          ? 'border-white/25 bg-white/[0.12] text-white'
                          : 'border-white/[0.06] bg-[#16191f] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.06] bg-[#0c0d10] p-3 text-[11px] text-zinc-500">
                Add this AVP to the <strong className="text-zinc-300">Rundown</strong> for Clip Trimming / Slicing, Looping,
                End Actions, and Volume trim.
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
