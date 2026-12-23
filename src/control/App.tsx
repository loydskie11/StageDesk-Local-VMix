import React, { useCallback, useEffect, useState } from 'react';
import {
  getFileBaseName,
  inferMediaType,
  isAudioFile,
  isSlideDeckType,
  useSwitcherStore,
} from './store/useSwitcherStore';
import { probeVideoFile } from './utils/mediaProbe';
import { probeAudioDuration } from './utils/audioProbe';
import { renderPdfToSlides } from './utils/pdfRenderer';
import { TopBar } from './components/TopBar';
import { MonitorDeck } from './components/MonitorDeck';
import { RundownPanel } from './components/RundownPanel';
import { ActiveDeckInspector } from './components/ActiveDeckInspector';
import { MediaBinPanel } from './components/MediaBinPanel';
import { LedMappingModal } from './components/LedMappingModal';
import { WindowPickerModal } from './components/WindowPickerModal';
import { WebUrlModal } from './components/WebUrlModal';
import { WebcamPickerModal } from './components/WebcamPickerModal';
import { HelpGuideModal } from './components/HelpGuideModal';
import { ONBOARDING_STORAGE_KEY, OnboardingTour } from './components/OnboardingTour';
import type { BgmCommand, CapturableWindowInfo, OutputStateSnapshot, WebNavCommand } from '../shared/types';

export const App: React.FC = () => {
  const [ledModalOpen, setLedModalOpen] = useState(false);
  const [windowPickerOpen, setWindowPickerOpen] = useState(false);
  const [switchingCaptureMediaId, setSwitchingCaptureMediaId] = useState<string | null>(null);
  const [webUrlModalOpen, setWebUrlModalOpen] = useState(false);
  const [webcamPickerOpen, setWebcamPickerOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(ONBOARDING_STORAGE_KEY);
    } catch {
      return false;
    }
  });

  const toast = useSwitcherStore((s) => s.toast);
  const clearToast = useSwitcherStore((s) => s.clearToast);
  const showToast = useSwitcherStore((s) => s.showToast);

  const pushSnapshot = useCallback((snapshot?: OutputStateSnapshot) => {
    const snap = snapshot ?? useSwitcherStore.getState().getOutputSnapshot();
    window.stageDesk?.sendToOutput({ type: 'SYNC_STATE', payload: snap });
  }, []);

  const sendBgmCommand = useCallback((cmd: BgmCommand) => {
    window.stageDesk?.sendToOutput({ type: 'BGM_COMMAND', payload: cmd });
  }, []);

  const sendWebNavCommand = useCallback((cmd: WebNavCommand) => {
    window.stageDesk?.sendToOutput({ type: 'WEB_NAV', payload: cmd });
  }, []);

  const refreshDisplayTopology = useCallback(
    async (announce = false) => {
      const api = window.stageDesk;
      if (!api) return;
      const topology = await api.getDisplayTopology();
      useSwitcherStore.getState().setDisplayTopology(topology);
      if (announce) {
        if (topology.likelyDuplicateMode) {
          showToast(
            '2nd HDMI display detected in Windows Duplicate mode — click "Extend" in the top bar!',
            'warn'
          );
        } else {
          showToast(
            `Detected ${topology.displays.length} active display${topology.displays.length > 1 ? 's' : ''}`,
            'success'
          );
        }
      }
    },
    [showToast]
  );

  const handleExtendDisplays = useCallback(async () => {
    showToast('Switching Windows to Extend Displays...', 'info');
    const topology = await window.stageDesk.extendDisplays();
    useSwitcherStore.getState().setDisplayTopology(topology);
    if (topology.displays.length > 1) {
      showToast('Extended displays active — Display 2 is ready for GO LIVE!', 'success');
    } else {
      showToast('Try pressing Windows + P and selecting Extend if Display 2 did not appear.', 'warn');
    }
  }, [showToast]);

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
            ? `Loaded ${res.slideCount} cached PPT slides`
            : `Exported ${res.slideCount} slides via PowerPoint`,
          'success'
        );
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

  const renderPdfDeck = useCallback(
    async (mediaId: string, filePath: string, force = false) => {
      const store = useSwitcherStore.getState();
      store.updateMediaItem(mediaId, {
        exportStatus: 'exporting',
        exportError: undefined,
        exportProgress: { current: 0, total: 0 },
      });

      const res = await renderPdfToSlides(
        filePath,
        (current, total) => {
          useSwitcherStore.getState().updateMediaItem(mediaId, {
            exportProgress: { current, total },
          });
        },
        force
      );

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
            ? `Loaded ${res.slideCount} cached PDF pages`
            : `Rendered ${res.slideCount} PDF pages`,
          'success'
        );
        const st = useSwitcherStore.getState();
        if (st.program.mediaId === mediaId) {
          pushSnapshot(st.refreshActiveProgramLayer());
        }
      } else {
        useSwitcherStore.getState().updateMediaItem(mediaId, {
          exportStatus: 'error',
          exportError: res.error || 'PDF rendering failed',
          exportProgress: undefined,
        });
        showToast(res.error || 'PDF rendering failed', 'error');
      }
    },
    [pushSnapshot, showToast]
  );

  const importAudioPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;
      const added = useSwitcherStore.getState().addAudioTracks(paths);
      if (added.length === 0) {
        showToast('No new supported audio files (.mp3/.wav/.m4a/.ogg/.flac) added.', 'warn');
        return;
      }
      pushSnapshot();
      showToast(`Added ${added.length} track${added.length > 1 ? 's' : ''} to BGM Deck`, 'success');

      for (const track of added) {
        void probeAudioDuration(track.filePath).then((dur) => {
          if (dur) {
            useSwitcherStore.getState().updateAudioTrack(track.id, { duration: dur });
          }
        });
      }
    },
    [pushSnapshot, showToast]
  );

  const importPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;

      const audioPaths = paths.filter((p) => isAudioFile(p));
      const visualPaths = paths.filter((p) => !isAudioFile(p));

      if (audioPaths.length > 0) {
        await importAudioPaths(audioPaths);
      }

      if (visualPaths.length === 0) return;

      const added = useSwitcherStore.getState().addMediaFiles(visualPaths);
      if (added.length === 0) {
        if (audioPaths.length === 0) {
          showToast('No new supported AVP, PPT, PDF, or Image files added.', 'warn');
        }
        return;
      }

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
        } else if (item.type === 'pdf') {
          void renderPdfDeck(item.id, item.filePath, false);
        }
      }
    },
    [exportPptDeck, importAudioPaths, renderPdfDeck, showToast]
  );

  // IPC Subscriptions & Display Topology Discovery
  useEffect(() => {
    const api = window.stageDesk;
    if (!api) return;

    void refreshDisplayTopology(false);

    const unsubDisplays = api.onDisplaysChanged(() => {
      void refreshDisplayTopology(false);
      showToast('Display configuration updated', 'info');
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

    const unsubBgmTelemetry = api.onBgmTelemetry((bgmTelemetry) => {
      useSwitcherStore.getState().setBgmTelemetry(bgmTelemetry);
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
      unsubBgmTelemetry();
      unsubVideoEnded();
      unsubProgress();
      unsubLivePpt();
    };
  }, [pushSnapshot, refreshDisplayTopology, showToast]);

  // Auto-dismiss toasts
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => clearToast(), 4200);
    return () => window.clearTimeout(t);
  }, [toast, clearToast]);

  // Switcher Actions
  const handleCut = useCallback(() => {
    pushSnapshot(useSwitcherStore.getState().take('cut'));
  }, [pushSnapshot]);

  const handleFade = useCallback(() => {
    pushSnapshot(useSwitcherStore.getState().take('fade'));
  }, [pushSnapshot]);

  const handleToggleFtb = useCallback(() => {
    pushSnapshot(useSwitcherStore.getState().toggleFtb());
  }, [pushSnapshot]);

  const handleToggleStandby = useCallback(() => {
    const store = useSwitcherStore.getState();
    if (!store.overlays.standby.filePath) {
      store.setInspectorTarget('overlays');
      showToast('Select a Standby motion video or banner image in OVERLAYS first.', 'warn');
      return;
    }
    pushSnapshot(store.toggleStandby());
  }, [pushSnapshot, showToast]);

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

  const handleSlideStep = useCallback(async (delta: 1 | -1, target: 'program' | 'preview') => {
    const store = useSwitcherStore.getState();
    const mediaId = target === 'program' ? store.program.mediaId : store.preview.mediaId;
    const media = store.mediaBin.find((m) => m.id === mediaId);
    if (!media || !isSlideDeckType(media.type)) return;

    if (
      media.type === 'ppt' &&
      media.pptMode === 'live' &&
      store.livePpt.running &&
      store.livePpt.mediaId === media.id
    ) {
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
  }, []);

  const handleSlideGoto = useCallback(async (slideIndex: number, target: 'program' | 'preview') => {
    const store = useSwitcherStore.getState();
    const mediaId = target === 'program' ? store.program.mediaId : store.preview.mediaId;
    const media = store.mediaBin.find((m) => m.id === mediaId);
    if (!media || !isSlideDeckType(media.type)) return;

    if (
      media.type === 'ppt' &&
      media.pptMode === 'live' &&
      store.livePpt.running &&
      store.livePpt.mediaId === media.id
    ) {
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

      if (isLive && windowedTestMode === windowed) {
        await window.stageDesk.closeOutput();
        store.setOutputConfig({ isLive: false });
        showToast('Program Output closed', 'info');
        return;
      }

      let effectiveWindowed = windowed;
      if (!windowed) {
        const selectedDisplay =
          store.displays.find((d) => d.id === targetDisplayId) ?? store.displays[0];
        const hasExternalDisplay = store.displays.some((d) => !d.isPrimary);

        if (!hasExternalDisplay || selectedDisplay?.isPrimary) {
          effectiveWindowed = true;
          showToast(
            !hasExternalDisplay
              ? store.likelyDuplicateMode
                ? '2nd HDMI screen is in Duplicate mode — click "Extend" in top bar! Opened Test Window for now.'
                : 'No external HDMI / LED wall detected — opened in Test Window so your controls stay visible.'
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

  // File Pickers & Phase 3 Browser / Overlay Creators
  const handleImportClick = useCallback(async () => {
    const paths = await window.stageDesk.selectMediaFiles();
    await importPaths(paths);
  }, [importPaths]);

  const handleCreateSlideshowClick = useCallback(async () => {
    const paths = await window.stageDesk.selectImageFiles(true);
    if (paths.length === 0) return;
    const deckName =
      paths.length === 1
        ? getFileBaseName(paths[0]).replace(/\.[^.]+$/, '')
        : `Image Slideshow (${paths.length} slides)`;
    const created = useSwitcherStore.getState().createImageSlideshow(deckName, paths);
    if (created) {
      useSwitcherStore.getState().loadPreviewFromMedia(created.id);
      showToast(`Created "${created.name}"`, 'success');
    }
  }, [showToast]);

  const handleAddSlideshowImages = useCallback(
    async (mediaId: string) => {
      const paths = await window.stageDesk.selectImageFiles(true);
      if (paths.length === 0) return;
      useSwitcherStore.getState().addImagesToSlideshow(mediaId, paths);
      showToast(`Added ${paths.length} image${paths.length > 1 ? 's' : ''} to slideshow`, 'success');
    },
    [showToast]
  );

  const handleSelectWindow = useCallback(
    (win: CapturableWindowInfo, hideChromeBar: boolean) => {
      const store = useSwitcherStore.getState();
      const crop = {
        topPercent: hideChromeBar ? 11 : 0,
        bottomPercent: 0,
        leftPercent: 0,
        rightPercent: 0,
      };

      if (switchingCaptureMediaId) {
        store.updateMediaItem(switchingCaptureMediaId, {
          windowSourceId: win.id,
          windowTitle: win.name,
          windowCrop: crop,
        });
        if (store.program.mediaId === switchingCaptureMediaId) {
          pushSnapshot(store.refreshActiveProgramLayer());
        }
        showToast(`Switched capture window to "${win.name}"`, 'success');
      } else {
        const created = store.addWindowCaptureMedia({
          name: win.name,
          sourceId: win.id,
          windowTitle: win.name,
          crop,
        });
        store.loadPreviewFromMedia(created.id);
        showToast(`Added live window "${win.name}" to Preview`, 'success');
      }

      setSwitchingCaptureMediaId(null);
      setWindowPickerOpen(false);
    },
    [pushSnapshot, showToast, switchingCaptureMediaId]
  );

  const handleAddWebUrl = useCallback(
    (name: string, url: string) => {
      const store = useSwitcherStore.getState();
      const created = store.addWebUrlMedia({ name, url });
      store.loadPreviewFromMedia(created.id);
      showToast(`Added Web URL "${created.name}" to Preview`, 'success');
    },
    [showToast]
  );

  const handleSelectWebcam = useCallback(
    (params: { name: string; deviceId: string; label: string; mirrored: boolean }) => {
      const store = useSwitcherStore.getState();
      const created = store.addWebcamMedia(params);
      store.loadPreviewFromMedia(created.id);
      if (store.program.mediaId === created.id) {
        pushSnapshot(store.refreshActiveProgramLayer());
      }
      showToast(`Camera "${created.name}" cued to Preview`, 'success');
    },
    [pushSnapshot, showToast]
  );

  const handleOpenInteractiveBrowser = useCallback(
    async (_mediaId: string, url: string) => {
      const res = await window.stageDesk.openInteractiveBrowser(url);
      if (!res.ok || !res.sourceId) {
        showToast(res.error || 'Failed to open Interactive Browser window', 'error');
        return;
      }
      const store = useSwitcherStore.getState();
      const created = store.addWindowCaptureMedia({
        name: `Interactive: ${res.title || url}`,
        sourceId: res.sourceId,
        windowTitle: res.title || 'StageDesk Interactive Browser',
        crop: { topPercent: 0, bottomPercent: 0, leftPercent: 0, rightPercent: 0 },
      });
      store.loadPreviewFromMedia(created.id);
      showToast('Interactive Browser opened & cued to Preview! Click inside it while live.', 'success');
    },
    [showToast]
  );

  const handlePickStandby = useCallback(async () => {
    const filePath = await window.stageDesk.selectStandbyFile();
    if (!filePath) return;
    const mediaKind = inferMediaType(filePath) === 'video' ? 'video' : 'image';
    const snap = useSwitcherStore.getState().setStandbyConfig({
      filePath,
      mediaKind,
      label: getFileBaseName(filePath),
    });
    pushSnapshot(snap);
    showToast(`Set Standby backdrop: ${getFileBaseName(filePath)}`, 'success');
  }, [pushSnapshot, showToast]);

  const handlePickLogo = useCallback(async () => {
    const paths = await window.stageDesk.selectImageFiles(false);
    if (paths.length === 0) return;
    const snap = useSwitcherStore.getState().setLogoOverlay({
      filePath: paths[0],
      enabled: true,
    });
    pushSnapshot(snap);
    showToast(`Logo overlay enabled: ${getFileBaseName(paths[0])}`, 'success');
  }, [pushSnapshot, showToast]);

  const handlePickCustomImageOverlay = useCallback(async () => {
    const paths = await window.stageDesk.selectImageFiles(true);
    if (paths.length === 0) return;
    const store = useSwitcherStore.getState();
    for (const p of paths) {
      store.addImageOverlay(p);
    }
    pushSnapshot();
    showToast(
      `Added ${paths.length} Custom Image Overlay${paths.length > 1 ? 's' : ''} — drag to position and click SHOW!`,
      'success'
    );
  }, [pushSnapshot, showToast]);

  const handleImportAudio = useCallback(async () => {
    const paths = await window.stageDesk.selectAudioFiles();
    await importAudioPaths(paths);
  }, [importAudioPaths]);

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

    for (const item of res.data.mediaBin) {
      if (item.type === 'ppt' && !item.missing) {
        void exportPptDeck(item.id, item.filePath, false);
      } else if (item.type === 'pdf' && !item.missing) {
        void renderPdfDeck(item.id, item.filePath, false);
      }
    }
  }, [exportPptDeck, pushSnapshot, renderPdfDeck, showToast]);

  const handleNewShow = useCallback(() => {
    useSwitcherStore.getState().resetShow();
    sendBgmCommand({ type: 'BGM_STOP', fadeOut: false });
    void window.stageDesk?.stopLivePpt();
    void window.stageDesk?.closeInteractiveBrowser();
    pushSnapshot();
    showToast('Started a new blank show', 'info');
  }, [pushSnapshot, sendBgmCommand, showToast]);

  // Global Broadcast Keyboard Shortcuts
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
      } else if (e.key === 'F11') {
        e.preventDefault();
        handleToggleStandby();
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
        const navTarget =
          st.directLiveSlideNav && isSlideDeckType(progMedia?.type)
            ? 'program'
            : st.inspectorTarget === 'preview'
              ? 'preview'
              : 'program';
        void handleSlideStep(1, navTarget);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        const st = useSwitcherStore.getState();
        const progMedia = st.mediaBin.find((m) => m.id === st.program.mediaId);
        const navTarget =
          st.directLiveSlideNav && isSlideDeckType(progMedia?.type)
            ? 'program'
            : st.inspectorTarget === 'preview'
              ? 'preview'
              : 'program';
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
  }, [handleCut, handleFade, handleSlideStep, handleToggleFtb, handleToggleStandby]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0a0b0d] text-zinc-100">
      <TopBar
        onNewShow={handleNewShow}
        onOpenShow={() => void handleOpenShow()}
        onSaveShow={() => void handleSaveShow()}
        onToggleOutput={(windowed) => void handleToggleOutput(windowed)}
        onOpenLedMapping={() => setLedModalOpen(true)}
        onRefreshDisplays={() => void refreshDisplayTopology(true)}
        onExtendDisplays={() => void handleExtendDisplays()}
        onOpenHelp={() => setHelpModalOpen(true)}
        onSyncOutput={() => pushSnapshot()}
      />

      <MonitorDeck
        onCut={handleCut}
        onFade={handleFade}
        onToggleFtb={handleToggleFtb}
        onToggleStandby={handleToggleStandby}
        onClearBlack={handleClearBlack}
        onVideoPlay={() => window.stageDesk?.sendToOutput({ type: 'VIDEO_PLAY' })}
        onVideoPause={() => window.stageDesk?.sendToOutput({ type: 'VIDEO_PAUSE' })}
        onVideoRestart={() => window.stageDesk?.sendToOutput({ type: 'VIDEO_RESTART' })}
        onVideoSeek={(time) => window.stageDesk?.sendToOutput({ type: 'VIDEO_SEEK', time })}
        onSyncOutput={() => pushSnapshot()}
      />

      {/* Lower 3-Panel Operations Deck */}
      <main className="grid min-h-0 flex-1 grid-cols-[290px_1fr_300px] gap-2.5 p-2.5">
        <RundownPanel onTakeCue={handleTakeCue} />

        <ActiveDeckInspector
          onSlideStep={(delta, target) => void handleSlideStep(delta, target)}
          onSlideGoto={(idx, target) => void handleSlideGoto(idx, target)}
          onReExportPpt={(mediaId) => {
            const media = useSwitcherStore.getState().mediaBin.find((m) => m.id === mediaId);
            if (media) void exportPptDeck(media.id, media.filePath, true);
          }}
          onReRenderPdf={(mediaId) => {
            const media = useSwitcherStore.getState().mediaBin.find((m) => m.id === mediaId);
            if (media) void renderPdfDeck(media.id, media.filePath, true);
          }}
          onAddSlideshowImages={(mediaId) => void handleAddSlideshowImages(mediaId)}
          onStartLivePpt={(mediaId) => void handleStartLivePpt(mediaId)}
          onStopLivePpt={() => void handleStopLivePpt()}
          onSwitchCaptureWindow={(mediaId) => {
            setSwitchingCaptureMediaId(mediaId);
            setWindowPickerOpen(true);
          }}
          onOpenWebcamPicker={() => setWebcamPickerOpen(true)}
          onOpenInteractiveBrowser={(mediaId, url) => void handleOpenInteractiveBrowser(mediaId, url)}
          onWebNav={sendWebNavCommand}
          onPickStandby={() => void handlePickStandby()}
          onPickLogo={() => void handlePickLogo()}
          onPickCustomImageOverlay={() => void handlePickCustomImageOverlay()}
          onImportAudio={() => void handleImportAudio()}
          onDropAudioFiles={(paths) => void importAudioPaths(paths)}
          onBgmCommand={sendBgmCommand}
          onSyncOutput={() => pushSnapshot()}
        />

        <MediaBinPanel
          onImportClick={() => void handleImportClick()}
          onCreateSlideshowClick={() => void handleCreateSlideshowClick()}
          onOpenWindowPicker={() => {
            setSwitchingCaptureMediaId(null);
            setWindowPickerOpen(true);
          }}
          onOpenWebcamPicker={() => setWebcamPickerOpen(true)}
          onOpenWebUrlModal={() => setWebUrlModalOpen(true)}
          onDropFiles={(paths) => void importPaths(paths)}
          onInstantCut={handleInstantCut}
        />
      </main>

      <LedMappingModal
        open={ledModalOpen}
        onClose={() => setLedModalOpen(false)}
        onSyncOutput={() => pushSnapshot()}
      />

      <WindowPickerModal
        open={windowPickerOpen}
        title={
          switchingCaptureMediaId
            ? 'Switch Live Captured Window'
            : 'Capture Live Window (Google Chrome / App)'
        }
        onClose={() => {
          setSwitchingCaptureMediaId(null);
          setWindowPickerOpen(false);
        }}
        onSelect={handleSelectWindow}
      />

      <WebUrlModal
        open={webUrlModalOpen}
        onClose={() => setWebUrlModalOpen(false)}
        onAdd={handleAddWebUrl}
      />

      {(() => {
        const existingWebcam = useSwitcherStore.getState().mediaBin.find((m) => m.type === 'webcam');
        return (
          <WebcamPickerModal
            open={webcamPickerOpen}
            initialDeviceId={existingWebcam?.webcamDeviceId}
            initialMirrored={existingWebcam?.webcamMirrored}
            onClose={() => setWebcamPickerOpen(false)}
            onSelect={handleSelectWebcam}
          />
        );
      })()}

      <HelpGuideModal
        open={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        onStartTour={() => setTourOpen(true)}
      />

      <OnboardingTour open={tourOpen} onClose={() => setTourOpen(false)} />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-md border px-3.5 py-2 text-xs font-medium shadow-2xl ${
            toast.tone === 'error'
              ? 'border-red-500/40 bg-[#181214] text-red-200'
              : toast.tone === 'warn'
                ? 'border-amber-500/35 bg-[#181611] text-amber-200'
                : 'border-white/[0.14] bg-[#16181e] text-zinc-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};
