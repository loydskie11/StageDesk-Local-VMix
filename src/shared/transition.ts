export interface CrossfadeAnimation {
  readonly playState?: string;
  readonly finished?: Promise<unknown>;
  cancel: () => void;
}

export interface CrossfadeElement {
  style: { opacity: string };
  animate?: (
    keyframes: Array<{ opacity: number; offset?: number }>,
    options: { duration: number; easing: string; fill: 'forwards' }
  ) => CrossfadeAnimation;
}

/**
 * Runs a compositor-safe A/B crossfade animation on a layer wrapper using the
 * Web Animations API inside useLayoutEffect so frame 0 never flashes opaque.
 */
export function applyLayerCrossfadeTransition(
  el: CrossfadeElement | null,
  isActive: boolean,
  durationMs: number,
  prevAnim: CrossfadeAnimation | null
): CrossfadeAnimation | null {
  prevAnim?.cancel();

  if (!el) return null;

  const targetOpacity = isActive ? '1' : '0';

  if (durationMs <= 16 || typeof el.animate !== 'function') {
    el.style.opacity = targetOpacity;
    return null;
  }

  let anim: CrossfadeAnimation;

  if (isActive) {
    el.style.opacity = '0';
    anim = el.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: durationMs, easing: 'ease-in-out', fill: 'forwards' }
    );
  } else {
    // Keep the outgoing layer visible underneath while the incoming layer dissolves over it, then hide.
    el.style.opacity = '1';
    anim = el.animate(
      [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.98 },
        { opacity: 0, offset: 1 },
      ],
      { duration: durationMs + 40, easing: 'linear', fill: 'forwards' }
    );
  }

  anim.finished?.then(
    () => {
      el.style.opacity = targetOpacity;
      anim.cancel();
    },
    () => {
      // Cancelled mid-transition; next transition owns opacity.
    }
  );

  return anim;
}
