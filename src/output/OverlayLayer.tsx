import React from 'react';
import type { LayerContent, LowerThirdAccent, OverlayState } from '../shared/types';
import { buildMediaUrl, scaleModeToObjectFit } from '../shared/mapping';

interface OverlayLayerProps {
  overlays: OverlayState;
  activeLayerKind: LayerContent['kind'];
  transitionDurationMs: number;
  compact?: boolean; // true when rendered inside the small Program mini-monitor
}

const ACCENT_MAP: Record<LowerThirdAccent, { bar: string; badge: string; border: string; text: string }> = {
  emerald: {
    bar: 'bg-emerald-400',
    badge: 'bg-emerald-400',
    border: 'border-emerald-400/40',
    text: 'text-emerald-300',
  },
  amber: {
    bar: 'bg-amber-400',
    badge: 'bg-amber-400',
    border: 'border-amber-400/40',
    text: 'text-amber-300',
  },
  sky: {
    bar: 'bg-sky-400',
    badge: 'bg-sky-400',
    border: 'border-sky-400/40',
    text: 'text-sky-300',
  },
  red: {
    bar: 'bg-red-500',
    badge: 'bg-red-500',
    border: 'border-red-500/40',
    text: 'text-red-300',
  },
  violet: {
    bar: 'bg-violet-400',
    badge: 'bg-violet-400',
    border: 'border-violet-400/40',
    text: 'text-violet-300',
  },
};

export const OverlayLayer: React.FC<OverlayLayerProps> = ({
  overlays,
  activeLayerKind,
  transitionDurationMs,
  compact = false,
}) => {
  const { standby, logo, lowerThird } = overlays;

  const showStandby =
    Boolean(standby.filePath) &&
    (standby.enabled || (standby.showWhenBlank && activeLayerKind === 'black'));

  const activePreset =
    lowerThird.presets.find((p) => p.id === lowerThird.activePresetId) ?? lowerThird.presets[0] ?? null;
  const showLowerThird = Boolean(lowerThird.enabled && activePreset);
  const accent = ACCENT_MAP[activePreset?.accent ?? 'emerald'];

  const margin = compact ? Math.max(6, Math.round(logo.marginPx * 0.35)) : logo.marginPx;
  const logoPosStyle: React.CSSProperties = {
    width: `${logo.sizePercent}%`,
    opacity: logo.enabled && logo.filePath ? logo.opacity : 0,
    transition: 'opacity 350ms ease',
    ...(logo.position === 'top-left' && { top: `${margin}px`, left: `${margin}px` }),
    ...(logo.position === 'top-right' && { top: `${margin}px`, right: `${margin}px` }),
    ...(logo.position === 'bottom-left' && { bottom: `${margin}px`, left: `${margin}px` }),
    ...(logo.position === 'bottom-right' && { bottom: `${margin}px`, right: `${margin}px` }),
  };

  return (
    <>
      {/* STANDBY MOTION / BACKDROP LAYER (z-25: sits above A/B layers when active, below Logo/L3/FTB) */}
      {standby.filePath && (
        <div
          className="pointer-events-none absolute inset-0 z-25 bg-black"
          style={{
            opacity: showStandby ? 1 : 0,
            transition: `opacity ${Math.max(250, transitionDurationMs)}ms ease`,
          }}
        >
          {standby.mediaKind === 'video' ? (
            <video
              key={standby.filePath}
              src={buildMediaUrl(standby.filePath)}
              autoPlay
              loop
              muted
              playsInline
              className="h-full w-full"
              style={{ objectFit: scaleModeToObjectFit(standby.scaleMode) }}
            />
          ) : (
            <img
              src={buildMediaUrl(standby.filePath)}
              alt="Standby Backdrop"
              draggable={false}
              className="h-full w-full select-none"
              style={{ objectFit: scaleModeToObjectFit(standby.scaleMode) }}
            />
          )}
        </div>
      )}

      {/* PERSISTENT SCHOOL / EVENT LOGO BUG (z-30) */}
      {logo.filePath && (
        <div className="pointer-events-none absolute z-30 select-none" style={logoPosStyle}>
          <img
            src={buildMediaUrl(logo.filePath)}
            alt="Event Logo"
            draggable={false}
            className="h-auto w-full object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
          />
        </div>
      )}

      {/* ANIMATED LOWER-THIRD TITLE CARD (z-35) */}
      <div
        className={`pointer-events-none absolute z-35 select-none ${
          compact ? 'bottom-3 left-3 max-w-[80%]' : 'bottom-12 left-14 max-w-[68%]'
        }`}
        style={{
          opacity: showLowerThird ? 1 : 0,
          transform: showLowerThird ? 'translateY(0px)' : `translateY(${compact ? 12 : 28}px)`,
          transition: 'opacity 380ms cubic-bezier(0.22,1,0.36,1), transform 380ms cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        {activePreset && activePreset.style === 'pill' ? (
          <div
            className={`flex items-center border ${accent.border} bg-zinc-950/88 backdrop-blur-md shadow-2xl ${
              compact ? 'gap-2 rounded-full px-3 py-1' : 'gap-4 rounded-full px-7 py-3.5'
            }`}
          >
            <span
              className={`shrink-0 rounded-full ${accent.badge} ${compact ? 'h-2 w-2' : 'h-3.5 w-3.5'}`}
            />
            <div className="min-w-0">
              <div
                className={`truncate font-extrabold tracking-tight text-white ${
                  compact ? 'text-[10px] leading-tight' : 'text-3xl leading-tight'
                }`}
              >
                {activePreset.title}
              </div>
              {activePreset.subtitle && (
                <div
                  className={`truncate font-semibold ${accent.text} ${
                    compact ? 'text-[8px] leading-tight' : 'text-lg leading-snug'
                  }`}
                >
                  {activePreset.subtitle}
                </div>
              )}
            </div>
          </div>
        ) : (
          activePreset && (
            <div
              className={`flex items-stretch overflow-hidden border ${accent.border} bg-gradient-to-r from-zinc-950/95 via-zinc-950/90 to-zinc-900/75 backdrop-blur-md shadow-2xl ${
                compact ? 'rounded-md' : 'rounded-xl'
              }`}
            >
              <div className={`${accent.bar} shrink-0 ${compact ? 'w-1' : 'w-2.5'}`} />
              <div className={compact ? 'px-2.5 py-1.5' : 'px-7 py-4'}>
                <div
                  className={`font-black tracking-tight text-white ${
                    compact ? 'text-[10px] leading-tight' : 'text-4xl leading-tight'
                  }`}
                >
                  {activePreset.title}
                </div>
                {activePreset.subtitle && (
                  <div
                    className={`font-semibold ${accent.text} ${
                      compact ? 'text-[8px] leading-tight mt-0.5' : 'text-xl leading-snug mt-1'
                    }`}
                  >
                    {activePreset.subtitle}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </>
  );
};
