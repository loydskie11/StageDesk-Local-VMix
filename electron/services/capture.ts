import { app, BrowserWindow, desktopCapturer } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { CapturableWindowInfo } from '../../src/shared/types';

const BROWSER_KEYWORDS = ['google chrome', 'chrome', 'microsoft edge', 'edge', 'firefox', 'brave', 'opera', 'browser'];

export class WindowCaptureService {
  private interactiveBrowserWin: BrowserWindow | null = null;

  async listCapturableWindows(): Promise<CapturableWindowInfo[]> {
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: false,
    });

    const filtered: CapturableWindowInfo[] = [];

    for (const s of sources) {
      const name = (s.name || '').trim();
      if (!name) continue;
      // Exclude StageDesk's own Program Output window to prevent feedback loops
      if (name.startsWith('StageDesk — Program Output')) continue;

      const size = s.thumbnail.getSize();
      if (size.width === 0 || size.height === 0) continue;

      const lower = name.toLowerCase();
      const isBrowser = BROWSER_KEYWORDS.some((kw) => lower.includes(kw));

      filtered.push({
        id: s.id,
        name,
        thumbnailDataUrl: s.thumbnail.toDataURL(),
        isBrowser,
      });
    }

    // Prioritize Google Chrome & other browsers at the top of the list
    filtered.sort((a, b) => {
      if (a.isBrowser !== b.isBrowser) return a.isBrowser ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return filtered;
  }

  async openInteractiveBrowser(
    rawUrl: string
  ): Promise<{ ok: boolean; sourceId?: string; title?: string; error?: string }> {
    try {
      const url = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;

      if (this.interactiveBrowserWin && !this.interactiveBrowserWin.isDestroyed()) {
        await this.interactiveBrowserWin.loadURL(url);
        this.interactiveBrowserWin.show();
        return {
          ok: true,
          sourceId: this.interactiveBrowserWin.getMediaSourceId(),
          title: this.interactiveBrowserWin.getTitle() || 'StageDesk Interactive Browser',
        };
      }

      const iconCandidate = app.isPackaged
        ? join(process.resourcesPath, 'icon.png')
        : join(__dirname, '../build/icon.png');

      const win = new BrowserWindow({
        width: 1280,
        height: 760,
        title: 'StageDesk Interactive Browser (Live Captured)',
        icon: existsSync(iconCandidate) ? iconCandidate : undefined,
        autoHideMenuBar: true,
        backgroundColor: '#000000',
        webPreferences: {
          partition: 'persist:stagedesk-browser',
          contextIsolation: true,
          nodeIntegration: false,
          backgroundThrottling: false,
        },
      });

      win.on('closed', () => {
        if (this.interactiveBrowserWin === win) {
          this.interactiveBrowserWin = null;
        }
      });

      this.interactiveBrowserWin = win;
      await win.loadURL(url);

      return {
        ok: true,
        sourceId: win.getMediaSourceId(),
        title: win.getTitle() || 'StageDesk Interactive Browser',
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  closeInteractiveBrowser(): { ok: boolean } {
    if (this.interactiveBrowserWin && !this.interactiveBrowserWin.isDestroyed()) {
      this.interactiveBrowserWin.close();
      this.interactiveBrowserWin = null;
    }
    return { ok: true };
  }
}
