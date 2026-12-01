import { app, BrowserWindow, dialog, ipcMain, protocol } from 'electron';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';
import { DisplayManager } from './services/displays';
import { PowerPointService } from './services/powerpoint';
import { openShowFileDialog, saveShowFileDialog } from './services/showStore';
import type { EndAction, OutputCommand, OutputTelemetry, ShowFileData } from '../src/shared/types';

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
const displayManager = new DisplayManager(preloadPath, isDev, devUrl);
const pptService = new PowerPointService();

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

async function createControlWindow(): Promise<void> {
  controlWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    title: 'StageDesk — LED Wall AVP & PPT Switcher',
    backgroundColor: '#09090b',
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  controlWindow.on('closed', () => {
    controlWindow = null;
    displayManager.closeOutput();
    void pptService.stopLivePpt();
  });

  if (isDev && devUrl) {
    await controlWindow.loadURL(`${devUrl}/index.html`);
  } else {
    await controlWindow.loadFile(join(__dirname, '../dist/index.html'));
  }
}

function registerIpcHandlers(): void {
  // Media file dialog
  ipcMain.handle('media:select-files', async () => {
    const res = await dialog.showOpenDialog(controlWindow ?? undefined!, {
      title: 'Import AVP Videos & PowerPoint Decks',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'AVP & PowerPoint Media', extensions: ['mp4', 'mov', 'webm', 'mkv', 'm4v', 'pptx', 'ppt'] },
        { name: 'AVP Videos', extensions: ['mp4', 'mov', 'webm', 'mkv', 'm4v'] },
        { name: 'PowerPoint Presentations', extensions: ['pptx', 'ppt'] },
      ],
    });
    return res.canceled ? [] : res.filePaths;
  });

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

  // Display management
  ipcMain.handle('displays:list', () => displayManager.getDisplays());
  ipcMain.handle('output:open', (_ev, options: { displayId: number | null; windowed: boolean }) =>
    displayManager.openOutput(options, () => {
      controlWindow?.webContents.send('output:closed');
    })
  );
  ipcMain.handle('output:close', () => displayManager.closeOutput());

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
  registerMediaProtocol();
  registerIpcHandlers();
  await createControlWindow();
});

app.on('before-quit', () => {
  displayManager.closeOutput();
  void pptService.stopLivePpt();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
