import { describe, expect, it, vi } from 'vitest';
import {
  applyLayerCrossfadeTransition,
  type CrossfadeAnimation,
  type CrossfadeElement,
} from '../transition';

describe('applyLayerCrossfadeTransition', () => {
  it('cuts immediately when durationMs <= 16 or animate is unavailable', () => {
    const el: CrossfadeElement = { style: { opacity: '0' } };
    const prevAnim: CrossfadeAnimation = { cancel: vi.fn() };

    const anim = applyLayerCrossfadeTransition(el, true, 0, prevAnim);
    expect(prevAnim.cancel).toHaveBeenCalledTimes(1);
    expect(anim).toBeNull();
    expect(el.style.opacity).toBe('1');
  });

  it('starts incoming active layer from opacity 0 and fades to 1 over durationMs', async () => {
    let resolveFinish!: () => void;
    const finished = new Promise<void>((res) => {
      resolveFinish = res;
    });
    const mockAnim: CrossfadeAnimation = { finished, cancel: vi.fn() };
    const animate = vi.fn(() => mockAnim);
    const el: CrossfadeElement = { style: { opacity: '1' }, animate };

    const anim = applyLayerCrossfadeTransition(el, true, 1500, null);
    expect(el.style.opacity).toBe('0');
    expect(animate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], {
      duration: 1500,
      easing: 'ease-in-out',
      fill: 'forwards',
    });

    resolveFinish();
    await finished;
    expect(el.style.opacity).toBe('1');
    expect(mockAnim.cancel).toHaveBeenCalledTimes(1);
    expect(anim).toBe(mockAnim);
  });

  it('keeps outgoing inactive layer visible during dissolve then hides it after completion', async () => {
    let resolveFinish!: () => void;
    const finished = new Promise<void>((res) => {
      resolveFinish = res;
    });
    const mockAnim: CrossfadeAnimation = { finished, cancel: vi.fn() };
    const animate = vi.fn(() => mockAnim);
    const el: CrossfadeElement = { style: { opacity: '0' }, animate };

    applyLayerCrossfadeTransition(el, false, 1500, null);
    expect(el.style.opacity).toBe('1');
    expect(animate).toHaveBeenCalledWith(
      [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.98 },
        { opacity: 0, offset: 1 },
      ],
      { duration: 1540, easing: 'linear', fill: 'forwards' }
    );

    resolveFinish();
    await finished;
    expect(el.style.opacity).toBe('0');
    expect(mockAnim.cancel).toHaveBeenCalledTimes(1);
  });
});
