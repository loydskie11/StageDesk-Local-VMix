import { create } from 'zustand';
import { computeTimerRemainingSec } from '../../output/OverlayLayer';
import { normalizeTrimRange } from '../../shared/mapping';
import type {
  AudioTrack,
  BgmState,
  BgmTelemetry,
  CueItem,
  CustomImageOverlay,
  DisplayInfo,
  DisplayTopologyStatus,
  LayerContent,
  LivePptStatus,
  LogoOverlayConfig,
  LowerThirdPreset,
  MediaItem,
  MediaType,
  OutputConfig,
  OutputStateSnapshot,
  OutputTelemetry,
  OverlayState,
  ShowFileData,
  SlideInfo,
  StandbyConfig,
  TimerOverlayConfig,
  TransitionType,
  WindowCropConfig,
} from '../../shared/types';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getFileBaseName(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

export function normalizeWebUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://example.com';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function inferMediaType(filePath: string): MediaType | null {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return 'ppt';
  if (lower.endsWith('.pdf')) return 'pdf';
  if (
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.gif')
  ) {
    return 'image';
  }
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

export function isAudioFile(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return (
    lower.endsWith('.mp3') ||
    lower.endsWith('.wav') ||
    lower.endsWith('.m4a') ||
    lower.endsWith('.ogg') ||
    lower.endsWith('.flac') ||
    lower.endsWith('.aac')
  );
}

export function isSlideDeckType(type: MediaType | undefined): boolean {
  return type === 'ppt' || type === 'pdf' || type === 'slideshow';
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
  const scaleMode = cue?.scaleMode ?? media?.scaleMode ?? outputConfig.scaleMode;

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
      trimStartSec: cue?.trimStartSec,
      trimEndSec: cue?.trimEndSec,
      scaleMode,
    };
  }

  if (media.type === 'image') {
    return {
      kind: 'image',
      mediaId: media.id,
      cueId: cue?.id,
      title: cue?.label ?? media.name,
      filePath: media.filePath,
      scaleMode,
    };
  }

  if (media.type === 'window-capture') {
    return {
      kind: 'window-capture',
      mediaId: media.id,
      cueId: cue?.id,
      title: cue?.label ?? media.name,
      liveSourceId: media.windowSourceId,
      windowCrop: media.windowCrop ?? { topPercent: 0, bottomPercent: 0, leftPercent: 0, rightPercent: 0 },
      scaleMode,
    };
  }

  if (media.type === 'web-url') {
    return {
      kind: 'web-url',
      mediaId: media.id,
      cueId: cue?.id,
      title: cue?.label ?? media.name,
      webUrl: media.webUrl,
      webZoom: media.webZoom ?? 1,
      scaleMode,
    };
  }

  if (media.type === 'webcam') {
    return {
      kind: 'webcam',
      mediaId: media.id,
      cueId: cue?.id,
      title: cue?.label ?? media.name,
      webcamDeviceId: media.webcamDeviceId,
      webcamMirrored: Boolean(media.webcamMirrored),
      scaleMode,
    };
  }

  // PowerPoint Live Animated Mode
  if (
    media.type === 'ppt' &&
    media.pptMode === 'live' &&
    livePpt.running &&
    livePpt.mediaId === media.id &&
    livePpt.sourceId
  ) {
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

  // Exported PPT slides, PDF pages, or Multi-Image Slideshows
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

export type InspectorTab = 'program' | 'preview' | 'overlays' | 'bgm';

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
  previewTimeSec: number;
  previewSeekRequest: { time: number; token: number } | null;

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

  inspectorTarget: InspectorTab;
  displays: DisplayInfo[];
  physicalMonitorCount: number;
  likelyDuplicateMode: boolean;

  outputConfig: OutputConfig;
  overlays: OverlayState;
  bgm: BgmState;
  bgmTelemetry: BgmTelemetry;
  telemetry: OutputTelemetry;
  livePpt: LivePptStatus;

  autoPlayOnTake: boolean;
  autoAdvancePreview: boolean;
  directLiveSlideNav: boolean;

  toast: { text: string; tone: 'info' | 'success' | 'warn' | 'error' } | null;

  // Core Setters
  setShowName: (name: string) => void;
  setShowFilePath: (path: string | null) => void;
  setInspectorTarget: (target: InspectorTab) => void;
  setDisplays: (displays: DisplayInfo[]) => void;
  setDisplayTopology: (topology: DisplayTopologyStatus) => void;
  setOutputConfig: (partial: Partial<OutputConfig>) => void;
  setTelemetry: (telemetry: OutputTelemetry) => void;
  setBgmTelemetry: (telemetry: BgmTelemetry) => void;
  setLivePpt: (status: LivePptStatus) => void;
  setTransitionDurationMs: (ms: number) => void;
  setPreviewTimeSec: (sec: number) => void;
  requestPreviewSeek: (time: number) => void;
  setAutoPlayOnTake: (val: boolean) => void;
  setAutoAdvancePreview: (val: boolean) => void;
  setDirectLiveSlideNav: (val: boolean) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'warn' | 'error') => void;
  clearToast: () => void;

  // Media Bin (AVP, PPT, PDF, Image, Slideshow, Window Capture, Web URL)
  addMediaFiles: (paths: string[]) => MediaItem[];
  createImageSlideshow: (name: string, imagePaths: string[]) => MediaItem | null;
  addImagesToSlideshow: (mediaId: string, imagePaths: string[]) => void;
  reorderSlideshowSlide: (mediaId: string, fromIndex: number, toIndex: number) => void;
  removeSlideshowSlide: (mediaId: string, slideIndex: number) => void;
  addWindowCaptureMedia: (params: {
    name: string;
    sourceId: string;
    windowTitle: string;
    crop?: WindowCropConfig;
  }) => MediaItem;
  addWebUrlMedia: (params: { name: string; url: string }) => MediaItem;
  addWebcamMedia: (params: { name: string; deviceId: string; label: string; mirrored?: boolean }) => MediaItem;
  updateMediaItem: (id: string, patch: Partial<MediaItem>) => void;
  removeMediaItem: (id: string) => void;

  // Rundown
  addCueFromMedia: (mediaId: string) => CueItem | null;
  addHeaderCue: (label: string) => CueItem;
  updateCue: (cueId: string, patch: Partial<CueItem>) => void;
  splitCue: (cueId: string, splitAtSec: number) => [CueItem, CueItem] | null;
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

  // Overlays & Standby
  setStandbyConfig: (partial: Partial<StandbyConfig>) => OutputStateSnapshot;
  toggleStandby: () => OutputStateSnapshot;
  setLogoOverlay: (partial: Partial<LogoOverlayConfig>) => OutputStateSnapshot;
  toggleLogoOverlay: () => OutputStateSnapshot;
  addLowerThirdPreset: (preset: Omit<LowerThirdPreset, 'id'>) => LowerThirdPreset;
  updateLowerThirdPreset: (id: string, patch: Partial<Omit<LowerThirdPreset, 'id'>>) => OutputStateSnapshot;
  removeLowerThirdPreset: (id: string) => OutputStateSnapshot;
  showLowerThirdPreset: (id: string) => OutputStateSnapshot;
  toggleLowerThird: () => OutputStateSnapshot;
  hideLowerThird: () => OutputStateSnapshot;

  // Phase 3: Multiple Custom Image Overlays
  addImageOverlay: (filePath: string, name?: string) => CustomImageOverlay;
  updateImageOverlay: (id: string, patch: Partial<Omit<CustomImageOverlay, 'id'>>) => OutputStateSnapshot;
  toggleImageOverlay: (id: string) => OutputStateSnapshot;
  removeImageOverlay: (id: string) => OutputStateSnapshot;
  reorderImageOverlay: (fromIndex: number, toIndex: number) => OutputStateSnapshot;

  // Phase 3: Event Countdown Timer Overlay
  setTimerConfig: (partial: Partial<TimerOverlayConfig>) => OutputStateSnapshot;
  toggleTimerVisible: () => OutputStateSnapshot;
  startTimer: () => OutputStateSnapshot;
  pauseTimer: () => OutputStateSnapshot;
  resetTimer: (durationSec?: number) => OutputStateSnapshot;
  nudgeTimer: (deltaSec: number) => OutputStateSnapshot;

  // Independent Audio / BGM Deck
  addAudioTracks: (paths: string[]) => AudioTrack[];
  updateAudioTrack: (trackId: string, patch: Partial<AudioTrack>) => void;
  removeAudioTrack: (trackId: string) => void;
  setBgmConfig: (partial: Partial<Omit<BgmState, 'tracks'>>) => OutputStateSnapshot;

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

const DEFAULT_TIMER: TimerOverlayConfig = {
  enabled: false,
  running: false,
  durationSec: 300, // 05:00 default
  remainingSec: 300,
  targetEndTimeMs: null,
  label: 'PROGRAM STARTS IN',
  style: 'pill',
  accent: 'emerald',
  xPercent: 84,
  yPercent: 12,
  scale: 1,
  warningSec: 30,
  criticalSec: 10,
  timeUpText: "TIME'S UP!",
};

const DEFAULT_OVERLAYS: OverlayState = {
  standby: {
    enabled: false,
    showWhenBlank: true,
    filePath: null,
    mediaKind: null,
    label: '',
    scaleMode: 'cover',
  },
  logo: {
    enabled: false,
    filePath: null,
    position: 'top-right',
    sizePercent: 10,
    marginPx: 28,
    opacity: 0.92,
  },
  lowerThird: {
    enabled: false,
    activePresetId: 'l3_sample_1',
    presets: [
      {
        id: 'l3_sample_1',
        title: 'Opening Remarks',
        subtitle: 'School Event Program',
        accent: 'emerald',
        style: 'bar',
      },
    ],
  },
  images: [],
  timer: structuredClone(DEFAULT_TIMER),
};

const DEFAULT_BGM: BgmState = {
  tracks: [],
  activeTrackId: null,
  playing: false,
  volume: 0.75,
  muted: false,
  loop: true,
  fadeDurationMs: 1000,
  autoDuck: true,
  duckLevel: 0.2,
  muteOnFtb: true,
};

const DEFAULT_BGM_TELEMETRY: BgmTelemetry = {
  trackId: null,
  currentTime: 0,
  duration: 0,
  playing: false,
  ducked: false,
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
    overlays: state.overlays,
    bgm: state.bgm,
  };
}

function reindexSlides(slides: SlideInfo[]): SlideInfo[] {
  return slides.map((s, idx) => ({ ...s, index: idx + 1 }));
}

function selectPreferredDisplayId(displays: DisplayInfo[], currentId: number | null): number | null {
  if (displays.some((d) => d.id === currentId)) {
    // If an external display just connected while we were stuck on primary, auto-promote to external!
    const currentIsPrimary = displays.find((d) => d.id === currentId)?.isPrimary;
    const external = displays.find((d) => !d.isPrimary);
    if (currentIsPrimary && external && displays.length > 1) {
      return external.id;
    }
    return currentId;
  }
  const preferred =
    displays.find((d) => !d.isPrimary) ?? displays.find((d) => d.isPrimary) ?? displays[0] ?? null;
  return preferred ? preferred.id : null;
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
  previewTimeSec: 0,
  previewSeekRequest: null,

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
  physicalMonitorCount: 1,
  likelyDuplicateMode: false,

  outputConfig: { ...DEFAULT_OUTPUT_CONFIG },
  overlays: structuredClone(DEFAULT_OVERLAYS),
  bgm: structuredClone(DEFAULT_BGM),
  bgmTelemetry: { ...DEFAULT_BGM_TELEMETRY },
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
    set((state) => ({
      displays,
      likelyDuplicateMode: state.physicalMonitorCount > displays.length && displays.length === 1,
      outputConfig: {
        ...state.outputConfig,
        targetDisplayId: selectPreferredDisplayId(displays, state.outputConfig.targetDisplayId),
      },
    })),

  setDisplayTopology: (topology) =>
    set((state) => ({
      displays: topology.displays,
      physicalMonitorCount: topology.physicalMonitorCount,
      likelyDuplicateMode: topology.likelyDuplicateMode,
      outputConfig: {
        ...state.outputConfig,
        targetDisplayId: selectPreferredDisplayId(topology.displays, state.outputConfig.targetDisplayId),
      },
    })),

  setOutputConfig: (partial) =>
    set((state) => {
      const nextConfig = { ...state.outputConfig, ...partial };
      const activeKey = state.program.activeLayer === 'A' ? 'layerA' : 'layerB';
      const activeCue = state.rundown.find((c) => c.id === state.program.cueId);
      const activeMedia = state.mediaBin.find((m) => m.id === state.program.mediaId);
      const nextActiveLayer =
        partial.scaleMode && !activeCue?.scaleMode && !activeMedia?.scaleMode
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
  setBgmTelemetry: (bgmTelemetry) =>
    set((state) => ({
      bgmTelemetry,
      bgm: {
        ...state.bgm,
        playing: bgmTelemetry.playing,
      },
    })),

  setLivePpt: (livePpt) =>
    set((state) => {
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
  setPreviewTimeSec: (previewTimeSec) => set({ previewTimeSec }),
  requestPreviewSeek: (time) =>
    set((state) => ({
      previewTimeSec: time,
      previewSeekRequest: { time, token: (state.previewSeekRequest?.token ?? 0) + 1 },
    })),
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
          : type === 'pdf'
            ? {
                lastSlideIndex: 1,
                exportStatus: 'idle',
                slides: [],
                slideCount: 0,
              }
            : type === 'video'
              ? { playable: true }
              : {}),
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

  createImageSlideshow: (name, imagePaths) => {
    const valid = imagePaths.filter((p) => inferMediaType(p) === 'image');
    if (valid.length === 0) return null;

    const slides: SlideInfo[] = valid.map((p, idx) => ({
      index: idx + 1,
      imagePath: p,
      title: getFileBaseName(p).replace(/\.[^.]+$/, ''),
      notes: '',
    }));

    const item: MediaItem = {
      id: makeId('slideshow'),
      name: name.trim() || `Image Slideshow (${slides.length})`,
      filePath: valid[0],
      type: 'slideshow',
      addedAt: Date.now(),
      slides,
      slideCount: slides.length,
      lastSlideIndex: 1,
      exportStatus: 'ready',
    };

    set((state) => ({
      mediaBin: [...state.mediaBin, item],
    }));
    return item;
  },

  addImagesToSlideshow: (mediaId, imagePaths) => {
    const valid = imagePaths.filter((p) => inferMediaType(p) === 'image');
    if (valid.length === 0) return;

    set((state) => ({
      mediaBin: state.mediaBin.map((m) => {
        if (m.id !== mediaId || m.type !== 'slideshow') return m;
        const current = m.slides ?? [];
        const appended: SlideInfo[] = valid.map((p, i) => ({
          index: current.length + i + 1,
          imagePath: p,
          title: getFileBaseName(p).replace(/\.[^.]+$/, ''),
          notes: '',
        }));
        const nextSlides = reindexSlides([...current, ...appended]);
        return { ...m, slides: nextSlides, slideCount: nextSlides.length };
      }),
    }));
  },

  reorderSlideshowSlide: (mediaId, fromIndex, toIndex) => {
    set((state) => ({
      mediaBin: state.mediaBin.map((m) => {
        if (m.id !== mediaId || m.type !== 'slideshow' || !m.slides) return m;
        if (
          fromIndex === toIndex ||
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= m.slides.length ||
          toIndex >= m.slides.length
        ) {
          return m;
        }
        const next = [...m.slides];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        const reindexed = reindexSlides(next);
        return { ...m, slides: reindexed, slideCount: reindexed.length };
      }),
    }));
  },

  removeSlideshowSlide: (mediaId, slideIndex) => {
    set((state) => ({
      mediaBin: state.mediaBin.map((m) => {
        if (m.id !== mediaId || m.type !== 'slideshow' || !m.slides) return m;
        const filtered = m.slides.filter((s) => s.index !== slideIndex);
        const reindexed = reindexSlides(filtered);
        const last = Math.max(1, Math.min(m.lastSlideIndex ?? 1, Math.max(1, reindexed.length)));
        return { ...m, slides: reindexed, slideCount: reindexed.length, lastSlideIndex: last };
      }),
    }));
  },

  addWindowCaptureMedia: ({ name, sourceId, windowTitle, crop }) => {
    const item: MediaItem = {
      id: makeId('win'),
      name: name.trim() || windowTitle || 'Live Window',
      filePath: `window://${sourceId}`,
      type: 'window-capture',
      addedAt: Date.now(),
      windowSourceId: sourceId,
      windowTitle,
      windowCrop: crop ?? { topPercent: 0, bottomPercent: 0, leftPercent: 0, rightPercent: 0 },
    };
    set((state) => ({ mediaBin: [...state.mediaBin, item] }));
    return item;
  },

  addWebUrlMedia: ({ name, url }) => {
    const normalized = normalizeWebUrl(url);
    const item: MediaItem = {
      id: makeId('web'),
      name: name.trim() || normalized.replace(/^https?:\/\//i, ''),
      filePath: normalized,
      type: 'web-url',
      addedAt: Date.now(),
      webUrl: normalized,
      webZoom: 1,
    };
    set((state) => ({ mediaBin: [...state.mediaBin, item] }));
    return item;
  },

  addWebcamMedia: ({ name, deviceId, label, mirrored = false }) => {
    const existing = get().mediaBin.find((m) => m.type === 'webcam');
    if (existing) {
      const updated: MediaItem = {
        ...existing,
        name: name.trim() || label || 'Stage Camera',
        filePath: `webcam://${deviceId || 'default'}`,
        webcamDeviceId: deviceId,
        webcamLabel: label,
        webcamMirrored: mirrored,
      };
      set((state) => ({
        mediaBin: state.mediaBin.map((m) => (m.id === existing.id ? updated : m)),
      }));
      return updated;
    }

    const item: MediaItem = {
      id: makeId('cam'),
      name: name.trim() || label || 'Stage Camera',
      filePath: `webcam://${deviceId || 'default'}`,
      type: 'webcam',
      addedAt: Date.now(),
      webcamDeviceId: deviceId,
      webcamLabel: label,
      webcamMirrored: mirrored,
    };
    set((state) => ({ mediaBin: [...state.mediaBin, item] }));
    return item;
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
      label:
        media.type === 'web-url' || media.type === 'window-capture'
          ? media.name
          : media.name.replace(/\.[^.]+$/, ''),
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

  splitCue: (cueId, splitAtSec) => {
    const state = get();
    const cueIdx = state.rundown.findIndex((c) => c.id === cueId);
    if (cueIdx < 0) return null;
    const cue = state.rundown[cueIdx];
    if (!cue || cue.kind !== 'media' || !cue.mediaId) return null;
    const media = state.mediaBin.find((m) => m.id === cue.mediaId);
    if (!media || media.type !== 'video') return null;

    const range = normalizeTrimRange(cue.trimStartSec, cue.trimEndSec, media.duration);
    if (range.endSec === undefined) return null;
    const cleanSplit = Math.round(splitAtSec * 10) / 10;
    if (cleanSplit <= range.startSec + 0.5 || cleanSplit >= range.endSec - 0.5) return null;

    const baseLabel = cue.label.replace(/\s*\(Part \d+\)$/i, '').trim() || cue.label;
    const part1: CueItem = {
      ...cue,
      label: `${baseLabel} (Part 1)`,
      trimStartSec: range.startSec > 0.05 ? range.startSec : undefined,
      trimEndSec: cleanSplit,
    };
    const part2: CueItem = {
      ...cue,
      id: makeId('cue'),
      label: `${baseLabel} (Part 2)`,
      trimStartSec: cleanSplit,
      trimEndSec: media.duration && range.endSec < media.duration - 0.05 ? range.endSec : undefined,
    };

    const nextRundown = [...state.rundown];
    nextRundown.splice(cueIdx, 1, part1, part2);
    set({ rundown: nextRundown });
    return [part1, part2];
  },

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

    const updatedMediaBin = state.mediaBin.map((m) => {
      if (m.id === state.program.mediaId && isSlideDeckType(m.type)) {
        return { ...m, lastSlideIndex: state.program.slideIndex };
      }
      if (m.id === previewMedia?.id && isSlideDeckType(m.type)) {
        return { ...m, lastSlideIndex: nextContent.slideIndex ?? state.preview.slideIndex };
      }
      return m;
    });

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
      overlays: state.overlays.standby.enabled
        ? { ...state.overlays, standby: { ...state.overlays.standby, enabled: false } }
        : state.overlays,
      program: {
        ...state.program,
        activeLayer: nextActiveLayer,
        layerA: nextActiveLayer === 'A' ? nextContent : state.program.layerA,
        layerB: nextActiveLayer === 'B' ? nextContent : state.program.layerB,
        transitionType: transition,
        transitionToken: state.program.transitionToken + 1,
        ftb: false,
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

  toggleFtb: () => get().setFtb(!get().program.ftb),

  setFtb: (val) => {
    set((state) => ({ program: { ...state.program, ftb: val } }));
    return makeSnapshot(get());
  },

  gotoProgramSlide: (slideIndex) => {
    const state = get();
    const media = state.mediaBin.find((m) => m.id === state.program.mediaId);
    if (!media || !isSlideDeckType(media.type)) return null;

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

  stepProgramSlide: (delta) => get().gotoProgramSlide(get().program.slideIndex + delta),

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

  // ---------- Overlays & Standby ----------

  setStandbyConfig: (partial) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        standby: { ...state.overlays.standby, ...partial },
      },
    }));
    return makeSnapshot(get());
  },

  toggleStandby: () => {
    const current = get().overlays.standby;
    if (!current.filePath) return makeSnapshot(get());
    set((state) => ({
      overlays: {
        ...state.overlays,
        standby: { ...state.overlays.standby, enabled: !state.overlays.standby.enabled },
      },
      program: !state.overlays.standby.enabled ? { ...state.program, ftb: false } : state.program,
    }));
    return makeSnapshot(get());
  },

  setLogoOverlay: (partial) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        logo: { ...state.overlays.logo, ...partial },
      },
    }));
    return makeSnapshot(get());
  },

  toggleLogoOverlay: () => {
    const logo = get().overlays.logo;
    if (!logo.filePath) return makeSnapshot(get());
    return get().setLogoOverlay({ enabled: !logo.enabled });
  },

  addLowerThirdPreset: (preset) => {
    const created: LowerThirdPreset = { ...preset, id: makeId('l3') };
    set((state) => ({
      overlays: {
        ...state.overlays,
        lowerThird: {
          ...state.overlays.lowerThird,
          activePresetId: state.overlays.lowerThird.activePresetId ?? created.id,
          presets: [...state.overlays.lowerThird.presets, created],
        },
      },
    }));
    return created;
  },

  updateLowerThirdPreset: (id, patch) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        lowerThird: {
          ...state.overlays.lowerThird,
          presets: state.overlays.lowerThird.presets.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        },
      },
    }));
    return makeSnapshot(get());
  },

  removeLowerThirdPreset: (id) => {
    set((state) => {
      const remaining = state.overlays.lowerThird.presets.filter((p) => p.id !== id);
      const wasActive = state.overlays.lowerThird.activePresetId === id;
      return {
        overlays: {
          ...state.overlays,
          lowerThird: {
            ...state.overlays.lowerThird,
            enabled: wasActive ? false : state.overlays.lowerThird.enabled,
            activePresetId: wasActive ? remaining[0]?.id ?? null : state.overlays.lowerThird.activePresetId,
            presets: remaining,
          },
        },
      };
    });
    return makeSnapshot(get());
  },

  showLowerThirdPreset: (id) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        lowerThird: {
          ...state.overlays.lowerThird,
          enabled: true,
          activePresetId: id,
        },
      },
    }));
    return makeSnapshot(get());
  },

  toggleLowerThird: () => {
    set((state) => {
      if (state.overlays.lowerThird.presets.length === 0) return state;
      return {
        overlays: {
          ...state.overlays,
          lowerThird: {
            ...state.overlays.lowerThird,
            enabled: !state.overlays.lowerThird.enabled,
            activePresetId: state.overlays.lowerThird.activePresetId ?? state.overlays.lowerThird.presets[0].id,
          },
        },
      };
    });
    return makeSnapshot(get());
  },

  hideLowerThird: () => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        lowerThird: { ...state.overlays.lowerThird, enabled: false },
      },
    }));
    return makeSnapshot(get());
  },

  // ---------- Phase 3: Multiple Custom Image Overlays ----------

  addImageOverlay: (filePath, name) => {
    const item: CustomImageOverlay = {
      id: makeId('imgov'),
      name: (name || getFileBaseName(filePath)).replace(/\.[^.]+$/, ''),
      filePath,
      enabled: false,
      xPercent: 50,
      yPercent: 50,
      widthPercent: 28,
      opacity: 1,
    };
    set((state) => ({
      overlays: {
        ...state.overlays,
        images: [...state.overlays.images, item],
      },
    }));
    return item;
  },

  updateImageOverlay: (id, patch) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        images: state.overlays.images.map((img) => {
          if (img.id !== id) return img;
          const next = { ...img, ...patch };
          return {
            ...next,
            xPercent: Math.max(0, Math.min(100, Math.round(next.xPercent))),
            yPercent: Math.max(0, Math.min(100, Math.round(next.yPercent))),
            widthPercent: Math.max(5, Math.min(100, Math.round(next.widthPercent))),
            opacity: Math.max(0.1, Math.min(1, next.opacity)),
          };
        }),
      },
    }));
    return makeSnapshot(get());
  },

  toggleImageOverlay: (id) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        images: state.overlays.images.map((img) =>
          img.id === id ? { ...img, enabled: !img.enabled } : img
        ),
      },
    }));
    return makeSnapshot(get());
  },

  removeImageOverlay: (id) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        images: state.overlays.images.filter((img) => img.id !== id),
      },
    }));
    return makeSnapshot(get());
  },

  reorderImageOverlay: (fromIndex, toIndex) => {
    set((state) => {
      const list = state.overlays.images;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= list.length ||
        toIndex >= list.length
      ) {
        return state;
      }
      const next = [...list];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return {
        overlays: { ...state.overlays, images: next },
      };
    });
    return makeSnapshot(get());
  },

  // ---------- Phase 3: Event Countdown Timer Overlay ----------

  setTimerConfig: (partial) => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        timer: {
          ...state.overlays.timer,
          ...partial,
        },
      },
    }));
    return makeSnapshot(get());
  },

  toggleTimerVisible: () => {
    set((state) => ({
      overlays: {
        ...state.overlays,
        timer: { ...state.overlays.timer, enabled: !state.overlays.timer.enabled },
      },
    }));
    return makeSnapshot(get());
  },

  startTimer: () => {
    set((state) => {
      const t = state.overlays.timer;
      if (t.running) return state;
      const baseRem = t.remainingSec > 0 ? t.remainingSec : Math.max(1, t.durationSec);
      return {
        overlays: {
          ...state.overlays,
          timer: {
            ...t,
            running: true,
            remainingSec: baseRem,
            targetEndTimeMs: Date.now() + baseRem * 1000,
          },
        },
      };
    });
    return makeSnapshot(get());
  },

  pauseTimer: () => {
    set((state) => {
      const t = state.overlays.timer;
      if (!t.running) return state;
      const rem = computeTimerRemainingSec(t);
      return {
        overlays: {
          ...state.overlays,
          timer: {
            ...t,
            running: false,
            remainingSec: rem,
            targetEndTimeMs: null,
          },
        },
      };
    });
    return makeSnapshot(get());
  },

  resetTimer: (durationSec) => {
    set((state) => {
      const t = state.overlays.timer;
      const nextDur = Math.max(5, Math.round(durationSec ?? t.durationSec));
      return {
        overlays: {
          ...state.overlays,
          timer: {
            ...t,
            running: false,
            durationSec: nextDur,
            remainingSec: nextDur,
            targetEndTimeMs: null,
          },
        },
      };
    });
    return makeSnapshot(get());
  },

  nudgeTimer: (deltaSec) => {
    set((state) => {
      const t = state.overlays.timer;
      const currentRem = computeTimerRemainingSec(t);
      const nextRem = Math.max(0, currentRem + deltaSec);
      return {
        overlays: {
          ...state.overlays,
          timer: {
            ...t,
            durationSec: Math.max(t.durationSec, nextRem),
            remainingSec: nextRem,
            targetEndTimeMs: t.running ? Date.now() + nextRem * 1000 : null,
          },
        },
      };
    });
    return makeSnapshot(get());
  },

  // ---------- Independent Audio / BGM Deck ----------

  addAudioTracks: (paths) => {
    const existing = get().bgm.tracks;
    const added: AudioTrack[] = [];
    for (const filePath of paths) {
      if (!isAudioFile(filePath)) continue;
      if (
        existing.some((t) => t.filePath.toLowerCase() === filePath.toLowerCase()) ||
        added.some((t) => t.filePath.toLowerCase() === filePath.toLowerCase())
      ) {
        continue;
      }
      added.push({
        id: makeId('bgm'),
        name: getFileBaseName(filePath).replace(/\.[^.]+$/, ''),
        filePath,
        loop: true,
        volume: 1,
      });
    }
    if (added.length > 0) {
      set((state) => ({
        bgm: {
          ...state.bgm,
          activeTrackId: state.bgm.activeTrackId ?? added[0].id,
          tracks: [...state.bgm.tracks, ...added],
        },
      }));
    }
    return added;
  },

  updateAudioTrack: (trackId, patch) =>
    set((state) => ({
      bgm: {
        ...state.bgm,
        tracks: state.bgm.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
      },
    })),

  removeAudioTrack: (trackId) =>
    set((state) => {
      const remaining = state.bgm.tracks.filter((t) => t.id !== trackId);
      const wasActive = state.bgm.activeTrackId === trackId;
      return {
        bgm: {
          ...state.bgm,
          tracks: remaining,
          activeTrackId: wasActive ? remaining[0]?.id ?? null : state.bgm.activeTrackId,
          playing: wasActive ? false : state.bgm.playing,
        },
      };
    }),

  setBgmConfig: (partial) => {
    set((state) => ({
      bgm: { ...state.bgm, ...partial },
    }));
    return makeSnapshot(get());
  },

  // ---------- Snapshot & Show Persistence ----------

  getOutputSnapshot: () => makeSnapshot(get()),

  buildShowFileData: () => {
    const state = get();
    const { isLive: _ignored, ...persistedOutput } = state.outputConfig;
    const { playing: _bgmPlaying, ...persistedBgm } = state.bgm;
    const persistedTimer: TimerOverlayConfig = {
      ...state.overlays.timer,
      running: false,
      remainingSec: computeTimerRemainingSec(state.overlays.timer),
      targetEndTimeMs: null,
    };
    return {
      version: 3,
      name: state.showName,
      savedAt: new Date().toISOString(),
      mediaBin: state.mediaBin.map((m) => ({
        ...m,
        exportStatus:
          m.type === 'ppt' || m.type === 'pdf'
            ? m.slides && m.slides.length > 0
              ? 'ready'
              : 'idle'
            : m.type === 'slideshow'
              ? 'ready'
              : undefined,
        exportProgress: undefined,
      })),
      rundown: state.rundown,
      outputConfig: persistedOutput,
      transitionDurationMs: state.program.transitionDurationMs,
      autoPlayOnTake: state.autoPlayOnTake,
      autoAdvancePreview: state.autoAdvancePreview,
      directLiveSlideNav: state.directLiveSlideNav,
      overlays: {
        ...state.overlays,
        timer: persistedTimer,
      },
      bgm: persistedBgm,
    };
  },

  loadShowFileData: (data, filePath) => {
    set((state) => {
      const loadedOverlays: OverlayState = {
        standby: data.overlays?.standby
          ? structuredClone(data.overlays.standby)
          : structuredClone(DEFAULT_OVERLAYS.standby),
        logo: data.overlays?.logo
          ? structuredClone(data.overlays.logo)
          : structuredClone(DEFAULT_OVERLAYS.logo),
        lowerThird: data.overlays?.lowerThird
          ? structuredClone(data.overlays.lowerThird)
          : structuredClone(DEFAULT_OVERLAYS.lowerThird),
        images: Array.isArray(data.overlays?.images) ? structuredClone(data.overlays.images) : [],
        timer: data.overlays?.timer
          ? {
              ...structuredClone(DEFAULT_TIMER),
              ...structuredClone(data.overlays.timer),
              running: false,
              targetEndTimeMs: null,
            }
          : structuredClone(DEFAULT_TIMER),
      };

      return {
        showName: data.name || 'Loaded Show',
        showFilePath: filePath,
        mediaBin: data.mediaBin ?? [],
        rundown: data.rundown ?? [],
        outputConfig: {
          ...state.outputConfig,
          ...data.outputConfig,
          isLive: state.outputConfig.isLive,
        },
        overlays: loadedOverlays,
        bgm: data.bgm
          ? { ...structuredClone(DEFAULT_BGM), ...structuredClone(data.bgm), playing: false }
          : structuredClone(DEFAULT_BGM),
        program: {
          ...state.program,
          transitionDurationMs: data.transitionDurationMs ?? 500,
        },
        autoPlayOnTake: data.autoPlayOnTake ?? true,
        autoAdvancePreview: data.autoAdvancePreview ?? true,
        directLiveSlideNav: data.directLiveSlideNav ?? true,
        preview: { mediaId: null, cueId: null, slideIndex: 1 },
      };
    });
  },

  resetShow: () =>
    set((state) => ({
      showName: 'Untitled School Event',
      showFilePath: null,
      mediaBin: [],
      rundown: [],
      preview: { mediaId: null, cueId: null, slideIndex: 1 },
      overlays: structuredClone(DEFAULT_OVERLAYS),
      bgm: structuredClone(DEFAULT_BGM),
      bgmTelemetry: { ...DEFAULT_BGM_TELEMETRY },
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
