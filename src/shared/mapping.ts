import type { CustomPixelRect, OutputConfig, ScaleMode } from './types';

export interface StageViewportStyle {
  left: string;
  top: string;
  width: string;
  height: string;
}

export const LED_PRESETS: Array<{ label: string; rect: CustomPixelRect }> = [
  { label: 'Full HD (1920×1080)', rect: { x: 0, y: 0, width: 1920, height: 1080 } },
  { label: 'HD (1280×720)', rect: { x: 0, y: 0, width: 1280, height: 720 } },
  { label: 'LED Wall (1280×768)', rect: { x: 0, y: 0, width: 1280, height: 768 } },
  { label: 'LED Wall (1536×768)', rect: { x: 0, y: 0, width: 1536, height: 768 } },
  { label: 'Ultrawide LED (1920×640)', rect: { x: 0, y: 0, width: 1920, height: 640 } },
];

/**
 * Clamp a custom pixel mapping rect so width/height stay positive and valid.
 */
export function clampCustomRect(
  rect: CustomPixelRect,
  maxBounds?: { width: number; height: number }
): CustomPixelRect {
  const safeX = Number.isFinite(rect.x) ? Math.max(0, Math.round(rect.x)) : 0;
  const safeY = Number.isFinite(rect.y) ? Math.max(0, Math.round(rect.y)) : 0;
  let safeW = Number.isFinite(rect.width) ? Math.max(64, Math.round(rect.width)) : 1920;
  let safeH = Number.isFinite(rect.height) ? Math.max(64, Math.round(rect.height)) : 1080;

  if (maxBounds) {
    const maxW = Math.max(64, Math.round(maxBounds.width));
    const maxH = Math.max(64, Math.round(maxBounds.height));
    const clampedX = Math.min(safeX, Math.max(0, maxW - 64));
    const clampedY = Math.min(safeY, Math.max(0, maxH - 64));
    safeW = Math.min(safeW, maxW - clampedX);
    safeH = Math.min(safeH, maxH - clampedY);
    return { x: clampedX, y: clampedY, width: safeW, height: safeH };
  }

  return { x: safeX, y: safeY, width: safeW, height: safeH };
}

/**
 * Compute CSS positioning for the output stage container on Display 2.
 */
export function getStageViewportStyle(config: Pick<OutputConfig, 'mappingMode' | 'customRect'>): StageViewportStyle {
  if (config.mappingMode === 'custom') {
    const r = clampCustomRect(config.customRect);
    return {
      left: `${r.x}px`,
      top: `${r.y}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    };
  }
  return {
    left: '0px',
    top: '0px',
    width: '100%',
    height: '100%',
  };
}

/**
 * Convert StageDesk ScaleMode to CSS object-fit value.
 */
export function scaleModeToObjectFit(scaleMode: ScaleMode): 'contain' | 'cover' | 'fill' {
  switch (scaleMode) {
    case 'cover':
      return 'cover';
    case 'stretch':
      return 'fill';
    case 'contain':
    default:
      return 'contain';
  }
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatTimecodeTenths(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const clamped = Math.round(seconds * 10) / 10;
  const whole = Math.floor(clamped);
  const tenths = Math.round((clamped - whole) * 10);
  const base = formatTimecode(whole);
  return tenths === 0 ? base : `${base}.${tenths}`;
}

export const MIN_TRIM_SPAN_SEC = 0.5;

export interface NormalizedTrimRange {
  startSec: number;
  endSec: number | undefined;
  durationSec: number;
  isTrimmed: boolean;
}

/**
 * Clamp and normalize non-destructive video trim In/Out bounds safely.
 */
export function normalizeTrimRange(
  trimStartSec?: number,
  trimEndSec?: number,
  totalDuration?: number
): NormalizedTrimRange {
  const safeTotal =
    typeof totalDuration === 'number' && Number.isFinite(totalDuration) && totalDuration > 0
      ? totalDuration
      : undefined;
  const rawStart =
    typeof trimStartSec === 'number' && Number.isFinite(trimStartSec) && trimStartSec >= 0
      ? trimStartSec
      : 0;

  if (safeTotal !== undefined) {
    const minSpan = Math.min(MIN_TRIM_SPAN_SEC, safeTotal);
    const startSec = Math.round(Math.min(rawStart, Math.max(0, safeTotal - minSpan)) * 10) / 10;
    const rawEnd =
      typeof trimEndSec === 'number' && Number.isFinite(trimEndSec) && trimEndSec > 0
        ? Math.min(trimEndSec, safeTotal)
        : safeTotal;
    const endSec =
      Math.round(Math.max(Math.min(safeTotal, startSec + minSpan), rawEnd) * 10) / 10;
    const isTrimmed = startSec > 0.05 || endSec < safeTotal - 0.05;
    return {
      startSec,
      endSec,
      durationSec: Math.max(0, Math.round((endSec - startSec) * 10) / 10),
      isTrimmed,
    };
  }

  const startSec = Math.round(rawStart * 10) / 10;
  const endSec =
    typeof trimEndSec === 'number' && Number.isFinite(trimEndSec) && trimEndSec > startSec + 0.1
      ? Math.round(trimEndSec * 10) / 10
      : undefined;

  return {
    startSec,
    endSec,
    durationSec: endSec !== undefined ? Math.max(0, Math.round((endSec - startSec) * 10) / 10) : 0,
    isTrimmed: startSec > 0.05 || endSec !== undefined,
  };
}

export function buildMediaUrl(filePath: string): string {
  // Encode absolute Windows file path safely for custom media://local/ protocol
  return `media://local/?path=${encodeURIComponent(filePath)}`;
}
