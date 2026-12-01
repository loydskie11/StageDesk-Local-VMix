import { app, BrowserWindow, screen, type Display } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DisplayInfo } from '../../src/shared/types';

export class DisplayManager {
  private outputWindow: BrowserWindow | null = null;
  private onClosedCallback: (() => void) | null = null;

  constructor(private readonly preloadPath: string, private readonly isDev: boolean, private readonly devUrl?: string) {}

  getDisplays(): DisplayInfo[] {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d: Display, idx: number) => ({
      id: d.id,
      label: d.label
        ? `Display ${idx + 1}: ${d.label} (${d.bounds.width}×${d.bounds.height})${d.id === primaryId ? ' — Primary' : ''}`
        : `Display ${idx + 1} (${d.bounds.width}×${d.bounds.height})${d.id === primaryId ? ' — Laptop / Primary' : ' — External HDMI / LED Wall'}`,
      bounds: { ...d.bounds },
      scaleFactor: d.scaleFactor,
      isPrimary: d.id === primaryId,
    }));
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

    // Close existing output window if open so we snap cleanly to new target display/mode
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
      // Prefer first non-primary external display if available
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
      // Enforce exact display bounds after show on Windows high-DPI displays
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
