import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { buildMediaUrl } from '../src/shared/mapping';
import type {
  BgmTelemetry,
  DisplayInfo,
  EndAction,
  LivePptStatus,
  OutputCommand,
  OutputTelemetry,
  PptExportProgressEvent,
  ShowFileData,
  SlideInfo,
  StageDeskAPI,
} from '../src/shared/types';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const api: StageDeskAPI = {
  selectMediaFiles: () => ipcRenderer.invoke('media:select-files'),
  selectImageFiles: (multi = true) => ipcRenderer.invoke('media:select-images', multi),
  selectStandbyFile: () => ipcRenderer.invoke('media:select-standby'),
  selectAudioFiles: () => ipcRenderer.invoke('media:select-audio'),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  checkFilesExist: (paths: string[]) => ipcRenderer.invoke('media:check-exists', paths),
  saveShowFile: (data: ShowFileData, existingPath?: string | null) =>
    ipcRenderer.invoke('show:save', data, existingPath),
  openShowFile: () => ipcRenderer.invoke('show:open'),
  getMediaUrl: (filePath: string) => buildMediaUrl(filePath),

  checkPdfCache: (filePath: string) => ipcRenderer.invoke('pdf:check-cache', filePath),
  savePdfCachePage: (cacheDir: string, pageIndex: number, pngBytes: Uint8Array) =>
    ipcRenderer.invoke('pdf:save-page', cacheDir, pageIndex, pngBytes),
  finalizePdfCache: (cacheDir: string, filePath: string, slides: SlideInfo[]) =>
    ipcRenderer.invoke('pdf:finalize-cache', cacheDir, filePath, slides),

  listCapturableWindows: () => ipcRenderer.invoke('capture:list-windows'),
  openInteractiveBrowser: (url: string) => ipcRenderer.invoke('browser:open-interactive', url),
  closeInteractiveBrowser: () => ipcRenderer.invoke('browser:close-interactive'),

  getDisplays: () => ipcRenderer.invoke('displays:list'),
  getDisplayTopology: () => ipcRenderer.invoke('displays:topology'),
  extendDisplays: () => ipcRenderer.invoke('displays:extend'),
  openOutput: (options) => ipcRenderer.invoke('output:open', options),
  closeOutput: () => ipcRenderer.invoke('output:close'),
  onDisplaysChanged: (cb) => subscribe<DisplayInfo[]>('displays:changed', cb),
  onOutputClosed: (cb) => subscribe<void>('output:closed', () => cb()),
  onOutputReady: (cb) => subscribe<void>('output:ready', () => cb()),

  sendToOutput: (cmd: OutputCommand) => ipcRenderer.send('output:command', cmd),
  onOutputCommand: (cb) => subscribe<OutputCommand>('output:command', cb),
  notifyOutputReady: () => ipcRenderer.send('output:ready'),
  reportOutputTelemetry: (telemetry: OutputTelemetry) => ipcRenderer.send('output:telemetry', telemetry),
  onOutputTelemetry: (cb) => subscribe<OutputTelemetry>('output:telemetry', cb),
  reportBgmTelemetry: (telemetry: BgmTelemetry) => ipcRenderer.send('output:bgm-telemetry', telemetry),
  onBgmTelemetry: (cb) => subscribe<BgmTelemetry>('output:bgm-telemetry', cb),
  notifyVideoEnded: (payload: { mediaId?: string; cueId?: string; endAction?: EndAction }) =>
    ipcRenderer.send('output:video-ended', payload),
  onVideoEnded: (cb) => subscribe<{ mediaId?: string; cueId?: string; endAction?: EndAction }>('output:video-ended', cb),

  exportPpt: (mediaId: string, filePath: string, force?: boolean) =>
    ipcRenderer.invoke('ppt:export', mediaId, filePath, force),
  onPptExportProgress: (cb) => subscribe<PptExportProgressEvent>('ppt:export-progress', cb),
  startLivePpt: (mediaId: string, filePath: string, startSlide?: number) =>
    ipcRenderer.invoke('ppt:live-start', mediaId, filePath, startSlide),
  controlLivePpt: (action, slide) => ipcRenderer.invoke('ppt:live-control', action, slide),
  stopLivePpt: () => ipcRenderer.invoke('ppt:live-stop'),
  onLivePptStatus: (cb) => subscribe<LivePptStatus>('ppt:live-status', cb),
};

contextBridge.exposeInMainWorld('stageDesk', api);
