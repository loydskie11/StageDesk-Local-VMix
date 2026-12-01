import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { buildMediaUrl } from '../src/shared/mapping';
import type {
  DisplayInfo,
  EndAction,
  LivePptStatus,
  OutputCommand,
  OutputTelemetry,
  PptExportProgressEvent,
  ShowFileData,
  StageDeskAPI,
} from '../src/shared/types';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const api: StageDeskAPI = {
  selectMediaFiles: () => ipcRenderer.invoke('media:select-files'),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  checkFilesExist: (paths: string[]) => ipcRenderer.invoke('media:check-exists', paths),
  saveShowFile: (data: ShowFileData, existingPath?: string | null) =>
    ipcRenderer.invoke('show:save', data, existingPath),
  openShowFile: () => ipcRenderer.invoke('show:open'),
  getMediaUrl: (filePath: string) => buildMediaUrl(filePath),

  getDisplays: () => ipcRenderer.invoke('displays:list'),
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
