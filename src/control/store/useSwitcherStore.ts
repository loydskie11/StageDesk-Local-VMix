import { create } from 'zustand';
import type {
  CueItem,
  DisplayInfo,
  LayerContent,
  LivePptStatus,
  MediaItem,
  MediaType,
  OutputConfig,
  OutputStateSnapshot,
  OutputTelemetry,
  ShowFileData,
  TransitionType,
} from '../../shared/types';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getFileBaseName(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

export function inferMediaType(filePath: string): MediaType | null {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return 'ppt';
  if (
    lower.endsWith('.mp4') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.mkv') ||
    lower.endsWith('.m4v')
  ) {
    return 'video';
  }
  return null;
}

export function getAdjacentSlidePaths(media: MediaItem, slideIndex: number): string[] {
  const slides = media.slides ?? [];
  if (slides.length === 0) return [];
  const targets = [slideIndex - 1, slideIndex + 1, slideIndex + 2];
  const paths: string[] = [];
  for (const idx of targets) {
    const found = slides.find((s) => s.index === idx);
    if (found) paths.push(found.imagePath);
  }
  return paths;
}

export function buildLayerContent(params: {
  media: MediaItem | undefined;
  cue?: CueItem;
  slideIndex: number;
  outputConfig: OutputConfig;
  autoPlayOnTake: boolean;
  livePpt: LivePptStatus;
}): LayerContent {
  const { media, cue, slideIndex, outputConfig, autoPlayOnTake, livePpt } = params;
  const scaleMode = cue?.scaleMode ?? outputConfig.scaleMode;

  if (!media) {
    return { kind: 'black', scaleMode };
  }

  if (media.type === 'video') {
    return {
      kind: 'video',
      mediaId: media.id,
      cueId: cue?.id,
      title: cue?.label ?? media.name,
      filePath: media.filePath,
      loop: cue?.loop ?? false,
      autoPlay: cue?.autoPlay ?? autoPlayOnTake,
      endAction: cue?.endAction ?? 'hold',
      cueVolume: cue?.volume ?? 1,
      scaleMode,
    };
  }

  // PowerPoint deck
  if (media.pptMode === 'live' && livePpt.running && livePpt.mediaId === media.id && livePpt.sourceId) {
    return {
      kind: 'ppt-live',
      mediaId: media.id,
      cueId: cue?.id,
      title: cue?.label ?? media.name,
      slideIndex: livePpt.currentSlide,
      slideCount: livePpt.totalSlides || media.slideCount || 0,
      liveSourceId: livePpt.sourceId,
      scaleMode,
    };
  }

  const slides = media.slides ?? [];
  const clampedIdx = Math.max(1, Math.min(slideIndex || media.lastSlideIndex || 1, Math.max(1, slides.length)));
  const slide = slides.find((s) => s.index === clampedIdx) ?? slides[0];

  return {
    kind: 'ppt-slide',
    mediaId: media.id,
    cueId: cue?.id,
    title: cue?.label ?? media.name,
    slideIndex: slide?.index ?? 1,
    slideCount: slides.length,
    slideImagePath: slide?.imagePath,
    preloadImagePaths: getAdjacentSlidePaths(media, slide?.index ?? 1),
    scaleMode,
  };
}

export interface SwitcherState {
  showName: string;
  showFilePath: string | null;
  mediaBin: MediaItem[];
  rundown: CueItem[];

  preview: {
    mediaId: string | null;
    cueId: string | null;
    slideIndex: number;
  };

  program: {
    activeLayer: 'A' | 'B';
    layerA: LayerContent;
    layerB: LayerContent;
    transitionType: TransitionType;
    transitionDurationMs: number;
    transitionToken: number;
    ftb: boolean;
    mediaId: string | null;
    cueId: string | null;
    slideIndex: number;
  };

  inspectorTarget: 'program' | 'preview';
  displays: DisplayInfo[];
  outputConfig: OutputConfig;
  telemetry: OutputTelemetry;
  livePpt: LivePptStatus;

  autoPlayOnTake: boolean;
  autoAdvancePreview: boolean;
  directLiveSlideNav: boolean;

  toast: { text: string; tone: 'info' | 'success' | 'warn' | 'error' } | null;

  // Actions
  setShowName: (name: string) => void;
  setShowFilePath: (path: string | null) => void;
  setInspectorTarget: (target: 'program' | 'preview') => void;
  setDisplays: (displays: DisplayInfo[]) => void;
  setOutputConfig: (partial: Partial<OutputConfig>) => void;
  setTelemetry: (telemetry: OutputTelemetry) => void;
  setLivePpt: (status: LivePptStatus) => void;
  setTransitionDurationMs: (ms: number) => void;
  setAutoPlayOnTake: (val: boolean) => void;
  setAutoAdvancePreview: (val: boolean) => void;
  setDirectLiveSlideNav: (val: boolean) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'warn' | 'error') => void;
  clearToast: () => void;

  // Media Bin
  addMediaFiles: (paths: string[]) => MediaItem[];
  updateMediaItem: (id: string, patch: Partial<MediaItem>) => void;
  removeMediaItem: (id: string) => void;

  // Rundown
  addCueFromMedia: (mediaId: string) => CueItem | null;
  addHeaderCue: (label: string) => CueItem;
  updateCue: (cueId: string, patch: Partial<CueItem>) => void;
  removeCue: (cueId: string) => void;
  reorderCue: (fromIndex: number, toIndex: number) => void;

  // Preview / Program Switching
  loadPreviewFromMedia: (mediaId: string, slideIndex?: number) => void;
  loadPreviewFromCue: (cueId: string) => void;
  setPreviewSlide: (slideIndex: number) => void;
  cueNextInRundown: () => CueItem | null;
  take: (transition: TransitionType) => OutputStateSnapshot;
  clearProgramToBlack: (transition: TransitionType) => OutputStateSnapshot;
  toggleFtb: () => OutputStateSnapshot;
  setFtb: (val: boolean) => OutputStateSnapshot;
  gotoProgramSlide: (slideIndex: number) => {
    slideIndex: number;
    slideImagePath?: string;
    preloadImagePaths?: string[];
  } | null;
  stepProgramSlide: (delta: 1 | -1) => {
    slideIndex: number;
    slideImagePath?: string;
    preloadImagePaths?: string[];
  } | null;
  refreshActiveProgramLayer: () => OutputStateSnapshot;

  // Snapshot & Show File
  getOutputSnapshot: () => OutputStateSnapshot;
  buildShowFileData: () => ShowFileData;
  loadShowFileData: (data: ShowFileData, filePath: string | null) => void;
  resetShow: () => void;
}

const DEFAULT_OUTPUT_CONFIG: OutputConfig = {
  targetDisplayId: null,
  windowedTestMode: false,
  isLive: false,
  scaleMode: 'contain',
  mappingMode: 'full',
  customRect: { x: 0, y: 0, width: 1920, height: 1080 },
  showTestPattern: false,
  audioDeviceId: 'default',
  masterVolume: 1,
  masterMuted: false,
};

const BLACK_LAYER: LayerContent = { kind: 'black', scaleMode: 'contain' };

const DEFAULT_TELEMETRY: OutputTelemetry = {
  currentTime: 0,
  duration: 0,
  paused: true,
  ended: false,
  activeKind: 'black',
};

const DEFAULT_LIVE_PPT: LivePptStatus = {
  running: false,
  mediaId: null,
  filePath: null,
  sourceId: null,
  currentSlide: 1,
  totalSlides: 0,
};

function makeSnapshot(state: SwitcherState): OutputStateSnapshot {
  return {
    activeLayer: state.program.activeLayer,
    layerA: state.program.layerA,
    layerB: state.program.layerB,
    transitionType: state.program.transitionType,
    transitionDurationMs: state.program.transitionDurationMs,
    transitionToken: state.program.transitionToken,
    ftb: state.program.ftb,
    outputConfig: state.outputConfig,
  };
}

export const useSwitcherStore = create<SwitcherState>((set, get) => ({
  showName: 'Untitled School Event',
  showFilePath: null,
  mediaBin: [],
  rundown: [],

  preview: {
    mediaId: null,
    cueId: null,
    slideIndex: 1,
  },

  program: {
    activeLayer: 'A',
    layerA: { ...BLACK_LAYER },
    layerB: { ...BLACK_LAYER },
    transitionType: 'fade',
    transitionDurationMs: 500,
    transitionToken: 0,
    ftb: false,
    mediaId: null,
    cueId: null,
    slideIndex: 1,
  },

  inspectorTarget: 'preview',
  displays: [],
  outputConfig: { ...DEFAULT_OUTPUT_CONFIG },
  telemetry: { ...DEFAULT_TELEMETRY },
  livePpt: { ...DEFAULT_LIVE_PPT },

  autoPlayOnTake: true,
  autoAdvancePreview: true,
  directLiveSlideNav: true,

  toast: null,

  setShowName: (showName) => set({ showName }),
  setShowFilePath: (showFilePath) => set({ showFilePath }),
  setInspectorTarget: (inspectorTarget) => set({ inspectorTarget }),

  setDisplays: (displays) =>
    set((state) => {
      const hasCurrent = displays.some((d) => d.id === state.outputConfig.targetDisplayId);
      const preferred =
        displays.find((d) => !d.isPrimary) ?? displays.find((d) => d.isPrimary) ?? displays[0] ?? null;
      return {
        displays,
        outputConfig: hasCurrent
          ? state.outputConfig
          : { ...state.outputConfig, targetDisplayId: preferred ? preferred.id : null },
      };
    }),

  setOutputConfig: (partial) =>
    set((state) => {
      const nextConfig = { ...state.outputConfig, ...partial };
      // If global scaleMode changed and active layer has no cue override, keep active layer synced
      const activeKey = state.program.activeLayer === 'A' ? 'layerA' : 'layerB';
      const activeCue = state.rundown.find((c) => c.id === state.program.cueId);
      const nextActiveLayer =
        partial.scaleMode && !activeCue?.scaleMode
          ? { ...state.program[activeKey], scaleMode: partial.scaleMode }
          : state.program[activeKey];
      return {
        outputConfig: nextConfig,
        program: {
          ...state.program,
          [activeKey]: nextActiveLayer,
        },
      };
    }),

  setTelemetry: (telemetry) => set({ telemetry }),

  setLivePpt: (livePpt) =>
    set((state) => {
      // Update lastSlideIndex on the live PPT media item
      const mediaBin = livePpt.mediaId
        ? state.mediaBin.map((m) =>
            m.id === livePpt.mediaId
              ? { ...m, lastSlideIndex: livePpt.currentSlide, slideCount: livePpt.totalSlides || m.slideCount }
              : m
          )
        : state.mediaBin;
      const isProgramLivePpt = state.program.mediaId === livePpt.mediaId && livePpt.running;
      return {
        livePpt,
        mediaBin,
        program: isProgramLivePpt
          ? { ...state.program, slideIndex: livePpt.currentSlide }
          : state.program,
      };
    }),

  setTransitionDurationMs: (transitionDurationMs) =>
    set((state) => ({ program: { ...state.program, transitionDurationMs } })),
  setAutoPlayOnTake: (autoPlayOnTake) => set({ autoPlayOnTake }),
  setAutoAdvancePreview: (autoAdvancePreview) => set({ autoAdvancePreview }),
  setDirectLiveSlideNav: (directLiveSlideNav) => set({ directLiveSlideNav }),
  showToast: (text, tone = 'info') => set({ toast: { text, tone } }),
  clearToast: () => set({ toast: null }),

  addMediaFiles: (paths) => {
    const existing = get().mediaBin;
    const added: MediaItem[] = [];
    for (const filePath of paths) {
      const type = inferMediaType(filePath);
      if (!type) continue;
      // Avoid duplicate identical paths in Media Bin (both existing and within this batch)
      if (
        existing.some((m) => m.filePath.toLowerCase() === filePath.toLowerCase()) ||
        added.some((m) => m.filePath.toLowerCase() === filePath.toLowerCase())
      ) {
        continue;
      }
      const item: MediaItem = {
        id: makeId(type),
        name: getFileBaseName(filePath),
        filePath,
        type,
        addedAt: Date.now(),
        ...(type === 'ppt'
          ? {
              pptMode: 'slides',
              lastSlideIndex: 1,
              exportStatus: 'idle',
              slides: [],
              slideCount: 0,
            }
          : {
              playable: true,
            }),
      };
      added.push(item);
    }

    if (added.length > 0) {
      set((state) => ({
        mediaBin: [...state.mediaBin, ...added],
      }));
    }
    return added;
  },

  updateMediaItem: (id, patch) =>
    set((state) => ({
      mediaBin: state.mediaBin.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    })),

  removeMediaItem: (id) =>
    set((state) => ({
      mediaBin: state.mediaBin.filter((m) => m.id !== id),
      rundown: state.rundown.filter((c) => c.mediaId !== id),
      preview: state.preview.mediaId === id ? { mediaId: null, cueId: null, slideIndex: 1 } : state.preview,
    })),

  addCueFromMedia: (mediaId) => {
    const media = get().mediaBin.find((m) => m.id === mediaId);
    if (!media) return null;
    const cue: CueItem = {
      id: makeId('cue'),
      kind: 'media',
      label: media.name.replace(/\.[^.]+$/, ''),
      mediaId: media.id,
      loop: false,
      autoPlay: true,
      endAction: 'hold',
      volume: 1,
    };
    set((state) => ({ rundown: [...state.rundown, cue] }));
    return cue;
  },

  addHeaderCue: (label) => {
    const cue: CueItem = {
      id: makeId('hdr'),
      kind: 'header',
      label: label.trim() || 'SECTION HEADER',
    };
    set((state) => ({ rundown: [...state.rundown, cue] }));
    return cue;
  },

  updateCue: (cueId, patch) =>
    set((state) => ({
      rundown: state.rundown.map((c) => (c.id === cueId ? { ...c, ...patch } : c)),
    })),

  removeCue: (cueId) =>
    set((state) => ({
      rundown: state.rundown.filter((c) => c.id !== cueId),
      preview: state.preview.cueId === cueId ? { ...state.preview, cueId: null } : state.preview,
    })),

  reorderCue: (fromIndex, toIndex) =>
    set((state) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.rundown.length ||
        toIndex >= state.rundown.length
      ) {
        return state;
      }
      const next = [...state.rundown];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { rundown: next };
    }),

  loadPreviewFromMedia: (mediaId, slideIndex) => {
    const media = get().mediaBin.find((m) => m.id === mediaId);
    if (!media) return;
    const targetSlide = slideIndex ?? media.lastSlideIndex ?? 1;
    set({
      preview: { mediaId: media.id, cueId: null, slideIndex: targetSlide },
      inspectorTarget: 'preview',
    });
  },

  loadPreviewFromCue: (cueId) => {
    const cue = get().rundown.find((c) => c.id === cueId);
    if (!cue || cue.kind !== 'media' || !cue.mediaId) return;
    const media = get().mediaBin.find((m) => m.id === cue.mediaId);
    if (!media) return;
    const targetSlide = cue.startSlide ?? media.lastSlideIndex ?? 1;
    set({
      preview: { mediaId: media.id, cueId: cue.id, slideIndex: targetSlide },
      inspectorTarget: 'preview',
    });
  },

  setPreviewSlide: (slideIndex) =>
    set((state) => {
      const media = state.mediaBin.find((m) => m.id === state.preview.mediaId);
      const maxSlides = Math.max(1, media?.slides?.length || media?.slideCount || 1);
      const clamped = Math.max(1, Math.min(slideIndex, maxSlides));
      return {
        preview: { ...state.preview, slideIndex: clamped },
        mediaBin: media
          ? state.mediaBin.map((m) => (m.id === media.id ? { ...m, lastSlideIndex: clamped } : m))
          : state.mediaBin,
      };
    }),

  cueNextInRundown: () => {
    const state = get();
    const mediaCues = state.rundown.filter((c) => c.kind === 'media' && c.mediaId);
    if (mediaCues.length === 0) return null;

    const anchorCueId = state.preview.cueId ?? state.program.cueId;
    const currentIdx = anchorCueId ? mediaCues.findIndex((c) => c.id === anchorCueId) : -1;
    const nextCue = mediaCues[(currentIdx + 1) % mediaCues.length];
    if (nextCue) {
      get().loadPreviewFromCue(nextCue.id);
    }
    return nextCue ?? null;
  },

  take: (transition) => {
    const state = get();
    const previewMedia = state.mediaBin.find((m) => m.id === state.preview.mediaId);
    const previewCue = state.rundown.find((c) => c.id === state.preview.cueId);

    const nextActiveLayer: 'A' | 'B' = state.program.activeLayer === 'A' ? 'B' : 'A';
    const nextContent = buildLayerContent({
      media: previewMedia,
      cue: previewCue,
      slideIndex: state.preview.slideIndex,
      outputConfig: state.outputConfig,
      autoPlayOnTake: state.autoPlayOnTake,
      livePpt: state.livePpt,
    });

    // Preserve lastSlideIndex for outgoing PPT AND incoming PPT
    const updatedMediaBin = state.mediaBin.map((m) => {
      if (m.id === state.program.mediaId && m.type === 'ppt') {
        return { ...m, lastSlideIndex: state.program.slideIndex };
      }
      if (m.id === previewMedia?.id && m.type === 'ppt') {
        return { ...m, lastSlideIndex: nextContent.slideIndex ?? state.preview.slideIndex };
      }
      return m;
    });

    // Optional Auto-Advance Preview to the next Rundown cue after taking a Rundown cue
    let nextPreview = state.preview;
    if (state.autoAdvancePreview && previewCue) {
      const idx = state.rundown.findIndex((c) => c.id === previewCue.id);
      const nextCue = state.rundown.slice(idx + 1).find((c) => c.kind === 'media' && c.mediaId);
      if (nextCue && nextCue.mediaId) {
        const nextMedia = updatedMediaBin.find((m) => m.id === nextCue.mediaId);
        nextPreview = {
          mediaId: nextCue.mediaId,
          cueId: nextCue.id,
          slideIndex: nextCue.startSlide ?? nextMedia?.lastSlideIndex ?? 1,
        };
      }
    }

    set({
      mediaBin: updatedMediaBin,
      preview: nextPreview,
      inspectorTarget: 'program',
      program: {
        ...state.program,
        activeLayer: nextActiveLayer,
        layerA: nextActiveLayer === 'A' ? nextContent : state.program.layerA,
        layerB: nextActiveLayer === 'B' ? nextContent : state.program.layerB,
        transitionType: transition,
        transitionToken: state.program.transitionToken + 1,
        ftb: false, // Taking a new source automatically lifts FTB
        mediaId: previewMedia?.id ?? null,
        cueId: previewCue?.id ?? null,
        slideIndex: nextContent.slideIndex ?? 1,
      },
    });

    return makeSnapshot(get());
  },

  clearProgramToBlack: (transition) => {
    const state = get();
    const nextActiveLayer: 'A' | 'B' = state.program.activeLayer === 'A' ? 'B' : 'A';
    const black: LayerContent = { kind: 'black', scaleMode: state.outputConfig.scaleMode };
    set({
      program: {
        ...state.program,
        activeLayer: nextActiveLayer,
        layerA: nextActiveLayer === 'A' ? black : state.program.layerA,
        layerB: nextActiveLayer === 'B' ? black : state.program.layerB,
        transitionType: transition,
        transitionToken: state.program.transitionToken + 1,
        mediaId: null,
        cueId: null,
        slideIndex: 1,
      },
    });
    return makeSnapshot(get());
  },

  toggleFtb: () => {
    const next = !get().program.ftb;
    return get().setFtb(next);
  },

  setFtb: (val) => {
    set((state) => ({ program: { ...state.program, ftb: val } }));
    return makeSnapshot(get());
  },

  gotoProgramSlide: (slideIndex) => {
    const state = get();
    const media = state.mediaBin.find((m) => m.id === state.program.mediaId);
    if (!media || media.type !== 'ppt') return null;

    const slides = media.slides ?? [];
    if (slides.length === 0) return null;

    const clamped = Math.max(1, Math.min(slideIndex, slides.length));
    const slide = slides.find((s) => s.index === clamped) ?? slides[0];
    if (!slide) return null;

    const preloadImagePaths = getAdjacentSlidePaths(media, clamped);
    const activeKey = state.program.activeLayer === 'A' ? 'layerA' : 'layerB';
    const activeLayer = state.program[activeKey];

    set({
      mediaBin: state.mediaBin.map((m) => (m.id === media.id ? { ...m, lastSlideIndex: clamped } : m)),
      program: {
        ...state.program,
        slideIndex: clamped,
        [activeKey]:
          activeLayer.kind === 'ppt-slide'
            ? {
                ...activeLayer,
                slideIndex: clamped,
                slideImagePath: slide.imagePath,
                preloadImagePaths,
              }
            : activeLayer,
      },
    });

    return {
      slideIndex: clamped,
      slideImagePath: slide.imagePath,
      preloadImagePaths,
    };
  },

  stepProgramSlide: (delta) => {
    const current = get().program.slideIndex;
    return get().gotoProgramSlide(current + delta);
  },

  refreshActiveProgramLayer: () => {
    const state = get();
    const media = state.mediaBin.find((m) => m.id === state.program.mediaId);
    const cue = state.rundown.find((c) => c.id === state.program.cueId);
    const activeKey = state.program.activeLayer === 'A' ? 'layerA' : 'layerB';
    const rebuilt = buildLayerContent({
      media,
      cue,
      slideIndex: state.program.slideIndex,
      outputConfig: state.outputConfig,
      autoPlayOnTake: state.autoPlayOnTake,
      livePpt: state.livePpt,
    });
    set({
      program: {
        ...state.program,
        [activeKey]: rebuilt,
      },
    });
    return makeSnapshot(get());
  },

  getOutputSnapshot: () => makeSnapshot(get()),

  buildShowFileData: () => {
    const state = get();
    const { isLive: _ignored, ...persistedOutput } = state.outputConfig;
    return {
      version: 1,
      name: state.showName,
      savedAt: new Date().toISOString(),
      mediaBin: state.mediaBin.map((m) => ({
        ...m,
        exportStatus: m.type === 'ppt' ? (m.slides && m.slides.length > 0 ? 'ready' : 'idle') : undefined,
        exportProgress: undefined,
      })),
      rundown: state.rundown,
      outputConfig: persistedOutput,
      transitionDurationMs: state.program.transitionDurationMs,
      autoPlayOnTake: state.autoPlayOnTake,
      autoAdvancePreview: state.autoAdvancePreview,
      directLiveSlideNav: state.directLiveSlideNav,
    };
  },

  loadShowFileData: (data, filePath) => {
    set((state) => ({
      showName: data.name || 'Loaded Show',
      showFilePath: filePath,
      mediaBin: data.mediaBin ?? [],
      rundown: data.rundown ?? [],
      outputConfig: {
        ...state.outputConfig,
        ...data.outputConfig,
        isLive: state.outputConfig.isLive,
      },
      program: {
        ...state.program,
        transitionDurationMs: data.transitionDurationMs ?? 500,
      },
      autoPlayOnTake: data.autoPlayOnTake ?? true,
      autoAdvancePreview: data.autoAdvancePreview ?? true,
      directLiveSlideNav: data.directLiveSlideNav ?? true,
      preview: { mediaId: null, cueId: null, slideIndex: 1 },
    }));
  },

  resetShow: () =>
    set((state) => ({
      showName: 'Untitled School Event',
      showFilePath: null,
      mediaBin: [],
      rundown: [],
      preview: { mediaId: null, cueId: null, slideIndex: 1 },
      program: {
        ...state.program,
        activeLayer: 'A',
        layerA: { ...BLACK_LAYER, scaleMode: state.outputConfig.scaleMode },
        layerB: { ...BLACK_LAYER, scaleMode: state.outputConfig.scaleMode },
        transitionToken: state.program.transitionToken + 1,
        ftb: false,
        mediaId: null,
        cueId: null,
        slideIndex: 1,
      },
    })),
}));
