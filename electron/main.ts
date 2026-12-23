import { app, BrowserWindow, dialog, ipcMain, protocol, session } from 'electron';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';
import { DisplayManager } from './services/displays';
import { PowerPointService } from './services/powerpoint';
import { WindowCaptureService } from './services/capture';
import { checkPdfCache, finalizePdfCache, savePdfCachePage } from './services/pdfCache';
import { openShowFileDialog, saveShowFileDialog } from './services/showStore';
import type { BgmTelemetry, EndAction, OutputCommand, OutputTelemetry, ShowFileData, SlideInfo } from '../src/shared/types';

// Must be called before app.whenReady()
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const devUrl = process.env.VITE_DEV_SERVER_URL;
const preloadPath = join(__dirname, 'preload.cjs');

let controlWindow: BrowserWindow | null = null;
let allowControlClose = false;
let closingDialogOpen = false;
const displayManager = new DisplayManager(preloadPath, isDev, devUrl);
const pptService = new PowerPointService();
const captureService = new WindowCaptureService();

function getMimeType(filePath: string): string {
  switch (extname(filePath).toLowerCase()) {
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.mov':
      return 'video/quicktime';
    case '.mkv':
      return 'video/x-matroska';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.pdf':
      return 'application/pdf';
    case '.mp3':
      return 'audio/mpeg';
    case '.wav':
      return 'audio/wav';
    case '.m4a':
    case '.aac':
      return 'audio/mp4';
    case '.ogg':
      return 'audio/ogg';
    case '.flac':
      return 'audio/flac';
    default:
      return 'application/octet-stream';
  }
}

function registerMediaProtocol(): void {
  protocol.handle('media', async (request) => {
    try {
      const url = new URL(request.url);
      const filePath = url.searchParams.get('path');
      if (!filePath || !existsSync(filePath)) {
        return new Response('Media file not found', { status: 404 });
      }

      const stat = statSync(filePath);
      const fileSize = stat.size;
      const mimeType = getMimeType(filePath);
      const rangeHeader = request.headers.get('range');

      if (rangeHeader) {
        const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
        if (!match) {
          return new Response('Invalid Range', { status: 416 });
        }
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;

        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
          return new Response('Range Not Satisfiable', {
            status: 416,
            headers: { 'Content-Range': `bytes */${fileSize}` },
          });
        }

        const chunkSize = end - start + 1;
        const nodeStream = createReadStream(filePath, { start, end });
        const webStream = Readable.toWeb(nodeStream) as ReadableStream;

        return new Response(webStream, {
          status: 206,
          headers: {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(chunkSize),
            'Content-Type': mimeType,
          },
        });
      }

      const nodeStream = createReadStream(filePath);
      const webStream = Readable.toWeb(nodeStream) as ReadableStream;

      return new Response(webStream, {
        status: 200,
        headers: {
          'Accept-Ranges': 'bytes',
          'Content-Length': String(fileSize),
          'Content-Type': mimeType,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return new Response(`Media stream error: ${msg}`, { status: 500 });
    }
  });
}

function getAppIconPath(): string | undefined {
  const candidate = app.isPackaged
    ? join(process.resourcesPath, 'icon.png')
    : join(__dirname, '../build/icon.png');
  return existsSync(candidate) ? candidate : undefined;
}

async function createControlWindow(): Promise<void> {
  controlWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    title: 'StageDesk — LED Wall AVP & PPT Switcher',
    icon: getAppIconPath(),
    backgroundColor: '#09090b',
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      webviewTag: true,
    },
  });

  controlWindow.on('close', (e) => {
    if (allowControlClose || !controlWindow) return;
    e.preventDefault();
    if (closingDialogOpen) return;
    closingDialogOpen = true;

    const isLive = displayManager.getOutputWindow() !== null;
    void dialog
      .showMessageBox(controlWindow, {
        type: isLive ? 'warning' : 'question',
        buttons: ['Cancel', 'Exit StageDesk'],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
        title: isLive ? 'Program Output Is LIVE' : 'Close StageDesk?',
        message: isLive ? 'Program Output is currently LIVE on your display.' : 'Close StageDesk?',
        detail: isLive
          ? 'Exiting now will immediately cut off your external LED wall / projector output.'
          : 'Any unsaved rundown or cue changes will be lost unless saved to a show file.',
      })
      .then((res) => {
        if (res.response === 1 && controlWindow) {
          allowControlClose = true;
          controlWindow.close();
        }
      })
      .finally(() => {
        closingDialogOpen = false;
      });
  });

  controlWindow.on('closed', () => {
    controlWindow = null;
    displayManager.closeOutput();
    captureService.closeInteractiveBrowser();
    void pptService.stopLivePpt();
  });

  if (isDev && devUrl) {
    await controlWindow.loadURL(`${devUrl}/index.html`);
  } else {
    await controlWindow.loadFile(join(__dirname, '../dist/index.html'));
  }
}

function registerIpcHandlers(): void {
  // Media file dialogs
  ipcMain.handle('media:select-files', async () => {
    const res = await dialog.showOpenDialog(controlWindow ?? undefined!, {
      title: 'Import AVP, PowerPoint, PDF & Image Media',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'All StageDesk Media',
          extensions: ['mp4', 'mov', 'webm', 'mkv', 'm4v', 'pptx', 'ppt', 'pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif'],
        },
        { name: 'AVP Videos', extensions: ['mp4', 'mov', 'webm', 'mkv', 'm4v'] },
        { name: 'PowerPoint & PDF Decks', extensions: ['pptx', 'ppt', 'pdf'] },
        { name: 'Images & Posters', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] },
      ],
    });
    return res.canceled ? [] : res.filePaths;
  });

  ipcMain.handle('media:select-images', async (_ev, multi = true) => {
    const res = await dialog.showOpenDialog(controlWindow ?? undefined!, {
      title: multi ? 'Select Images for Slideshow' : 'Select Logo / Image',
      properties: multi ? ['openFile', 'multiSelections'] : ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
    });
    return res.canceled ? [] : res.filePaths;
  });

  ipcMain.handle('media:select-standby', async () => {
    const res = await dialog.showOpenDialog(controlWindow ?? undefined!, {
      title: 'Select Standby Motion Video or Backdrop Image',
      properties: ['openFile'],
      filters: [
        { name: 'Standby Video or Image', extensions: ['mp4', 'webm', 'mov', 'm4v', 'png', 'jpg', 'jpeg', 'webp'] },
      ],
    });
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
  });

  ipcMain.handle('media:select-audio', async () => {
    const res = await dialog.showOpenDialog(controlWindow ?? undefined!, {
      title: 'Import Background Music (BGM) & Stingers',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio Files', extensions: ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'] }],
    });
    return res.canceled ? [] : res.filePaths;
  });

  // PDF Cache IPC
  ipcMain.handle('pdf:check-cache', (_ev, filePath: string) => checkPdfCache(filePath));
  ipcMain.handle('pdf:save-page', (_ev, cacheDir: string, pageIndex: number, pngBytes: Uint8Array) =>
    savePdfCachePage(cacheDir, pageIndex, pngBytes)
  );
  ipcMain.handle('pdf:finalize-cache', (_ev, cacheDir: string, filePath: string, slides: SlideInfo[]) =>
    finalizePdfCache(cacheDir, filePath, slides)
  );

  ipcMain.handle('media:check-exists', (_ev, paths: string[]) => {
    const result: Record<string, boolean> = {};
    for (const p of paths) {
      result[p] = existsSync(p);
    }
    return result;
  });

  // Show persistence
  ipcMain.handle('show:save', (_ev, data: ShowFileData, existingPath?: string | null) =>
    saveShowFileDialog(controlWindow, data, existingPath)
  );
  ipcMain.handle('show:open', () => openShowFileDialog(controlWindow));

  // Display management & duplicate-mode helper
  ipcMain.handle('displays:list', () => displayManager.getDisplays());
  ipcMain.handle('displays:topology', () => displayManager.getDisplayTopology());
  ipcMain.handle('displays:extend', () => displayManager.extendDisplays());
  ipcMain.handle('output:open', (_ev, options: { displayId: number | null; windowed: boolean }) =>
    displayManager.openOutput(options, () => {
      controlWindow?.webContents.send('output:closed');
    })
  );
  ipcMain.handle('output:close', () => displayManager.closeOutput());

  // Phase 3: Window Capture & Interactive Browser Pop-out
  ipcMain.handle('capture:list-windows', () => captureService.listCapturableWindows());
  ipcMain.handle('browser:open-interactive', (_ev, url: string) => captureService.openInteractiveBrowser(url));
  ipcMain.handle('browser:close-interactive', () => captureService.closeInteractiveBrowser());

  displayManager.onDisplaysChanged((displays) => {
    controlWindow?.webContents.send('displays:changed', displays);
  });

  // Output <-> Control Desk bridge
  ipcMain.on('output:command', (_ev, cmd: OutputCommand) => {
    const outWin = displayManager.getOutputWindow();
    if (outWin) {
      outWin.webContents.send('output:command', cmd);
    }
  });

  ipcMain.on('output:ready', () => {
    controlWindow?.webContents.send('output:ready');
  });

  ipcMain.on('output:telemetry', (_ev, telemetry: OutputTelemetry) => {
    controlWindow?.webContents.send('output:telemetry', telemetry);
  });

  ipcMain.on('output:bgm-telemetry', (_ev, telemetry: BgmTelemetry) => {
    controlWindow?.webContents.send('output:bgm-telemetry', telemetry);
  });

  ipcMain.on('output:video-ended', (_ev, payload: { mediaId?: string; cueId?: string; endAction?: EndAction }) => {
    controlWindow?.webContents.send('output:video-ended', payload);
  });

  // PowerPoint COM services
  ipcMain.handle('ppt:export', (_ev, mediaId: string, filePath: string, force?: boolean) =>
    pptService.exportPpt(
      mediaId,
      filePath,
      (progress) => {
        controlWindow?.webContents.send('ppt:export-progress', progress);
      },
      Boolean(force)
    )
  );

  ipcMain.handle('ppt:live-start', (_ev, mediaId: string, filePath: string, startSlide?: number) =>
    pptService.startLivePpt(mediaId, filePath, startSlide ?? 1)
  );

  ipcMain.handle('ppt:live-control', (_ev, action: 'next' | 'prev' | 'goto' | 'status', slide?: number) =>
    pptService.controlLivePpt(action, slide)
  );

  ipcMain.handle('ppt:live-stop', () => pptService.stopLivePpt());

  pptService.onLiveStatus((status) => {
    controlWindow?.webContents.send('ppt:live-status', status);
  });
}

app.whenReady().then(async () => {
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media');
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media');
  });
  registerMediaProtocol();
  registerIpcHandlers();
  await createControlWindow();
});

app.on('before-quit', () => {
  allowControlClose = true;
  displayManager.closeOutput();
  captureService.closeInteractiveBrowser();
  void pptService.stopLivePpt();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
