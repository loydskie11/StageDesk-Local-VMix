import React, { useEffect, useState } from 'react';
import type { LayerContent, LowerThirdAccent, OverlayState, TimerOverlayConfig } from '../shared/types';
import { buildMediaUrl, formatTimecode, scaleModeToObjectFit } from '../shared/mapping';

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

export function computeTimerRemainingSec(timer: TimerOverlayConfig, nowMs = Date.now()): number {
  if (timer.running && timer.targetEndTimeMs !== null) {
    return Math.max(0, Math.ceil((timer.targetEndTimeMs - nowMs) / 1000));
  }
  return Math.max(0, Math.round(timer.remainingSec));
}

export const OverlayLayer: React.FC<OverlayLayerProps> = ({
  overlays,
  activeLayerKind,
  transitionDurationMs,
  compact = false,
}) => {
  const { standby, logo, lowerThird, images = [], timer } = overlays;
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick smoothly at 150ms only while the countdown timer is actively running
  useEffect(() => {
    if (!timer?.running) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 150);
    return () => window.clearInterval(id);
  }, [timer?.running, timer?.targetEndTimeMs]);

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

  // Timer visual state
  const timerRemaining = timer ? computeTimerRemainingSec(timer, nowMs) : 0;
  const timerIsTimeUp = Boolean(timer && timerRemaining <= 0 && timer.durationSec > 0);
  const timerIsCritical = Boolean(timer && !timerIsTimeUp && timerRemaining <= timer.criticalSec);
  const timerIsWarning = Boolean(
    timer && !timerIsTimeUp && !timerIsCritical && timerRemaining <= timer.warningSec
  );
  const timerAccent = ACCENT_MAP[timer?.accent ?? 'emerald'];

  const timerBorderColor =
    timerIsTimeUp || timerIsCritical
      ? 'border-red-500/80 shadow-red-500/20'
      : timerIsWarning
        ? 'border-amber-400/70 shadow-amber-500/15'
        : timerAccent.border;

  const timerTextColor =
    timerIsTimeUp || timerIsCritical
      ? 'text-red-400'
      : timerIsWarning
        ? 'text-amber-300'
        : 'text-white';

  const timerScale = (timer?.scale ?? 1) * (compact ? 0.36 : 1);

  return (
    <>
      {/* STANDBY MOTION / BACKDROP LAYER (z-25) */}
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

      {/* PHASE 3: MULTIPLE FREE-POSITIONED CUSTOM IMAGE OVERLAYS (z-28) */}
      {images.map((img) => (
        <div
          key={img.id}
          className="pointer-events-none absolute z-28 select-none"
          style={{
            left: `${img.xPercent}%`,
            top: `${img.yPercent}%`,
            width: `${img.widthPercent}%`,
            transform: 'translate(-50%, -50%)',
            opacity: img.enabled ? img.opacity : 0,
            transition: 'opacity 320ms ease',
          }}
        >
          <img
            src={buildMediaUrl(img.filePath)}
            alt={img.name}
            draggable={false}
            className="block h-auto w-full object-contain drop-shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
          />
        </div>
      ))}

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

      {/* PHASE 3: EVENT COUNTDOWN TIMER OVERLAY (z-36) */}
      {timer && (
        <div
          className="pointer-events-none absolute z-36 select-none"
          style={{
            left: `${timer.xPercent}%`,
            top: `${timer.yPercent}%`,
            transform: `translate(-50%, -50%) scale(${timerScale})`,
            transformOrigin: 'center center',
            opacity: timer.enabled ? 1 : 0,
            transition: 'opacity 320ms ease',
          }}
        >
          {timer.style === 'stage' ? (
            <div
              className={`flex flex-col items-center rounded-3xl border-2 ${timerBorderColor} bg-zinc-950/88 px-14 py-8 text-center backdrop-blur-md shadow-2xl ${
                timerIsTimeUp || timerIsCritical ? 'animate-pulse' : ''
              }`}
            >
              {timer.label && (
                <div className={`mb-2 text-2xl font-extrabold tracking-[0.22em] uppercase ${timerAccent.text}`}>
                  {timer.label}
                </div>
              )}
              <div className={`font-mono text-8xl font-black tracking-wider tabular-nums ${timerTextColor}`}>
                {timerIsTimeUp ? timer.timeUpText || "TIME'S UP!" : formatTimecode(timerRemaining)}
              </div>
            </div>
          ) : (
            <div
              className={`flex items-center gap-4 rounded-2xl border-2 ${timerBorderColor} bg-zinc-950/90 px-6 py-3 backdrop-blur-md shadow-2xl ${
                timerIsTimeUp || timerIsCritical ? 'animate-pulse' : ''
              }`}
            >
              <span
                className={`h-3.5 w-3.5 shrink-0 rounded-full ${
                  timerIsTimeUp || timerIsCritical
                    ? 'bg-red-500'
                    : timerIsWarning
                      ? 'bg-amber-400'
                      : timerAccent.badge
                }`}
              />
              <div className="flex flex-col">
                {timer.label && (
                  <span className={`text-xs font-extrabold tracking-[0.18em] uppercase ${timerAccent.text}`}>
                    {timer.label}
                  </span>
                )}
                <span className={`font-mono text-4xl font-black leading-none tracking-wider tabular-nums ${timerTextColor}`}>
                  {timerIsTimeUp ? timer.timeUpText || "TIME'S UP!" : formatTimecode(timerRemaining)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
