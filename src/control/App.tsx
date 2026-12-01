import React, { useCallback, useEffect, useState } from 'react';
import { useSwitcherStore } from './store/useSwitcherStore';
import { probeVideoFile } from './utils/mediaProbe';
import { TopBar } from './components/TopBar';
import { MonitorDeck } from './components/MonitorDeck';
import { RundownPanel } from './components/RundownPanel';
import { ActiveDeckInspector } from './components/ActiveDeckInspector';
import { MediaBinPanel } from './components/MediaBinPanel';
import { LedMappingModal } from './components/LedMappingModal';
import type { OutputStateSnapshot } from '../shared/types';

export const App: React.FC = () => {
  const [ledModalOpen, setLedModalOpen] = useState(false);

  const toast = useSwitcherStore((s) => s.toast);
  const clearToast = useSwitcherStore((s) => s.clearToast);
  const showToast = useSwitcherStore((s) => s.showToast);

  const pushSnapshot = useCallback((snapshot?: OutputStateSnapshot) => {
    const snap = snapshot ?? useSwitcherStore.getState().getOutputSnapshot();
    window.stageDesk?.sendToOutput({ type: 'SYNC_STATE', payload: snap });
  }, []);

  const exportPptDeck = useCallback(
    async (mediaId: string, filePath: string, force = false) => {
      const store = useSwitcherStore.getState();
      store.updateMediaItem(mediaId, {
        exportStatus: 'exporting',
        exportError: undefined,
        exportProgress: { current: 0, total: 0 },
      });

      const res = await window.stageDesk.exportPpt(mediaId, filePath, force);
      if (res.success) {
        useSwitcherStore.getState().updateMediaItem(mediaId, {
          exportStatus: 'ready',
          slides: res.slides,
          slideCount: res.slideCount,
          exportProgress: undefined,
          exportError: undefined,
        });
        showToast(
          res.cached
            ? `Loaded ${res.slideCount} cached slides`
            : `Exported ${res.slideCount} slides via PowerPoint`,
          'success'
        );
        // If this PPT is already active on Program, refresh its slide image
        const st = useSwitcherStore.getState();
        if (st.program.mediaId === mediaId) {
          pushSnapshot(st.refreshActiveProgramLayer());
        }
      } else {
        useSwitcherStore.getState().updateMediaItem(mediaId, {
          exportStatus: 'error',
          exportError: res.error || 'PowerPoint export failed',
          exportProgress: undefined,
        });
        showToast(res.error || 'PowerPoint export failed', 'error');
      }
    },
    [pushSnapshot, showToast]
  );

  const importPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;
      const added = useSwitcherStore.getState().addMediaFiles(paths);
      if (added.length === 0) {
        showToast('No new supported AVP (.mp4/.mov/.webm/.mkv) or PPT (.pptx/.ppt) files added.', 'warn');
        return;
      }

      // Auto-preview the first imported item if Preview is empty
      if (!useSwitcherStore.getState().preview.mediaId && added[0]) {
        useSwitcherStore.getState().loadPreviewFromMedia(added[0].id);
      }

      showToast(`Imported ${added.length} item${added.length > 1 ? 's' : ''}`, 'info');

      for (const item of added) {
        if (item.type === 'video') {
          void probeVideoFile(item.filePath).then((meta) => {
            useSwitcherStore.getState().updateMediaItem(item.id, {
              duration: meta.duration,
              width: meta.width,
              height: meta.height,
              playable: meta.playable,
              warning: meta.warning,
            });
          });
        } else if (item.type === 'ppt') {
          void exportPptDeck(item.id, item.filePath, false);
        }
      }
    },
    [exportPptDeck, showToast]
  );

  // IPC Subscriptions & Display Discovery
  useEffect(() => {
    const api = window.stageDesk;
    if (!api) return;

    void api.getDisplays().then((displays) => {
      useSwitcherStore.getState().setDisplays(displays);
    });

    const unsubDisplays = api.onDisplaysChanged((displays) => {
      useSwitcherStore.getState().setDisplays(displays);
      showToast(`Display configuration updated (${displays.length} connected)`, 'info');
    });

    const unsubReady = api.onOutputReady(() => {
      pushSnapshot();
    });

    const unsubClosed = api.onOutputClosed(() => {
      useSwitcherStore.getState().setOutputConfig({ isLive: false });
    });

    const unsubTelemetry = api.onOutputTelemetry((telemetry) => {
      useSwitcherStore.getState().setTelemetry(telemetry);
    });

    const unsubVideoEnded = api.onVideoEnded(({ endAction }) => {
      const store = useSwitcherStore.getState();
      if (endAction === 'ftb') {
        pushSnapshot(store.setFtb(true));
        showToast('AVP ended — Fade to Black triggered', 'info');
      } else if (endAction === 'next') {
        const next = store.cueNextInRundown();
        if (next) {
          pushSnapshot(store.take('fade'));
          showToast(`Auto-switched to next cue: ${next.label}`, 'info');
        }
      }
    });

    const unsubProgress = api.onPptExportProgress((ev) => {
      useSwitcherStore.getState().updateMediaItem(ev.mediaId, {
        exportProgress: { current: ev.current, total: ev.total },
      });
    });

    const unsubLivePpt = api.onLivePptStatus((status) => {
      const store = useSwitcherStore.getState();
      store.setLivePpt(status);
      if (store.program.mediaId === status.mediaId) {
        pushSnapshot(store.refreshActiveProgramLayer());
      }
    });

    return () => {
      unsubDisplays();
      unsubReady();
      unsubClosed();
      unsubTelemetry();
      unsubVideoEnded();
      unsubProgress();
      unsubLivePpt();
    };
  }, [pushSnapshot, showToast]);

  // Auto-dismiss toasts
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => clearToast(), 4200);
    return () => window.clearTimeout(t);
  }, [toast, clearToast]);

  // Actions
  const handleCut = useCallback(() => {
    pushSnapshot(useSwitcherStore.getState().take('cut'));
  }, [pushSnapshot]);

  const handleFade = useCallback(() => {
    pushSnapshot(useSwitcherStore.getState().take('fade'));
  }, [pushSnapshot]);

  const handleToggleFtb = useCallback(() => {
    pushSnapshot(useSwitcherStore.getState().toggleFtb());
  }, [pushSnapshot]);

  const handleClearBlack = useCallback(() => {
    pushSnapshot(useSwitcherStore.getState().clearProgramToBlack('fade'));
  }, [pushSnapshot]);

  const handleTakeCue = useCallback(
    (cueId: string) => {
      const store = useSwitcherStore.getState();
      store.loadPreviewFromCue(cueId);
      pushSnapshot(store.take('fade'));
    },
    [pushSnapshot]
  );

  const handleInstantCut = useCallback(
    (mediaId: string) => {
      const store = useSwitcherStore.getState();
      store.loadPreviewFromMedia(mediaId);
      pushSnapshot(store.take('cut'));
    },
    [pushSnapshot]
  );

  const handleStartLivePpt = useCallback(
    async (mediaId: string) => {
      const store = useSwitcherStore.getState();
      const media = store.mediaBin.find((m) => m.id === mediaId);
      if (!media) return;
      showToast(`Launching PowerPoint Live Mode for "${media.name}"...`, 'info');
      const status = await window.stageDesk.startLivePpt(mediaId, media.filePath, media.lastSlideIndex ?? 1);
      useSwitcherStore.getState().setLivePpt(status);
      if (status.running && status.sourceId) {
        showToast('Live Animated PowerPoint connected!', 'success');
        if (useSwitcherStore.getState().program.mediaId === mediaId) {
          pushSnapshot(useSwitcherStore.getState().refreshActiveProgramLayer());
        }
      } else {
        showToast(status.error || 'Could not start Live Animated PowerPoint.', 'error');
      }
    },
    [pushSnapshot, showToast]
  );

  const handleStopLivePpt = useCallback(async () => {
    const status = await window.stageDesk.stopLivePpt();
    useSwitcherStore.getState().setLivePpt(status);
    showToast('Live PowerPoint stopped', 'info');
    pushSnapshot(useSwitcherStore.getState().refreshActiveProgramLayer());
  }, [pushSnapshot, showToast]);

  const handleSlideStep = useCallback(
    async (delta: 1 | -1, target: 'program' | 'preview') => {
      const store = useSwitcherStore.getState();
      const mediaId = target === 'program' ? store.program.mediaId : store.preview.mediaId;
      const media = store.mediaBin.find((m) => m.id === mediaId);
      if (!media || media.type !== 'ppt') return;

      // Live Animated PowerPoint Mode delegates next/prev to COM worker
      if (media.pptMode === 'live' && store.livePpt.running && store.livePpt.mediaId === media.id) {
        await window.stageDesk.controlLivePpt(delta > 0 ? 'next' : 'prev');
        return;
      }

      if (target === 'program') {
        const res = store.stepProgramSlide(delta);
        if (res?.slideImagePath) {
          window.stageDesk?.sendToOutput({
            type: 'UPDATE_SLIDE',
            slideIndex: res.slideIndex,
            slideImagePath: res.slideImagePath,
            preloadImagePaths: res.preloadImagePaths,
          });
        }
      } else {
        store.setPreviewSlide(store.preview.slideIndex + delta);
      }
    },
    []
  );

  const handleSlideGoto = useCallback(async (slideIndex: number, target: 'program' | 'preview') => {
    const store = useSwitcherStore.getState();
    const mediaId = target === 'program' ? store.program.mediaId : store.preview.mediaId;
    const media = store.mediaBin.find((m) => m.id === mediaId);
    if (!media || media.type !== 'ppt') return;

    if (media.pptMode === 'live' && store.livePpt.running && store.livePpt.mediaId === media.id) {
      await window.stageDesk.controlLivePpt('goto', slideIndex);
    }

    if (target === 'program') {
      const res = store.gotoProgramSlide(slideIndex);
      if (res?.slideImagePath) {
        window.stageDesk?.sendToOutput({
          type: 'UPDATE_SLIDE',
          slideIndex: res.slideIndex,
          slideImagePath: res.slideImagePath,
          preloadImagePaths: res.preloadImagePaths,
        });
      }
    } else {
      store.setPreviewSlide(slideIndex);
    }
  }, []);

  const handleToggleOutput = useCallback(
    async (windowed: boolean) => {
      const store = useSwitcherStore.getState();
      const { isLive, windowedTestMode, targetDisplayId } = store.outputConfig;

      // Clicking the active mode again closes the output window
      if (isLive && windowedTestMode === windowed) {
        await window.stageDesk.closeOutput();
        store.setOutputConfig({ isLive: false });
        showToast('Program Output closed', 'info');
        return;
      }

      // Safety guard: never cover the laptop's own primary screen with a fullscreen always-on-top window
      let effectiveWindowed = windowed;
      if (!windowed) {
        const selectedDisplay =
          store.displays.find((d) => d.id === targetDisplayId) ?? store.displays[0];
        const hasExternalDisplay = store.displays.some((d) => !d.isPrimary);

        if (!hasExternalDisplay || selectedDisplay?.isPrimary) {
          effectiveWindowed = true;
          showToast(
            !hasExternalDisplay
              ? 'No external HDMI / LED wall detected — opened in Test Window so your controls stay visible.'
              : 'Selected display is your laptop screen — opened in Test Window. Pick Display 2 for fullscreen GO LIVE.',
            'warn'
          );
        }
      }

      store.setOutputConfig({ windowedTestMode: effectiveWindowed });
      const res = await window.stageDesk.openOutput({
        displayId: targetDisplayId,
        windowed: effectiveWindowed,
      });
      if (res.ok) {
        useSwitcherStore.getState().setOutputConfig({ isLive: true, windowedTestMode: effectiveWindowed });
        pushSnapshot();
        if (effectiveWindowed === windowed) {
          showToast(
            effectiveWindowed ? 'Opened Program Output in Test Window' : 'Program Output LIVE on external display!',
            'success'
          );
        }
      } else {
        showToast(res.error || 'Failed to open output window', 'error');
      }
    },
    [pushSnapshot, showToast]
  );

  const handleImportClick = useCallback(async () => {
    const paths = await window.stageDesk.selectMediaFiles();
    await importPaths(paths);
  }, [importPaths]);

  const handleSaveShow = useCallback(async () => {
    const store = useSwitcherStore.getState();
    const data = store.buildShowFileData();
    const res = await window.stageDesk.saveShowFile(data, store.showFilePath);
    if (!res.canceled && res.filePath) {
      store.setShowFilePath(res.filePath);
      showToast(`Saved show to ${res.filePath}`, 'success');
    } else if (res.error) {
      showToast(res.error, 'error');
    }
  }, [showToast]);

  const handleOpenShow = useCallback(async () => {
    const res = await window.stageDesk.openShowFile();
    if (res.canceled) return;
    if (res.error || !res.data) {
      showToast(res.error || 'Could not open show file', 'error');
      return;
    }

    const store = useSwitcherStore.getState();
    store.loadShowFileData(res.data, res.filePath ?? null);
    pushSnapshot();
    showToast(`Opened show "${res.data.name}"`, 'success');

    // Re-verify PPT slides or export if cache is missing
    for (const item of res.data.mediaBin) {
      if (item.type === 'ppt' && !item.missing) {
        void exportPptDeck(item.id, item.filePath, false);
      }
    }
  }, [exportPptDeck, pushSnapshot, showToast]);

  const handleNewShow = useCallback(() => {
    useSwitcherStore.getState().resetShow();
    void window.stageDesk?.stopLivePpt();
    pushSnapshot();
    showToast('Started a new blank show', 'info');
  }, [pushSnapshot, showToast]);

  // Global Broadcast Keyboard Shortcuts (safely ignored inside text fields)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.key === 'F12') {
        e.preventDefault();
        handleToggleFtb();
      } else if (e.key === 'F1' || e.key === 'Enter') {
        e.preventDefault();
        handleCut();
      } else if (e.key === 'F2' || e.code === 'Space') {
        e.preventDefault();
        handleFade();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        const st = useSwitcherStore.getState();
        const progMedia = st.mediaBin.find((m) => m.id === st.program.mediaId);
        const navTarget = st.directLiveSlideNav && progMedia?.type === 'ppt' ? 'program' : st.inspectorTarget;
        void handleSlideStep(1, navTarget);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        const st = useSwitcherStore.getState();
        const progMedia = st.mediaBin.find((m) => m.id === st.program.mediaId);
        const navTarget = st.directLiveSlideNav && progMedia?.type === 'ppt' ? 'program' : st.inspectorTarget;
        void handleSlideStep(-1, navTarget);
      } else if (e.key.toLowerCase() === 'p') {
        const st = useSwitcherStore.getState();
        const activeLayer = st.program.activeLayer === 'A' ? st.program.layerA : st.program.layerB;
        if (activeLayer.kind === 'video') {
          e.preventDefault();
          window.stageDesk?.sendToOutput({ type: st.telemetry.paused ? 'VIDEO_PLAY' : 'VIDEO_PAUSE' });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCut, handleFade, handleSlideStep, handleToggleFtb]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <TopBar
        onNewShow={handleNewShow}
        onOpenShow={() => void handleOpenShow()}
        onSaveShow={() => void handleSaveShow()}
        onToggleOutput={(windowed) => void handleToggleOutput(windowed)}
        onOpenLedMapping={() => setLedModalOpen(true)}
        onSyncOutput={() => pushSnapshot()}
      />

      <MonitorDeck
        onCut={handleCut}
        onFade={handleFade}
        onToggleFtb={handleToggleFtb}
        onClearBlack={handleClearBlack}
        onVideoPlay={() => window.stageDesk?.sendToOutput({ type: 'VIDEO_PLAY' })}
        onVideoPause={() => window.stageDesk?.sendToOutput({ type: 'VIDEO_PAUSE' })}
        onVideoRestart={() => window.stageDesk?.sendToOutput({ type: 'VIDEO_RESTART' })}
        onVideoSeek={(time) => window.stageDesk?.sendToOutput({ type: 'VIDEO_SEEK', time })}
        onSyncOutput={() => pushSnapshot()}
      />

      {/* Lower 3-Panel Operations Deck */}
      <main className="grid min-h-0 flex-1 grid-cols-[290px_1fr_300px] gap-3 p-3 pt-2.5">
        <RundownPanel onTakeCue={handleTakeCue} />

        <ActiveDeckInspector
          onSlideStep={(delta, target) => void handleSlideStep(delta, target)}
          onSlideGoto={(idx, target) => void handleSlideGoto(idx, target)}
          onReExportPpt={(mediaId) => {
            const media = useSwitcherStore.getState().mediaBin.find((m) => m.id === mediaId);
            if (media) void exportPptDeck(media.id, media.filePath, true);
          }}
          onStartLivePpt={(mediaId) => void handleStartLivePpt(mediaId)}
          onStopLivePpt={() => void handleStopLivePpt()}
          onSyncOutput={() => pushSnapshot()}
        />

        <MediaBinPanel
          onImportClick={() => void handleImportClick()}
          onDropFiles={(paths) => void importPaths(paths)}
          onInstantCut={handleInstantCut}
        />
      </main>

      <LedMappingModal
        open={ledModalOpen}
        onClose={() => setLedModalOpen(false)}
        onSyncOutput={() => pushSnapshot()}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-4 py-2 text-xs font-semibold shadow-xl ${
            toast.tone === 'error'
              ? 'border-red-500/60 bg-red-950/95 text-red-100'
              : toast.tone === 'warn'
                ? 'border-amber-500/60 bg-amber-950/95 text-amber-100'
                : toast.tone === 'success'
                  ? 'border-emerald-500/60 bg-emerald-950/95 text-emerald-100'
                  : 'border-zinc-700 bg-zinc-900/95 text-zinc-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};
