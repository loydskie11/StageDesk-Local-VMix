import React from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Film,
  Layers,
  Play,
  Presentation,
  RefreshCw,
  Square,
  Sparkles,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';
import { buildMediaUrl, formatTimecode } from '../../shared/mapping';
import type { EndAction, ScaleMode } from '../../shared/types';

interface ActiveDeckInspectorProps {
  onSlideStep: (delta: 1 | -1, target: 'program' | 'preview') => void;
  onSlideGoto: (slideIndex: number, target: 'program' | 'preview') => void;
  onReExportPpt: (mediaId: string) => void;
  onStartLivePpt: (mediaId: string) => void;
  onStopLivePpt: () => void;
  onSyncOutput: () => void;
}

export const ActiveDeckInspector: React.FC<ActiveDeckInspectorProps> = ({
  onSlideStep,
  onSlideGoto,
  onReExportPpt,
  onStartLivePpt,
  onStopLivePpt,
  onSyncOutput,
}) => {
  const inspectorTarget = useSwitcherStore((s) => s.inspectorTarget);
  const setInspectorTarget = useSwitcherStore((s) => s.setInspectorTarget);
  const mediaBin = useSwitcherStore((s) => s.mediaBin);
  const rundown = useSwitcherStore((s) => s.rundown);
  const preview = useSwitcherStore((s) => s.preview);
  const program = useSwitcherStore((s) => s.program);
  const livePpt = useSwitcherStore((s) => s.livePpt);
  const updateMediaItem = useSwitcherStore((s) => s.updateMediaItem);
  const updateCue = useSwitcherStore((s) => s.updateCue);
  const refreshActiveProgramLayer = useSwitcherStore((s) => s.refreshActiveProgramLayer);

  const targetMediaId = inspectorTarget === 'program' ? program.mediaId : preview.mediaId;
  const targetCueId = inspectorTarget === 'program' ? program.cueId : preview.cueId;
  const media = mediaBin.find((m) => m.id === targetMediaId);
  const cue = rundown.find((c) => c.id === targetCueId);

  const isLiveTarget = inspectorTarget === 'program';
  const activeSlideIndex = isLiveTarget ? program.slideIndex : preview.slideIndex;
  const isThisDeckLiveAnimated =
    media?.type === 'ppt' && livePpt.running && livePpt.mediaId === media.id;

  const activeSlideObj = media?.slides?.find((s) => s.index === activeSlideIndex);

  const updateCueAndMaybeSync = (patch: Parameters<typeof updateCue>[1]) => {
    if (!cue) return;
    updateCue(cue.id, patch);
    if (isLiveTarget) {
      refreshActiveProgramLayer();
      onSyncOutput();
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/80">
      {/* Header with Program / Preview Switcher */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold tracking-wider text-zinc-200 uppercase">Deck Control</h2>
          <div className="flex rounded-md border border-zinc-800 bg-zinc-950 p-0.5 text-[11px]">
            <button
              onClick={() => setInspectorTarget('program')}
              className={`rounded px-2 py-0.5 font-semibold transition ${
                isLiveTarget ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              PROGRAM
            </button>
            <button
              onClick={() => setInspectorTarget('preview')}
              className={`rounded px-2 py-0.5 font-semibold transition ${
                !isLiveTarget ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              PREVIEW
            </button>
          </div>
        </div>

        {media && (
          <span className="truncate max-w-60 text-xs text-zinc-400" title={media.filePath}>
            {cue?.label ?? media.name}
          </span>
        )}
      </div>

      {/* Empty State */}
      {!media && (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-zinc-500">
          <Layers className="h-8 w-8 opacity-30 mb-2" />
          <p className="text-xs font-medium text-zinc-400">
            No {isLiveTarget ? 'Program' : 'Preview'} media selected
          </p>
          <p className="mt-1 text-[11px] max-w-xs">
            Select a PowerPoint deck to browse slides or launch Live Animated Mode, or select an AVP video to configure
            looping, scaling, and end actions.
          </p>
        </div>
      )}

      {/* POWERPOINT DECK INSPECTOR */}
      {media?.type === 'ppt' && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* PPT Mode & Navigation Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/70 px-3 py-2">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1.5">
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
                title="Re-export slides via PowerPoint (use if you edited the .pptx file)"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${media.exportStatus === 'exporting' ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Big Slide Step Controls */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onSlideStep(-1, inspectorTarget)}
                className="flex items-center gap-1 rounded bg-zinc-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-700 active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{media.pptMode === 'live' ? 'PREV STEP' : 'PREV'}</span>
              </button>
              <span className="min-w-16 text-center font-mono text-xs font-bold text-zinc-200">
                {activeSlideIndex} / {media.slideCount || media.slides?.length || 0}
              </span>
              <button
                onClick={() => onSlideStep(1, inspectorTarget)}
                className={`flex items-center gap-1 rounded px-3 py-1.5 text-xs font-bold text-white active:scale-95 ${
                  isLiveTarget ? 'bg-red-600 hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <span>{media.pptMode === 'live' ? 'NEXT STEP' : 'NEXT'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Live Mode Status Notice */}
          {media.pptMode === 'live' && (
            <div className="flex items-center justify-between border-b border-amber-500/20 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200">
              <span>
                {isThisDeckLiveAnimated
                  ? 'Live PowerPoint active — NEXT STEP triggers animations, builds, and slide transitions.'
                  : livePpt.error || 'Click "Launch Live" to open PowerPoint in windowed capture mode.'}
              </span>
            </div>
          )}

          {/* Slide Thumbnail Grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {media.exportStatus === 'exporting' && (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-300">
                <Presentation className="h-8 w-8 text-amber-400 animate-pulse" />
                <div className="text-xs font-semibold">
                  Rendering slides with Microsoft PowerPoint ({media.exportProgress?.current ?? 0}/
                  {media.exportProgress?.total ?? '?'})...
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
                <div className="text-xs font-semibold text-red-200">PowerPoint Export Failed</div>
                <div className="text-[11px] text-red-300/90 max-w-md">{media.exportError}</div>
                <button
                  onClick={() => onReExportPpt(media.id)}
                  className="mt-1 rounded bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-500"
                >
                  Retry Export
                </button>
              </div>
            )}

            {media.slides && media.slides.length > 0 && (
              <div className="grid grid-cols-3 xl:grid-cols-4 gap-2.5">
                {media.slides.map((slide) => {
                  const isActive = slide.index === activeSlideIndex;
                  const borderClass = isActive
                    ? isLiveTarget
                      ? 'border-red-500 ring-2 ring-red-500/50'
                      : 'border-emerald-500 ring-2 ring-emerald-500/50'
                    : 'border-zinc-800 hover:border-zinc-600';

                  return (
                    <button
                      key={slide.index}
                      onClick={() => onSlideGoto(slide.index, inspectorTarget)}
                      className={`group flex flex-col overflow-hidden rounded-md border bg-zinc-950 text-left transition ${borderClass}`}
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
                      </div>
                      <div className="truncate px-1.5 py-1 text-[10px] text-zinc-400 group-hover:text-zinc-200">
                        {slide.title || `Slide ${slide.index}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Speaker Notes Footer */}
          {activeSlideObj?.notes && (
            <div className="max-h-20 shrink-0 overflow-y-auto border-t border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px] text-zinc-300">
              <span className="mr-1.5 font-bold text-amber-400 uppercase">Notes:</span>
              {activeSlideObj.notes}
            </div>
          )}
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
              {/* Scaling Override */}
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

              {/* Playback Behavior */}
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

              {/* Cue Volume Trim */}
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
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-400">
              This AVP was loaded directly from the Media Bin. Add it to the <strong className="text-zinc-200">Event Rundown</strong>{' '}
              to configure per-cue Looping, End Actions, Scaling overrides, and Volume trim.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
