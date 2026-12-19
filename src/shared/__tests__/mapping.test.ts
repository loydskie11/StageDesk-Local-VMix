import { describe, expect, it } from 'vitest';
import {
  buildMediaUrl,
  clampCustomRect,
  formatTimecode,
  formatTimecodeTenths,
  getStageViewportStyle,
  normalizeTrimRange,
  scaleModeToObjectFit,
} from '../mapping';

describe('LED mapping & geometry helpers', () => {
  it('clamps custom pixel regions safely within display bounds', () => {
    expect(clampCustomRect({ x: -20, y: -10, width: 30, height: 10 })).toEqual({
      x: 0,
      y: 0,
      width: 64,
      height: 64,
    });

    expect(
      clampCustomRect({ x: 1000, y: 500, width: 1920, height: 1080 }, { width: 1920, height: 1080 })
    ).toEqual({
      x: 1000,
      y: 500,
      width: 920,
      height: 580,
    });
  });

  it('computes viewport CSS for full display vs custom LED region', () => {
    expect(
      getStageViewportStyle({
        mappingMode: 'full',
        customRect: { x: 10, y: 20, width: 1280, height: 768 },
      })
    ).toEqual({
      left: '0px',
      top: '0px',
      width: '100%',
      height: '100%',
    });

    expect(
      getStageViewportStyle({
        mappingMode: 'custom',
        customRect: { x: 0, y: 0, width: 1280, height: 768 },
      })
    ).toEqual({
      left: '0px',
      top: '0px',
      width: '1280px',
      height: '768px',
    });
  });

  it('maps ScaleMode to CSS object-fit correctly', () => {
    expect(scaleModeToObjectFit('contain')).toBe('contain');
    expect(scaleModeToObjectFit('cover')).toBe('cover');
    expect(scaleModeToObjectFit('stretch')).toBe('fill');
  });

  it('formats timecodes cleanly for short and hour-long AVPs', () => {
    expect(formatTimecode(0)).toBe('00:00');
    expect(formatTimecode(65)).toBe('01:05');
    expect(formatTimecode(3661)).toBe('01:01:01');
    expect(formatTimecode(-5)).toBe('00:00');
  });

  it('encodes Windows file paths cleanly for media:// protocol', () => {
    const url = buildMediaUrl('C:\\School Events\\Prayer AVP #1.mp4');
    expect(url).toBe('media://local/?path=C%3A%5CSchool%20Events%5CPrayer%20AVP%20%231.mp4');
  });

  it('normalizes non-destructive trim bounds and tenth-second formatting', () => {
    expect(formatTimecodeTenths(12)).toBe('00:12');
    expect(formatTimecodeTenths(12.5)).toBe('00:12.5');
    expect(normalizeTrimRange(undefined, undefined, 120)).toEqual({
      startSec: 0,
      endSec: 120,
      durationSec: 120,
      isTrimmed: false,
    });
    expect(normalizeTrimRange(32.5, 95, 120)).toEqual({
      startSec: 32.5,
      endSec: 95,
      durationSec: 62.5,
      isTrimmed: true,
    });
    // Clamps Out >= In + 0.5s minimum span
    expect(normalizeTrimRange(119.9, 120, 120)).toEqual({
      startSec: 119.5,
      endSec: 120,
      durationSec: 0.5,
      isTrimmed: true,
    });
  });
});
