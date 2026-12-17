import { app, BrowserWindow, screen, type Display } from 'electron';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DisplayInfo, DisplayTopologyStatus } from '../../src/shared/types';

export class DisplayManager {
  private outputWindow: BrowserWindow | null = null;
  private onClosedCallback: (() => void) | null = null;

  constructor(private readonly preloadPath: string, private readonly isDev: boolean, private readonly devUrl?: string) {}

  getDisplays(): DisplayInfo[] {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d: Display, idx: number) => {
      const physicalWidth = Math.round(d.bounds.width * d.scaleFactor);
      const physicalHeight = Math.round(d.bounds.height * d.scaleFactor);
      const resLabel = `${physicalWidth}×${physicalHeight}`;

      return {
        id: d.id,
        label: d.label
          ? `Display ${idx + 1}: ${d.label} (${resLabel})${d.id === primaryId ? ' — Primary' : ''}`
          : `Display ${idx + 1} (${resLabel})${d.id === primaryId ? ' — Laptop / Primary' : ' — External HDMI / LED Wall'}`,
        bounds: { ...d.bounds },
        physicalWidth,
        physicalHeight,
        scaleFactor: d.scaleFactor,
        isPrimary: d.id === primaryId,
      };
    });
  }

  private countActivePhysicalMonitors(): Promise<number> {
    if (process.platform !== 'win32') {
      return Promise.resolve(screen.getAllDisplays().length);
    }

    return new Promise((resolve) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-Command',
          '@(Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorID -ErrorAction SilentlyContinue | Where-Object { $_.Active }).Count',
        ],
        { windowsHide: true, timeout: 4000 },
        (err, stdout) => {
          if (err) {
            resolve(screen.getAllDisplays().length);
            return;
          }
          const parsed = Number.parseInt(stdout.trim(), 10);
          resolve(Number.isFinite(parsed) && parsed > 0 ? parsed : screen.getAllDisplays().length);
        }
      );
    });
  }

  async getDisplayTopology(): Promise<DisplayTopologyStatus> {
    const displays = this.getDisplays();
    const physicalMonitorCount = await this.countActivePhysicalMonitors();
    return {
      displays,
      physicalMonitorCount,
      likelyDuplicateMode: physicalMonitorCount > displays.length && displays.length === 1,
    };
  }

  async extendDisplays(): Promise<DisplayTopologyStatus> {
    if (process.platform === 'win32') {
      const displaySwitch = join(process.env.WINDIR || 'C:\\Windows', 'System32', 'DisplaySwitch.exe');
      if (existsSync(displaySwitch)) {
        await new Promise<void>((resolve) => {
          execFile(displaySwitch, ['/extend'], { windowsHide: true, timeout: 5000 }, () => resolve());
        });
        // Give Windows DWM ~1.4s to update display bounds
        await new Promise((r) => setTimeout(r, 1400));
      }
    }
    return this.getDisplayTopology();
  }

  getOutputWindow(): BrowserWindow | null {
    if (this.outputWindow && !this.outputWindow.isDestroyed()) {
      return this.outputWindow;
    }
    return null;
  }

  onDisplaysChanged(cb: (displays: DisplayInfo[]) => void): void {
    const emit = () => cb(this.getDisplays());
    screen.on('display-added', emit);
    screen.on('display-removed', emit);
    screen.on('display-metrics-changed', emit);
  }

  async openOutput(
    options: { displayId: number | null; windowed: boolean },
    onClosed: () => void
  ): Promise<{ ok: boolean; error?: string }> {
    this.onClosedCallback = onClosed;

    if (this.outputWindow && !this.outputWindow.isDestroyed()) {
      const oldWin = this.outputWindow;
      this.outputWindow = null;
      oldWin.removeAllListeners('closed');
      oldWin.close();
    }

    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();

    let targetDisplay = displays.find((d) => d.id === options.displayId);
    if (!targetDisplay) {
      targetDisplay = displays.find((d) => d.id !== primary.id) ?? primary;
    }

    const isWindowed = options.windowed;

    const iconCandidate = app.isPackaged
      ? join(process.resourcesPath, 'icon.png')
      : join(__dirname, '../build/icon.png');

    const win = new BrowserWindow({
      x: isWindowed ? primary.bounds.x + 80 : targetDisplay.bounds.x,
      y: isWindowed ? primary.bounds.y + 80 : targetDisplay.bounds.y,
      width: isWindowed ? 960 : targetDisplay.bounds.width,
      height: isWindowed ? 540 : targetDisplay.bounds.height,
      frame: isWindowed,
      title: 'StageDesk — Program Output (Test Window)',
      icon: existsSync(iconCandidate) ? iconCandidate : undefined,
      resizable: isWindowed,
      movable: isWindowed,
      skipTaskbar: !isWindowed,
      alwaysOnTop: !isWindowed,
      autoHideMenuBar: true,
      backgroundColor: '#000000',
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
        webviewTag: true,
      },
    });

    if (!isWindowed) {
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setBounds(targetDisplay.bounds);
    }

    win.on('closed', () => {
      if (this.outputWindow === win) {
        this.outputWindow = null;
        this.onClosedCallback?.();
      }
    });

    // Emergency escape hatch: pressing Esc on the output window always closes it safely
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape') {
        event.preventDefault();
        if (!win.isDestroyed()) {
          win.close();
        }
      }
    });

    this.outputWindow = win;

    if (this.isDev && this.devUrl) {
      await win.loadURL(`${this.devUrl}/output.html`);
    } else {
      await win.loadFile(join(__dirname, '../dist/output.html'));
    }

    win.showInactive();
    if (!isWindowed) {
      win.setBounds(targetDisplay.bounds);
    }

    return { ok: true };
  }

  closeOutput(): { ok: boolean } {
    if (this.outputWindow && !this.outputWindow.isDestroyed()) {
      this.outputWindow.close();
      this.outputWindow = null;
    }
    return { ok: true };
  }
}
