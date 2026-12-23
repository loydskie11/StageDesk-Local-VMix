export type MediaType =
  | 'video'
  | 'ppt'
  | 'pdf'
  | 'image'
  | 'slideshow'
  | 'window-capture'
  | 'web-url'
  | 'webcam';

export type ScaleMode = 'contain' | 'cover' | 'stretch';
export type EndAction = 'hold' | 'ftb' | 'next';
export type PptMode = 'slides' | 'live';
export type TransitionType = 'cut' | 'fade';

export interface SlideInfo {
  index: number; // 1-based slide/page index
  imagePath: string; // absolute local path to PNG/image
  title: string;
  notes: string;
}

export interface WindowCropConfig {
  topPercent: number; // 0..40 (e.g. 11 hides Chrome tabs & address bar)
  bottomPercent: number; // 0..40
  leftPercent: number; // 0..40
  rightPercent: number; // 0..40
}

export interface MediaItem {
  id: string;
  name: string;
  filePath: string;
  type: MediaType;
  addedAt: number;
  missing?: boolean;
  scaleMode?: ScaleMode;

  // Video (AVP) metadata
  duration?: number; // seconds
  width?: number;
  height?: number;
  playable?: boolean;
  warning?: string;

  // Multi-slide deck metadata (PPT, PDF, and Image Slideshow)
  slideCount?: number;
  slides?: SlideInfo[];
  pptMode?: PptMode;
  lastSlideIndex?: number; // 1-based remembered slide index
  exportStatus?: 'idle' | 'exporting' | 'ready' | 'error';
  exportProgress?: { current: number; total: number };
  exportError?: string;

  // Phase 3: Live Window Capture (Google Chrome, Edge, Zoom, etc.)
  windowSourceId?: string;
  windowTitle?: string;
  windowCrop?: WindowCropConfig;

  // Phase 3: Built-in Web URL Input
  webUrl?: string;
  webZoom?: number; // 0.5..2.0

  // Phase 4: 1-Input Webcam / Capture Card
  webcamDeviceId?: string;
  webcamLabel?: string;
  webcamMirrored?: boolean;
}

export interface CueItem {
  id: string;
  kind: 'media' | 'header';
  label: string;
  mediaId?: string;
  notes?: string;

  // Per-cue overrides
  scaleMode?: ScaleMode;
  loop?: boolean;
  autoPlay?: boolean;
  endAction?: EndAction;
  startSlide?: number; // 1-based
  volume?: number; // 0..1
  trimStartSec?: number; // non-destructive clip In point (seconds)
  trimEndSec?: number; // non-destructive clip Out point (seconds)
}

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  physicalWidth: number;
  physicalHeight: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface DisplayTopologyStatus {
  displays: DisplayInfo[];
  physicalMonitorCount: number;
  likelyDuplicateMode: boolean;
}

export interface CapturableWindowInfo {
  id: string;
  name: string;
  thumbnailDataUrl: string;
  isBrowser: boolean;
}

export interface CustomPixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OutputConfig {
  targetDisplayId: number | null;
  windowedTestMode: boolean;
  isLive: boolean;
  scaleMode: ScaleMode;
  mappingMode: 'full' | 'custom';
  customRect: CustomPixelRect;
  showTestPattern: boolean;
  audioDeviceId: string;
  masterVolume: number; // 0..1
  masterMuted: boolean;
}

// ---------- Overlays & Standby Engine (Layer C) ----------

export type LogoPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type LowerThirdAccent = 'emerald' | 'amber' | 'sky' | 'red' | 'violet';
export type LowerThirdStyle = 'bar' | 'pill';

export interface StandbyConfig {
  enabled: boolean;
  showWhenBlank: boolean;
  filePath: string | null;
  mediaKind: 'image' | 'video' | null;
  label: string;
  scaleMode: ScaleMode;
}

export interface LogoOverlayConfig {
  enabled: boolean;
  filePath: string | null;
  position: LogoPosition;
  sizePercent: number; // 4..25 (% of stage width)
  marginPx: number; // 12..64
  opacity: number; // 0.2..1
}

export interface LowerThirdPreset {
  id: string;
  title: string;
  subtitle: string;
  accent: LowerThirdAccent;
  style: LowerThirdStyle;
}

export interface LowerThirdOverlayConfig {
  enabled: boolean;
  activePresetId: string | null;
  presets: LowerThirdPreset[];
}

// Phase 3: Multiple free-positioned Custom Image Overlays
export interface CustomImageOverlay {
  id: string;
  name: string;
  filePath: string;
  enabled: boolean;
  xPercent: number; // 0..100 (center X anchor)
  yPercent: number; // 0..100 (center Y anchor)
  widthPercent: number; // 5..100 (% of stage width)
  opacity: number; // 0.1..1
}

// Phase 3: Wall-clock synced Event Countdown Timer Overlay
export type TimerStyle = 'pill' | 'stage';

export interface TimerOverlayConfig {
  enabled: boolean; // Visible ON AIR on Display 2
  running: boolean;
  durationSec: number; // Configured total duration
  remainingSec: number; // Remaining seconds when paused
  targetEndTimeMs: number | null; // Wall-clock end timestamp when running (0ms drift across monitors)
  label: string; // e.g. "PROGRAM STARTS IN" / "TIME REMAINING"
  style: TimerStyle;
  accent: LowerThirdAccent;
  xPercent: number; // 0..100 center anchor
  yPercent: number; // 0..100 center anchor
  scale: number; // 0.6..2.0
  warningSec: number; // turns amber at <= warningSec
  criticalSec: number; // turns red pulsing at <= criticalSec
  timeUpText: string; // displayed at 00:00
}

export interface OverlayState {
  standby: StandbyConfig;
  logo: LogoOverlayConfig;
  lowerThird: LowerThirdOverlayConfig;
  images: CustomImageOverlay[];
  timer: TimerOverlayConfig;
}

// ---------- Independent Audio / BGM Deck ----------

export interface AudioTrack {
  id: string;
  name: string;
  filePath: string;
  duration?: number;
  loop: boolean;
  volume: number; // 0..1 per-track trim
  missing?: boolean;
}

export interface BgmState {
  tracks: AudioTrack[];
  activeTrackId: string | null;
  playing: boolean;
  volume: number; // 0..1 master BGM fader
  muted: boolean;
  loop: boolean;
  fadeDurationMs: number;
  autoDuck: boolean;
  duckLevel: number; // 0.05..0.6
  muteOnFtb: boolean;
}

export interface BgmTelemetry {
  trackId: string | null;
  currentTime: number;
  duration: number;
  playing: boolean;
  ducked: boolean;
}

export type BgmCommand =
  | { type: 'BGM_PLAY'; trackId: string; filePath: string; fadeIn?: boolean; restart?: boolean }
  | { type: 'BGM_PAUSE'; fadeOut?: boolean }
  | { type: 'BGM_STOP'; fadeOut?: boolean }
  | { type: 'BGM_SEEK'; time: number };

export type WebNavCommand =
  | { action: 'back' }
  | { action: 'forward' }
  | { action: 'reload' }
  | { action: 'navigate'; url: string }
  | { action: 'zoom'; zoomFactor: number };

// ---------- Compositor Layer & Sync ----------

export interface LayerContent {
  kind: 'black' | 'video' | 'ppt-slide' | 'ppt-live' | 'image' | 'window-capture' | 'web-url' | 'webcam';
  mediaId?: string;
  cueId?: string;
  title?: string;

  // For video or single still image
  filePath?: string;
  loop?: boolean;
  autoPlay?: boolean;
  endAction?: EndAction;
  cueVolume?: number; // 0..1
  trimStartSec?: number;
  trimEndSec?: number;

  // For slide decks (PPT, PDF, Image Slideshow)
  slideIndex?: number; // 1-based
  slideCount?: number;
  slideImagePath?: string;
  preloadImagePaths?: string[];

  // For ppt-live or window-capture
  liveSourceId?: string;
  windowCrop?: WindowCropConfig;

  // For web-url
  webUrl?: string;
  webZoom?: number;

  // For webcam
  webcamDeviceId?: string;
  webcamMirrored?: boolean;

  // Visual presentation
  scaleMode: ScaleMode;
}

export interface OutputStateSnapshot {
  activeLayer: 'A' | 'B';
  layerA: LayerContent;
  layerB: LayerContent;
  transitionType: TransitionType;
  transitionDurationMs: number;
  transitionToken: number;
  ftb: boolean;
  outputConfig: OutputConfig;
  overlays: OverlayState;
  bgm: BgmState;
}

export type OutputCommand =
  | { type: 'SYNC_STATE'; payload: OutputStateSnapshot }
  | { type: 'VIDEO_PLAY' }
  | { type: 'VIDEO_PAUSE' }
  | { type: 'VIDEO_RESTART' }
  | { type: 'VIDEO_SEEK'; time: number }
  | { type: 'UPDATE_SLIDE'; slideIndex: number; slideImagePath: string; preloadImagePaths?: string[] }
  | { type: 'BGM_COMMAND'; payload: BgmCommand }
  | { type: 'WEB_NAV'; payload: WebNavCommand };

export interface OutputTelemetry {
  currentTime: number;
  duration: number;
  paused: boolean;
  ended: boolean;
  mediaId?: string;
  error?: string;
  activeKind: LayerContent['kind'];
}

export interface LivePptStatus {
  running: boolean;
  mediaId: string | null;
  filePath: string | null;
  sourceId: string | null;
  currentSlide: number;
  totalSlides: number;
  error?: string;
}

export interface PptExportResult {
  success: boolean;
  slides: SlideInfo[];
  slideCount: number;
  cached?: boolean;
  error?: string;
}

export interface PptExportProgressEvent {
  mediaId: string;
  current: number;
  total: number;
}

export interface PdfCacheCheckResult {
  hit: boolean;
  cacheDir: string;
  slides: SlideInfo[];
  error?: string;
}

export interface ShowFileData {
  version: 1 | 2 | 3;
  name: string;
  savedAt: string;
  mediaBin: MediaItem[];
  rundown: CueItem[];
  outputConfig: Omit<OutputConfig, 'isLive'>;
  transitionDurationMs: number;
  autoPlayOnTake: boolean;
  autoAdvancePreview: boolean;
  directLiveSlideNav: boolean;
  overlays?: OverlayState;
  bgm?: Omit<BgmState, 'playing'>;
}

export interface StageDeskAPI {
  // Media & Show Files
  selectMediaFiles: () => Promise<string[]>;
  selectImageFiles: (multi?: boolean) => Promise<string[]>;
  selectStandbyFile: () => Promise<string | null>;
  selectAudioFiles: () => Promise<string[]>;
  getPathForFile: (file: File) => string;
  checkFilesExist: (paths: string[]) => Promise<Record<string, boolean>>;
  saveShowFile: (data: ShowFileData, existingPath?: string | null) => Promise<{ canceled: boolean; filePath?: string; error?: string }>;
  openShowFile: () => Promise<{ canceled: boolean; filePath?: string; data?: ShowFileData; error?: string }>;
  getMediaUrl: (filePath: string) => string;

  // PDF Local PNG Cache
  checkPdfCache: (filePath: string) => Promise<PdfCacheCheckResult>;
  savePdfCachePage: (cacheDir: string, pageIndex: number, pngBytes: Uint8Array) => Promise<{ imagePath: string }>;
  finalizePdfCache: (cacheDir: string, filePath: string, slides: SlideInfo[]) => Promise<{ ok: boolean }>;

  // Phase 3: Window Capture & Interactive Browser Pop-out
  listCapturableWindows: () => Promise<CapturableWindowInfo[]>;
  openInteractiveBrowser: (url: string) => Promise<{ ok: boolean; sourceId?: string; title?: string; error?: string }>;
  closeInteractiveBrowser: () => Promise<{ ok: boolean }>;

  // Displays & Output Window
  getDisplays: () => Promise<DisplayInfo[]>;
  getDisplayTopology: () => Promise<DisplayTopologyStatus>;
  extendDisplays: () => Promise<DisplayTopologyStatus>;
  openOutput: (options: { displayId: number | null; windowed: boolean }) => Promise<{ ok: boolean; error?: string }>;
  closeOutput: () => Promise<{ ok: boolean }>;
  onDisplaysChanged: (cb: (displays: DisplayInfo[]) => void) => () => void;
  onOutputClosed: (cb: () => void) => () => void;
  onOutputReady: (cb: () => void) => () => void;

  // Output Messaging
  sendToOutput: (cmd: OutputCommand) => void;
  onOutputCommand: (cb: (cmd: OutputCommand) => void) => () => void;
  notifyOutputReady: () => void;
  reportOutputTelemetry: (telemetry: OutputTelemetry) => void;
  onOutputTelemetry: (cb: (telemetry: OutputTelemetry) => void) => () => void;
  reportBgmTelemetry: (telemetry: BgmTelemetry) => void;
  onBgmTelemetry: (cb: (telemetry: BgmTelemetry) => void) => () => void;
  notifyVideoEnded: (payload: { mediaId?: string; cueId?: string; endAction?: EndAction }) => void;
  onVideoEnded: (cb: (payload: { mediaId?: string; cueId?: string; endAction?: EndAction }) => void) => () => void;

  // PowerPoint COM Services
  exportPpt: (mediaId: string, filePath: string, force?: boolean) => Promise<PptExportResult>;
  onPptExportProgress: (cb: (ev: PptExportProgressEvent) => void) => () => void;
  startLivePpt: (mediaId: string, filePath: string, startSlide?: number) => Promise<LivePptStatus>;
  controlLivePpt: (action: 'next' | 'prev' | 'goto' | 'status', slide?: number) => Promise<LivePptStatus>;
  stopLivePpt: () => Promise<LivePptStatus>;
  onLivePptStatus: (cb: (status: LivePptStatus) => void) => () => void;
}

declare global {
  interface Window {
    stageDesk: StageDeskAPI;
  }
}
