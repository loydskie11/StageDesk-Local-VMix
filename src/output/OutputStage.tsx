import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BgmTelemetry,
  EndAction,
  OutputCommand,
  OutputStateSnapshot,
  OutputTelemetry,
} from '../shared/types';
import { getStageViewportStyle } from '../shared/mapping';
import { CompositorLayer, type LayerControlHandle } from './CompositorLayer';
import { OverlayLayer } from './OverlayLayer';
import { BgmAudioEngine, type BgmEngineHandle } from './BgmAudioEngine';
import { TestPatternOverlay } from './TestPatternOverlay';

const INITIAL_SNAPSHOT: OutputStateSnapshot = {
  activeLayer: 'A',
  layerA: { kind: 'black', scaleMode: 'contain' },
  layerB: { kind: 'black', scaleMode: 'contain' },
  transitionType: 'cut',
  transitionDurationMs: 0,
  transitionToken: 0,
  ftb: false,
  outputConfig: {
    targetDisplayId: null,
    windowedTestMode: false,
    isLive: true,
    scaleMode: 'contain',
    mappingMode: 'full',
    customRect: { x: 0, y: 0, width: 1920, height: 1080 },
    showTestPattern: false,
    audioDeviceId: 'default',
    masterVolume: 1,
    masterMuted: false,
  },
  overlays: {
    standby: {
      enabled: false,
      showWhenBlank: true,
      filePath: null,
      mediaKind: null,
      label: '',
      scaleMode: 'cover',
    },
    logo: {
      enabled: false,
      filePath: null,
      position: 'top-right',
      sizePercent: 10,
      marginPx: 28,
      opacity: 0.92,
    },
    lowerThird: {
      enabled: false,
      activePresetId: null,
      presets: [],
    },
    images: [],
    timer: {
      enabled: false,
      running: false,
      durationSec: 300,
      remainingSec: 300,
      targetEndTimeMs: null,
      label: 'PROGRAM STARTS IN',
      style: 'pill',
      accent: 'emerald',
      xPercent: 84,
      yPercent: 12,
      scale: 1,
      warningSec: 30,
      criticalSec: 10,
      timeUpText: "TIME'S UP!",
    },
  },
  bgm: {
    tracks: [],
    activeTrackId: null,
    playing: false,
    volume: 0.75,
    muted: false,
    loop: true,
    fadeDurationMs: 1000,
    autoDuck: true,
    duckLevel: 0.2,
    muteOnFtb: true,
  },
};

export const OutputStage: React.FC = () => {
  const [snapshot, setSnapshot] = useState<OutputStateSnapshot>(INITIAL_SNAPSHOT);
  const [programVideoPlaying, setProgramVideoPlaying] = useState(false);

  const layerAControlRef = useRef<LayerControlHandle | null>(null);
  const layerBControlRef = useRef<LayerControlHandle | null>(null);
  const bgmControlRef = useRef<BgmEngineHandle | null>(null);
  const activeLayerRef = useRef<'A' | 'B'>('A');

  activeLayerRef.current = snapshot.activeLayer;

  useEffect(() => {
    const api = window.stageDesk;
    if (!api) return;

    const unsub = api.onOutputCommand((cmd: OutputCommand) => {
      switch (cmd.type) {
        case 'SYNC_STATE':
          setSnapshot(cmd.payload);
          break;
        case 'VIDEO_PLAY': {
          const ref = activeLayerRef.current === 'A' ? layerAControlRef : layerBControlRef;
          ref.current?.play();
          break;
        }
        case 'VIDEO_PAUSE': {
          const ref = activeLayerRef.current === 'A' ? layerAControlRef : layerBControlRef;
          ref.current?.pause();
          break;
        }
        case 'VIDEO_RESTART': {
          const ref = activeLayerRef.current === 'A' ? layerAControlRef : layerBControlRef;
          ref.current?.restart();
          break;
        }
        case 'VIDEO_SEEK': {
          const ref = activeLayerRef.current === 'A' ? layerAControlRef : layerBControlRef;
          ref.current?.seek(cmd.time);
          break;
        }
        case 'UPDATE_SLIDE': {
          setSnapshot((prev) => {
            const key = prev.activeLayer === 'A' ? 'layerA' : 'layerB';
            const current = prev[key];
            if (current.kind !== 'ppt-slide') return prev;
            return {
              ...prev,
              [key]: {
                ...current,
                slideIndex: cmd.slideIndex,
                slideImagePath: cmd.slideImagePath,
                preloadImagePaths: cmd.preloadImagePaths ?? current.preloadImagePaths,
              },
            };
          });
          break;
        }
        case 'BGM_COMMAND': {
          bgmControlRef.current?.handleCommand(cmd.payload);
          break;
        }
        case 'WEB_NAV': {
          const ref = activeLayerRef.current === 'A' ? layerAControlRef : layerBControlRef;
          ref.current?.webNav(cmd.payload);
          break;
        }
      }
    });

    api.notifyOutputReady();
    return unsub;
  }, []);

  const handleTelemetry = useCallback((telemetry: OutputTelemetry) => {
    const isPlayingVideo = telemetry.activeKind === 'video' && !telemetry.paused && !telemetry.ended;
    setProgramVideoPlaying(isPlayingVideo);
    window.stageDesk?.reportOutputTelemetry(telemetry);
  }, []);

  const handleBgmTelemetry = useCallback((telemetry: BgmTelemetry) => {
    window.stageDesk?.reportBgmTelemetry(telemetry);
  }, []);

  const handleVideoEnded = useCallback((payload: { mediaId?: string; cueId?: string; endAction?: EndAction }) => {
    window.stageDesk?.notifyVideoEnded(payload);
  }, []);

  const stageStyle = getStageViewportStyle(snapshot.outputConfig);
  const effectiveDuration = snapshot.transitionType === 'cut' ? 0 : snapshot.transitionDurationMs;
  const activeLayerContent = snapshot.activeLayer === 'A' ? snapshot.layerA : snapshot.layerB;
  const standbySilence = Boolean(snapshot.overlays.standby.enabled && snapshot.overlays.standby.filePath);

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-black select-none"
      style={{ cursor: snapshot.outputConfig.windowedTestMode ? 'default' : 'none' }}
    >
      {/* LED Wall Mapped Viewport */}
      <div
        className="absolute overflow-hidden bg-black"
        style={{
          left: stageStyle.left,
          top: stageStyle.top,
          width: stageStyle.width,
          height: stageStyle.height,
        }}
      >
        <CompositorLayer
          layerId="A"
          content={snapshot.layerA}
          isActive={snapshot.activeLayer === 'A'}
          transitionDurationMs={effectiveDuration}
          transitionToken={snapshot.transitionToken}
          ftb={snapshot.ftb || standbySilence}
          masterVolume={snapshot.outputConfig.masterVolume}
          masterMuted={snapshot.outputConfig.masterMuted}
          audioDeviceId={snapshot.outputConfig.audioDeviceId}
          controlRef={layerAControlRef}
          onTelemetry={handleTelemetry}
          onVideoEnded={handleVideoEnded}
        />

        <CompositorLayer
          layerId="B"
          content={snapshot.layerB}
          isActive={snapshot.activeLayer === 'B'}
          transitionDurationMs={effectiveDuration}
          transitionToken={snapshot.transitionToken}
          ftb={snapshot.ftb || standbySilence}
          masterVolume={snapshot.outputConfig.masterVolume}
          masterMuted={snapshot.outputConfig.masterMuted}
          audioDeviceId={snapshot.outputConfig.audioDeviceId}
          controlRef={layerBControlRef}
          onTelemetry={handleTelemetry}
          onVideoEnded={handleVideoEnded}
        />

        {/* Phase 2.1: Dedicated Layer C (Standby Motion Backdrop, Logo Bug, Animated Lower-Thirds) */}
        <OverlayLayer
          overlays={snapshot.overlays}
          activeLayerKind={activeLayerContent.kind}
          transitionDurationMs={Math.max(300, snapshot.transitionDurationMs || 500)}
        />

        {/* FTB (Fade to Black) Emergency Curtain */}
        <div
          className="pointer-events-none absolute inset-0 z-40 bg-black"
          style={{
            opacity: snapshot.ftb ? 1 : 0,
            transition: `opacity ${Math.max(250, snapshot.transitionDurationMs || 450)}ms ease`,
          }}
        />

        {/* LED Alignment Calibration Overlay */}
        {snapshot.outputConfig.showTestPattern && <TestPatternOverlay config={snapshot.outputConfig} />}
      </div>

      {/* Phase 2.3: Independent Audio / BGM Deck Engine (persists across slide/video transitions) */}
      <BgmAudioEngine
        bgm={snapshot.bgm}
        audioDeviceId={snapshot.outputConfig.audioDeviceId}
        ftb={snapshot.ftb}
        programVideoPlaying={programVideoPlaying && !standbySilence && !snapshot.ftb && !snapshot.outputConfig.masterMuted}
        controlRef={bgmControlRef}
        onTelemetry={handleBgmTelemetry}
      />
    </div>
  );
};
