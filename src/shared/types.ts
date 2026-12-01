export type MediaType = 'video' | 'ppt';
// Phase 2+ planned types: 'pdf' | 'image' | 'audio' | 'camera'

export type ScaleMode = 'contain' | 'cover' | 'stretch';
export type EndAction = 'hold' | 'ftb' | 'next';
export type PptMode = 'slides' | 'live';
export type TransitionType = 'cut' | 'fade';

export interface SlideInfo {
  index: number; // 1-based slide index
  imagePath: string; // absolute local path to exported PNG
  title: string;
  notes: string;
}

export interface MediaItem {
  id: string;
  name: string;
  filePath: string;
  type: MediaType;
  addedAt: number;
  missing?: boolean;

  // Video (AVP) metadata
  duration?: number; // seconds
  width?: number;
  height?: number;
  playable?: boolean;
  warning?: string;

  // PowerPoint metadata
  slideCount?: number;
  slides?: SlideInfo[];
  pptMode?: PptMode;
  lastSlideIndex?: number; // 1-based remembered slide index
  exportStatus?: 'idle' | 'exporting' | 'ready' | 'error';
  exportProgress?: { current: number; total: number };
  exportError?: string;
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
}

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
  isPrimary: boolean;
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

/**
 * Phase 2+ extension hook: Dedicated Overlay Layer C above A/B compositor
 * (logos, lower-thirds, standby loops)
 */
export interface OutputOverlaySlot {
  id: string;
  enabled: boolean;
  kind: 'logo' | 'lower-third' | 'standby';
}

export interface LayerContent {
  kind: 'black' | 'video' | 'ppt-slide' | 'ppt-live';
  mediaId?: string;
  cueId?: string;
  title?: string;

  // For video
  filePath?: string;
  loop?: boolean;
  autoPlay?: boolean;
  endAction?: EndAction;
  cueVolume?: number; // 0..1

  // For ppt-slide
  slideIndex?: number; // 1-based
  slideCount?: number;
  slideImagePath?: string;
  preloadImagePaths?: string[];

  // For ppt-live
  liveSourceId?: string;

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
}

export type OutputCommand =
  | { type: 'SYNC_STATE'; payload: OutputStateSnapshot }
  | { type: 'VIDEO_PLAY' }
  | { type: 'VIDEO_PAUSE' }
  | { type: 'VIDEO_RESTART' }
  | { type: 'VIDEO_SEEK'; time: number }
  | { type: 'UPDATE_SLIDE'; slideIndex: number; slideImagePath: string; preloadImagePaths?: string[] };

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

export interface ShowFileData {
  version: 1;
  name: string;
  savedAt: string;
  mediaBin: MediaItem[];
  rundown: CueItem[];
  outputConfig: Omit<OutputConfig, 'isLive'>;
  transitionDurationMs: number;
  autoPlayOnTake: boolean;
  autoAdvancePreview: boolean;
  directLiveSlideNav: boolean;
}

export interface StageDeskAPI {
  // Media & Show Files
  selectMediaFiles: () => Promise<string[]>;
  getPathForFile: (file: File) => string;
  checkFilesExist: (paths: string[]) => Promise<Record<string, boolean>>;
  saveShowFile: (data: ShowFileData, existingPath?: string | null) => Promise<{ canceled: boolean; filePath?: string; error?: string }>;
  openShowFile: () => Promise<{ canceled: boolean; filePath?: string; data?: ShowFileData; error?: string }>;
  getMediaUrl: (filePath: string) => string;

  // Displays & Output Window
  getDisplays: () => Promise<DisplayInfo[]>;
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
