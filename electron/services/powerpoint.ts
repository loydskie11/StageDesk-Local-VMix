import { app, desktopCapturer } from 'electron';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { LivePptStatus, PptExportProgressEvent, PptExportResult, SlideInfo } from '../../src/shared/types';

interface PendingCommand {
  resolve: (val: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

export class PowerPointService {
  private liveWorker: ChildProcessWithoutNullStreams | null = null;
  private liveStatus: LivePptStatus = {
    running: false,
    mediaId: null,
    filePath: null,
    sourceId: null,
    currentSlide: 1,
    totalSlides: 0,
  };
  private reqCounter = 0;
  private pending = new Map<number, PendingCommand>();
  private statusListeners = new Set<(status: LivePptStatus) => void>();

  private getScriptsDir(): string {
    if (app.isPackaged) {
      return join(process.resourcesPath, 'scripts');
    }
    return join(__dirname, 'scripts');
  }

  private getCacheDir(filePath: string): string {
    const stat = statSync(filePath);
    const sig = `${filePath}|${stat.size}|${Math.floor(stat.mtimeMs)}`;
    const hash = createHash('sha1').update(sig).digest('hex').slice(0, 16);
    const cacheRoot = join(app.getPath('userData'), 'ppt-cache');
    mkdirSync(cacheRoot, { recursive: true });
    return join(cacheRoot, hash);
  }

  onLiveStatus(cb: (status: LivePptStatus) => void): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  private emitLiveStatus(): void {
    const snapshot = { ...this.liveStatus };
    for (const cb of this.statusListeners) {
      cb(snapshot);
    }
  }

  async exportPpt(
    mediaId: string,
    filePath: string,
    onProgress: (ev: PptExportProgressEvent) => void,
    force = false
  ): Promise<PptExportResult> {
    if (!existsSync(filePath)) {
      return { success: false, slides: [], slideCount: 0, error: `File not found: ${filePath}` };
    }

    const outDir = this.getCacheDir(filePath);
    const manifestPath = join(outDir, 'manifest.json');

    // Return cached slides immediately if already exported for this exact file version
    if (!force && existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
          slideCount: number;
          slides: SlideInfo[];
        };
        if (
          Array.isArray(manifest.slides) &&
          manifest.slides.length > 0 &&
          manifest.slides.every((s) => existsSync(s.imagePath))
        ) {
          return {
            success: true,
            slides: manifest.slides,
            slideCount: manifest.slideCount,
            cached: true,
          };
        }
      } catch {
        // Fall through to re-export if cache is corrupt
      }
    }

    const scriptPath = join(this.getScriptsDir(), 'ppt-export.ps1');

    return new Promise<PptExportResult>((resolve) => {
      const child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          scriptPath,
          '-InputPath',
          filePath,
          '-OutputDir',
          outDir,
          '-ExportWidth',
          '1920',
        ],
        { windowsHide: true }
      );

      let buffer = '';
      let stderrText = '';
      let settled = false;

      const finish = (res: PptExportResult) => {
        if (settled) return;
        settled = true;
        resolve(res);
      };

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        buffer += chunk;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('{')) continue;
          try {
            const ev = JSON.parse(line) as Record<string, unknown>;
            if (ev.event === 'progress') {
              onProgress({
                mediaId,
                current: Number(ev.current ?? 0),
                total: Number(ev.total ?? 0),
              });
            } else if (ev.event === 'done') {
              const slides = Array.isArray(ev.slides) ? (ev.slides as SlideInfo[]) : [];
              finish({
                success: true,
                slides,
                slideCount: Number(ev.slideCount ?? slides.length),
                cached: false,
              });
            } else if (ev.event === 'error') {
              finish({
                success: false,
                slides: [],
                slideCount: 0,
                error: String(ev.message ?? 'Unknown PowerPoint export error'),
              });
            }
          } catch {
            // Ignore non-JSON stdout noise
          }
        }
      });

      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk: string) => {
        stderrText += chunk;
      });

      child.on('error', (err) => {
        finish({
          success: false,
          slides: [],
          slideCount: 0,
          error: `Failed to launch PowerShell exporter: ${err.message}`,
        });
      });

      child.on('close', (code) => {
        if (!settled) {
          finish({
            success: false,
            slides: [],
            slideCount: 0,
            error: stderrText.trim() || `PowerPoint exporter exited with code ${code}`,
          });
        }
      });
    });
  }

  private async findPowerPointWindowSource(fileName: string, caption?: string): Promise<string | null> {
    const cleanName = fileName.replace(/\.[^.]+$/, '').toLowerCase();
    const cleanCaption = (caption ?? '').toLowerCase();

    for (let attempt = 0; attempt < 8; attempt++) {
      const sources = await desktopCapturer.getSources({
        types: ['window'],
        thumbnailSize: { width: 1, height: 1 },
      });

      const match =
        sources.find((s) => cleanCaption && s.name.toLowerCase().includes(cleanCaption)) ||
        sources.find(
          (s) =>
            s.name.toLowerCase().includes('powerpoint slide show') &&
            s.name.toLowerCase().includes(cleanName)
        ) ||
        sources.find((s) => s.name.toLowerCase().includes('powerpoint slide show'));

      if (match) return match.id;
      await new Promise((r) => setTimeout(r, 250));
    }

    return null;
  }

  async startLivePpt(mediaId: string, filePath: string, startSlide = 1): Promise<LivePptStatus> {
    await this.stopLivePpt();

    if (!existsSync(filePath)) {
      this.liveStatus = {
        running: false,
        mediaId: null,
        filePath: null,
        sourceId: null,
        currentSlide: 1,
        totalSlides: 0,
        error: `File not found: ${filePath}`,
      };
      this.emitLiveStatus();
      return { ...this.liveStatus };
    }

    const scriptPath = join(this.getScriptsDir(), 'ppt-live-worker.ps1');

    return new Promise<LivePptStatus>((resolve) => {
      const child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          scriptPath,
          '-InputPath',
          filePath,
          '-StartSlide',
          String(Math.max(1, startSlide)),
        ],
        { windowsHide: true }
      );

      this.liveWorker = child;
      let buffer = '';
      let readySettled = false;

      const finishReady = (status: LivePptStatus) => {
        if (readySettled) return;
        readySettled = true;
        this.liveStatus = status;
        this.emitLiveStatus();
        resolve({ ...status });
      };

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        buffer += chunk;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('{')) continue;
          try {
            const ev = JSON.parse(line) as Record<string, unknown>;
            if (ev.event === 'ready') {
              const fileName = String(ev.fileName ?? basename(filePath));
              const caption = String(ev.caption ?? '');
              void this.findPowerPointWindowSource(fileName, caption).then((sourceId) => {
                finishReady({
                  running: true,
                  mediaId,
                  filePath,
                  sourceId,
                  currentSlide: Number(ev.currentSlide ?? 1),
                  totalSlides: Number(ev.totalSlides ?? 0),
                  error: sourceId ? undefined : 'PowerPoint slideshow opened, but window capture source was not detected.',
                });
              });
            } else if (ev.event === 'response') {
              const reqId = Number(ev.reqId);
              const pending = this.pending.get(reqId);
              if (pending) {
                clearTimeout(pending.timer);
                this.pending.delete(reqId);
                pending.resolve(ev);
              }
            } else if (ev.event === 'error') {
              finishReady({
                running: false,
                mediaId: null,
                filePath: null,
                sourceId: null,
                currentSlide: 1,
                totalSlides: 0,
                error: String(ev.message ?? 'PowerPoint Live Mode failed to start.'),
              });
            }
          } catch {
            // Ignore non-JSON lines
          }
        }
      });

      child.on('close', () => {
        if (this.liveWorker === child) {
          this.liveWorker = null;
          for (const [, pending] of this.pending) {
            clearTimeout(pending.timer);
            pending.reject(new Error('PowerPoint Live worker exited.'));
          }
          this.pending.clear();
          if (!readySettled) {
            finishReady({
              running: false,
              mediaId: null,
              filePath: null,
              sourceId: null,
              currentSlide: 1,
              totalSlides: 0,
              error: 'PowerPoint Live Mode closed unexpectedly.',
            });
          } else if (this.liveStatus.running) {
            this.liveStatus = {
              running: false,
              mediaId: null,
              filePath: null,
              sourceId: null,
              currentSlide: 1,
              totalSlides: 0,
            };
            this.emitLiveStatus();
          }
        }
      });
    });
  }

  private sendWorkerCommand(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.liveWorker || this.liveWorker.killed) {
      return Promise.reject(new Error('Live PowerPoint worker is not running.'));
    }
    const reqId = ++this.reqCounter;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(reqId);
        reject(new Error('Live PowerPoint command timed out.'));
      }, 6000);
      this.pending.set(reqId, { resolve, reject, timer });
      this.liveWorker!.stdin.write(`${JSON.stringify({ ...payload, reqId })}\n`);
    });
  }

  async controlLivePpt(action: 'next' | 'prev' | 'goto' | 'status', slide?: number): Promise<LivePptStatus> {
    if (!this.liveWorker || !this.liveStatus.running) {
      return { ...this.liveStatus };
    }
    try {
      const resp = await this.sendWorkerCommand({ cmd: action, slide });
      if (resp.ok) {
        this.liveStatus = {
          ...this.liveStatus,
          currentSlide: Number(resp.currentSlide ?? this.liveStatus.currentSlide),
          totalSlides: Number(resp.totalSlides ?? this.liveStatus.totalSlides),
          error: undefined,
        };
      } else {
        this.liveStatus = {
          ...this.liveStatus,
          error: String(resp.error ?? 'Command failed'),
        };
      }
      this.emitLiveStatus();
      return { ...this.liveStatus };
    } catch (err) {
      this.liveStatus = {
        ...this.liveStatus,
        error: err instanceof Error ? err.message : String(err),
      };
      this.emitLiveStatus();
      return { ...this.liveStatus };
    }
  }

  async stopLivePpt(): Promise<LivePptStatus> {
    if (this.liveWorker && !this.liveWorker.killed) {
      const worker = this.liveWorker;
      try {
        await this.sendWorkerCommand({ cmd: 'quit' });
      } catch {
        try {
          worker.kill();
        } catch {}
      }
      this.liveWorker = null;
    }
    this.liveStatus = {
      running: false,
      mediaId: null,
      filePath: null,
      sourceId: null,
      currentSlide: 1,
      totalSlides: 0,
    };
    this.emitLiveStatus();
    return { ...this.liveStatus };
  }
}
