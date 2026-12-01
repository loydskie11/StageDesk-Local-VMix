import React, { useCallback, useEffect, useRef } from 'react';
import type { BgmCommand, BgmState, BgmTelemetry } from '../shared/types';
import { buildMediaUrl } from '../shared/mapping';

export interface BgmEngineHandle {
  handleCommand: (cmd: BgmCommand) => void;
}

interface BgmAudioEngineProps {
  bgm: BgmState;
  audioDeviceId: string;
  ftb: boolean;
  programVideoPlaying: boolean;
  controlRef: React.MutableRefObject<BgmEngineHandle | null>;
  onTelemetry: (telemetry: BgmTelemetry) => void;
}

export const BgmAudioEngine: React.FC<BgmAudioEngineProps> = ({
  bgm,
  audioDeviceId,
  ftb,
  programVideoPlaying,
  controlRef,
  onTelemetry,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const currentTrackIdRef = useRef<string | null>(null);
  const bgmRef = useRef<BgmState>(bgm);
  const ftbRef = useRef<boolean>(ftb);
  const duckedRef = useRef<boolean>(false);

  bgmRef.current = bgm;
  ftbRef.current = ftb;

  const activeTrack = bgm.tracks.find((t) => t.id === (currentTrackIdRef.current ?? bgm.activeTrackId));

  const computeTargetVolume = useCallback(
    (state: BgmState, isFtb: boolean, isVideoPlaying: boolean) => {
      if (state.muted) return { vol: 0, ducked: false };
      if (isFtb && state.muteOnFtb) return { vol: 0, ducked: false };
      const track = state.tracks.find((t) => t.id === (currentTrackIdRef.current ?? state.activeTrackId));
      const trackVol = track?.volume ?? 1;
      const base = Math.max(0, Math.min(1, state.volume * trackVol));
      if (state.autoDuck && isVideoPlaying) {
        return { vol: Math.max(0, Math.min(1, base * state.duckLevel)), ducked: true };
      }
      return { vol: base, ducked: false };
    },
    []
  );

  const rampVolume = useCallback((targetVol: number, durationMs: number, onDone?: () => void) => {
    const el = audioRef.current;
    if (!el) {
      onDone?.();
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const startVol = el.volume;
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    if (durationMs <= 16 || Math.abs(clampedTarget - startVol) < 0.005) {
      el.volume = clampedTarget;
      onDone?.();
      return;
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / durationMs);
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * p));
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        onDone?.();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  // Route audio to selected output device
  useEffect(() => {
    const el = audioRef.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (!el || typeof el.setSinkId !== 'function') return;
    void el.setSinkId(audioDeviceId || 'default').catch(() => {});
  }, [audioDeviceId]);

  // Smoothly update volume whenever fader, mute, FTB, or auto-duck changes
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.loop = Boolean(activeTrack?.loop ?? bgm.loop);

    const { vol, ducked } = computeTargetVolume(bgm, ftb, programVideoPlaying);
    const wasDucked = duckedRef.current;
    duckedRef.current = ducked;

    // Smooth 500ms duck down / 800ms swell up when auto-ducking, quick 150ms for slider moves
    const duration = ducked !== wasDucked ? (ducked ? 550 : 850) : ftb ? 400 : 120;
    if (!el.paused) {
      rampVolume(vol, duration);
    } else {
      el.volume = vol;
    }
  }, [bgm, ftb, programVideoPlaying, activeTrack?.loop, computeTargetVolume, rampVolume]);

  // Expose imperative BGM commands
  useEffect(() => {
    controlRef.current = {
      handleCommand: (cmd: BgmCommand) => {
        const el = audioRef.current;
        if (!el) return;
        const st = bgmRef.current;

        if (cmd.type === 'BGM_PLAY') {
          const nextUrl = buildMediaUrl(cmd.filePath);
          const isSameTrack = currentTrackIdRef.current === cmd.trackId && el.src === nextUrl;
          currentTrackIdRef.current = cmd.trackId;

          const track = st.tracks.find((t) => t.id === cmd.trackId);
          el.loop = Boolean(track?.loop ?? st.loop);

          if (!isSameTrack) {
            el.src = nextUrl;
            el.currentTime = 0;
          } else if (cmd.restart) {
            el.currentTime = 0;
          }

          const { vol } = computeTargetVolume(st, ftbRef.current, programVideoPlaying);
          if (cmd.fadeIn) {
            el.volume = 0;
            void el.play().catch(() => {});
            rampVolume(vol, Math.max(250, st.fadeDurationMs));
          } else {
            el.volume = vol;
            void el.play().catch(() => {});
          }
        } else if (cmd.type === 'BGM_PAUSE') {
          if (cmd.fadeOut && !el.paused) {
            rampVolume(0, Math.max(250, st.fadeDurationMs), () => {
              el.pause();
            });
          } else {
            el.pause();
          }
        } else if (cmd.type === 'BGM_STOP') {
          const stopNow = () => {
            el.pause();
            el.currentTime = 0;
          };
          if (cmd.fadeOut && !el.paused) {
            rampVolume(0, Math.max(250, st.fadeDurationMs), stopNow);
          } else {
            stopNow();
          }
        } else if (cmd.type === 'BGM_SEEK') {
          if (Number.isFinite(cmd.time)) {
            el.currentTime = Math.max(0, cmd.time);
          }
        }
      },
    };
  }, [controlRef, computeTargetVolume, programVideoPlaying, rampVolume]);

  // Report BGM telemetry (~5Hz)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const el = audioRef.current;
      if (!el) return;
      onTelemetry({
        trackId: currentTrackIdRef.current ?? bgmRef.current.activeTrackId,
        currentTime: Number.isFinite(el.currentTime) ? el.currentTime : 0,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        playing: !el.paused && !el.ended,
        ducked: duckedRef.current && !el.paused,
      });
    }, 200);

    return () => {
      window.clearInterval(timer);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onTelemetry]);

  return <audio ref={audioRef} preload="auto" className="hidden" />;
};
