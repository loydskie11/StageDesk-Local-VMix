import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { EndAction, OutputCommand, OutputStateSnapshot, OutputTelemetry } from '../shared/types';
import { getStageViewportStyle } from '../shared/mapping';
import { CompositorLayer, type LayerControlHandle } from './CompositorLayer';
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
};

export const OutputStage: React.FC = () => {
  const [snapshot, setSnapshot] = useState<OutputStateSnapshot>(INITIAL_SNAPSHOT);
  const layerAControlRef = useRef<LayerControlHandle | null>(null);
  const layerBControlRef = useRef<LayerControlHandle | null>(null);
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
      }
    });

    api.notifyOutputReady();
    return unsub;
  }, []);

  const handleTelemetry = useCallback((telemetry: OutputTelemetry) => {
    window.stageDesk?.reportOutputTelemetry(telemetry);
  }, []);

  const handleVideoEnded = useCallback((payload: { mediaId?: string; cueId?: string; endAction?: EndAction }) => {
    window.stageDesk?.notifyVideoEnded(payload);
  }, []);

  const stageStyle = getStageViewportStyle(snapshot.outputConfig);
  const effectiveDuration = snapshot.transitionType === 'cut' ? 0 : snapshot.transitionDurationMs;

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
          ftb={snapshot.ftb}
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
          ftb={snapshot.ftb}
          masterVolume={snapshot.outputConfig.masterVolume}
          masterMuted={snapshot.outputConfig.masterMuted}
          audioDeviceId={snapshot.outputConfig.audioDeviceId}
          controlRef={layerBControlRef}
          onTelemetry={handleTelemetry}
          onVideoEnded={handleVideoEnded}
        />

        {/* Phase 2+ Overlay Layer C will mount here (logos, lower-thirds, standby) */}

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
    </div>
  );
};
