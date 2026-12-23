import { beforeEach, describe, expect, it } from 'vitest';
import { useSwitcherStore } from '../useSwitcherStore';

describe('useSwitcherStore', () => {
  beforeEach(() => {
    useSwitcherStore.getState().resetShow();
    useSwitcherStore.getState().setLivePpt({
      running: false,
      mediaId: null,
      filePath: null,
      sourceId: null,
      currentSlide: 1,
      totalSlides: 0,
    });
  });

  it('imports supported AVP and PPT files, ignores unsupported files, and deduplicates', () => {
    const store = useSwitcherStore.getState();
    const added = store.addMediaFiles([
      'C:\\Media\\Prayer.mp4',
      'C:\\Media\\Speech.pptx',
      'C:\\Media\\readme.txt',
      'C:\\Media\\Prayer.mp4', // duplicate in same call handled after first pass or next call
    ]);
    // Ensure unsupported file is filtered out
    expect(added.map((m) => m.type)).toContain('video');
    expect(added.map((m) => m.type)).toContain('ppt');
    expect(added.some((m) => m.name.endsWith('.txt'))).toBe(false);

    // Second import of same file should not duplicate
    const again = useSwitcherStore.getState().addMediaFiles(['C:\\Media\\Speech.pptx']);
    expect(again).toHaveLength(0);
  });

  it('transitions smoothly between AVP and PPT while remembering last PPT slide index', () => {
    const store = useSwitcherStore.getState();
    const [avp, ppt] = store.addMediaFiles(['C:\\Media\\Opening.mp4', 'C:\\Media\\Awards.pptx']);

    // Populate exported slides for the PPT
    useSwitcherStore.getState().updateMediaItem(ppt.id, {
      exportStatus: 'ready',
      slideCount: 4,
      slides: [
        { index: 1, imagePath: 'C:\\cache\\slide_001.png', title: 'Intro', notes: '' },
        { index: 2, imagePath: 'C:\\cache\\slide_002.png', title: 'Honors', notes: '' },
        { index: 3, imagePath: 'C:\\cache\\slide_003.png', title: 'Special', notes: '' },
        { index: 4, imagePath: 'C:\\cache\\slide_004.png', title: 'Closing', notes: '' },
      ],
    });

    // Build Rundown: 01. Opening AVP -> 02. Awards PPT
    const cue1 = useSwitcherStore.getState().addCueFromMedia(avp.id)!;
    const cue2 = useSwitcherStore.getState().addCueFromMedia(ppt.id)!;
    expect(useSwitcherStore.getState().rundown).toHaveLength(2);

    // Cue 1 -> Preview -> Fade to Program
    useSwitcherStore.getState().loadPreviewFromCue(cue1.id);
    const snap1 = useSwitcherStore.getState().take('fade');
    expect(snap1.activeLayer).toBe('B');
    expect(snap1.layerB.kind).toBe('video');
    expect(snap1.transitionType).toBe('fade');
    // Auto-advance Preview should now point to Cue 2 (Awards PPT)!
    expect(useSwitcherStore.getState().preview.cueId).toBe(cue2.id);

    // Fade Cue 2 (Awards PPT) Live -> goes to Layer A
    const snap2 = useSwitcherStore.getState().take('fade');
    expect(snap2.activeLayer).toBe('A');
    expect(snap2.layerA.kind).toBe('ppt-slide');
    expect(snap2.layerA.slideIndex).toBe(1);
    expect(snap2.layerA.preloadImagePaths).toEqual(['C:\\cache\\slide_002.png', 'C:\\cache\\slide_003.png']);

    // Step forward to Slide 3 on Program
    useSwitcherStore.getState().stepProgramSlide(1);
    const stepRes = useSwitcherStore.getState().stepProgramSlide(1);
    expect(stepRes?.slideIndex).toBe(3);
    expect(useSwitcherStore.getState().program.slideIndex).toBe(3);

    // Switch away to Opening AVP
    useSwitcherStore.getState().loadPreviewFromCue(cue1.id);
    useSwitcherStore.getState().take('cut');
    expect(useSwitcherStore.getState().program.mediaId).toBe(avp.id);

    // Switch back to Awards PPT -> MUST remember Slide 3!
    useSwitcherStore.getState().loadPreviewFromCue(cue2.id);
    expect(useSwitcherStore.getState().preview.slideIndex).toBe(3);
    const snapBack = useSwitcherStore.getState().take('fade');
    const activeLayer = snapBack.activeLayer === 'A' ? snapBack.layerA : snapBack.layerB;
    expect(activeLayer.kind).toBe('ppt-slide');
    expect(activeLayer.slideIndex).toBe(3);
  });

  it('uses Live Animated PPT capture source when pptMode is live and worker is running', () => {
    const [ppt] = useSwitcherStore.getState().addMediaFiles(['C:\\Media\\Animated.pptx']);
    useSwitcherStore.getState().updateMediaItem(ppt.id, { pptMode: 'live', slideCount: 5 });
    useSwitcherStore.getState().setLivePpt({
      running: true,
      mediaId: ppt.id,
      filePath: ppt.filePath,
      sourceId: 'window:12345:0',
      currentSlide: 2,
      totalSlides: 5,
    });

    useSwitcherStore.getState().loadPreviewFromMedia(ppt.id);
    const snap = useSwitcherStore.getState().take('fade');
    const active = snap.activeLayer === 'A' ? snap.layerA : snap.layerB;
    expect(active.kind).toBe('ppt-live');
    expect(active.liveSourceId).toBe('window:12345:0');
    expect(active.slideIndex).toBe(2);
  });

  it('toggles FTB and lifts FTB automatically when taking a new source', () => {
    const [avp] = useSwitcherStore.getState().addMediaFiles(['C:\\Media\\Anthem.mp4']);
    const ftbOn = useSwitcherStore.getState().toggleFtb();
    expect(ftbOn.ftb).toBe(true);

    useSwitcherStore.getState().loadPreviewFromMedia(avp.id);
    const afterTake = useSwitcherStore.getState().take('cut');
    expect(afterTake.ftb).toBe(false);
  });

  it('reorders Rundown cues and round-trips show file serialization', () => {
    const [m1, m2] = useSwitcherStore.getState().addMediaFiles(['C:\\a.mp4', 'C:\\b.pptx']);
    const c1 = useSwitcherStore.getState().addCueFromMedia(m1.id)!;
    const hdr = useSwitcherStore.getState().addHeaderCue('PART II');
    const c2 = useSwitcherStore.getState().addCueFromMedia(m2.id)!;

    useSwitcherStore.getState().reorderCue(2, 0);
    expect(useSwitcherStore.getState().rundown.map((c) => c.id)).toEqual([c2.id, c1.id, hdr.id]);

    useSwitcherStore.getState().setShowName('Graduation 2026');
    useSwitcherStore.getState().setOutputConfig({
      mappingMode: 'custom',
      customRect: { x: 0, y: 0, width: 1280, height: 768 },
    });

    const saved = useSwitcherStore.getState().buildShowFileData();
    useSwitcherStore.getState().resetShow();
    expect(useSwitcherStore.getState().rundown).toHaveLength(0);

    useSwitcherStore.getState().loadShowFileData(saved, 'C:\\Shows\\grad.stagedesk.json');
    expect(useSwitcherStore.getState().showName).toBe('Graduation 2026');
    expect(useSwitcherStore.getState().rundown).toHaveLength(3);
    expect(useSwitcherStore.getState().outputConfig.mappingMode).toBe('custom');
    expect(useSwitcherStore.getState().outputConfig.customRect.width).toBe(1280);
  });

  it('manages Phase 2 Overlays & Standby (standby latch, logo bug, animated lower-thirds)', () => {
    const store = useSwitcherStore.getState();

    // Standby backdrop + FTB interaction
    store.setStandbyConfig({
      filePath: 'C:\\Backdrop\\loop.mp4',
      mediaKind: 'video',
      label: 'loop.mp4',
    });
    store.setFtb(true);
    const standbySnap = useSwitcherStore.getState().toggleStandby();
    expect(standbySnap.overlays.standby.enabled).toBe(true);
    expect(standbySnap.ftb).toBe(false); // Turning Standby ON lifts FTB

    // Taking a media cue lifts Standby automatically
    const [img] = useSwitcherStore.getState().addMediaFiles(['C:\\Graphics\\Poster.png']);
    expect(img.type).toBe('image');
    useSwitcherStore.getState().loadPreviewFromMedia(img.id);
    const afterTake = useSwitcherStore.getState().take('fade');
    expect(afterTake.overlays.standby.enabled).toBe(false);
    const active = afterTake.activeLayer === 'A' ? afterTake.layerA : afterTake.layerB;
    expect(active.kind).toBe('image');

    // Logo bug toggle & settings
    useSwitcherStore.getState().setLogoOverlay({ filePath: 'C:\\Logo\\school.png', position: 'bottom-right' });
    const logoOn = useSwitcherStore.getState().toggleLogoOverlay();
    expect(logoOn.overlays.logo.enabled).toBe(true);
    expect(logoOn.overlays.logo.position).toBe('bottom-right');

    // Lower-Third preset add / show / hide / remove
    const preset = useSwitcherStore.getState().addLowerThirdPreset({
      title: 'Dr. Maria Santos',
      subtitle: 'School Principal',
      accent: 'amber',
      style: 'pill',
    });
    const shown = useSwitcherStore.getState().showLowerThirdPreset(preset.id);
    expect(shown.overlays.lowerThird.enabled).toBe(true);
    expect(shown.overlays.lowerThird.activePresetId).toBe(preset.id);

    const afterRemove = useSwitcherStore.getState().removeLowerThirdPreset(preset.id);
    expect(afterRemove.overlays.lowerThird.enabled).toBe(false);
  });

  it('supports Phase 2 PDF decks and multi-image slideshows with reorder & slide navigation', () => {
    const [pdf] = useSwitcherStore.getState().addMediaFiles(['C:\\Canva\\Recognition.pdf']);
    expect(pdf.type).toBe('pdf');
    useSwitcherStore.getState().updateMediaItem(pdf.id, {
      exportStatus: 'ready',
      slideCount: 2,
      slides: [
        { index: 1, imagePath: 'C:\\cache\\page_001.png', title: 'Page 1', notes: '' },
        { index: 2, imagePath: 'C:\\cache\\page_002.png', title: 'Page 2', notes: '' },
      ],
    });

    useSwitcherStore.getState().loadPreviewFromMedia(pdf.id);
    useSwitcherStore.getState().take('fade');
    const step = useSwitcherStore.getState().stepProgramSlide(1);
    expect(step?.slideIndex).toBe(2);

    // Multi-image slideshow creation, append, reorder, remove
    const deck = useSwitcherStore.getState().createImageSlideshow('Awards Photos', [
      'C:\\Img\\a.png',
      'C:\\Img\\b.jpg',
    ])!;
    expect(deck.type).toBe('slideshow');
    expect(deck.slideCount).toBe(2);

    useSwitcherStore.getState().addImagesToSlideshow(deck.id, ['C:\\Img\\c.webp']);
    useSwitcherStore.getState().reorderSlideshowSlide(deck.id, 2, 0);
    const updated = useSwitcherStore.getState().mediaBin.find((m) => m.id === deck.id)!;
    expect(updated.slides?.map((s) => s.imagePath)).toEqual(['C:\\Img\\c.webp', 'C:\\Img\\a.png', 'C:\\Img\\b.jpg']);

    useSwitcherStore.getState().removeSlideshowSlide(deck.id, 2);
    const afterDel = useSwitcherStore.getState().mediaBin.find((m) => m.id === deck.id)!;
    expect(afterDel.slideCount).toBe(2);
    expect(afterDel.slides?.map((s) => s.index)).toEqual([1, 2]);
  });

  it('manages Phase 2 Independent BGM Audio Deck tracks, auto-duck config, and show file v2 persistence', () => {
    const added = useSwitcherStore.getState().addAudioTracks([
      'C:\\Audio\\Anthem.mp3',
      'C:\\Audio\\Fanfare.wav',
      'C:\\Audio\\NotAudio.txt',
      'C:\\Audio\\Anthem.mp3',
    ]);
    expect(added).toHaveLength(2);
    expect(useSwitcherStore.getState().bgm.activeTrackId).toBe(added[0].id);

    useSwitcherStore.getState().setBgmConfig({ volume: 0.6, autoDuck: true, duckLevel: 0.15 });
    const saved = useSwitcherStore.getState().buildShowFileData();
    expect(saved.version).toBe(3);
    expect(saved.bgm?.tracks).toHaveLength(2);
    expect(saved.bgm?.duckLevel).toBe(0.15);

    useSwitcherStore.getState().resetShow();
    expect(useSwitcherStore.getState().bgm.tracks).toHaveLength(0);

    useSwitcherStore.getState().loadShowFileData(saved, 'C:\\Shows\\event2.stagedesk.json');
    expect(useSwitcherStore.getState().bgm.tracks).toHaveLength(2);
    expect(useSwitcherStore.getState().bgm.volume).toBe(0.6);
  });

  it('applies per-PPT media and cue scaling overrides live with correct precedence', () => {
    const [ppt] = useSwitcherStore.getState().addMediaFiles(['C:\\Slides\\Legacy4x3.pptx']);
    useSwitcherStore.getState().updateMediaItem(ppt.id, {
      exportStatus: 'ready',
      slideCount: 1,
      slides: [{ index: 1, imagePath: 'C:\\cache\\s1.png', title: 'Slide 1', notes: '' }],
      scaleMode: 'cover',
    });

    // Loaded from Media Bin directly -> uses media.scaleMode ('cover')
    useSwitcherStore.getState().loadPreviewFromMedia(ppt.id);
    const snap1 = useSwitcherStore.getState().take('cut');
    const active1 = snap1.activeLayer === 'A' ? snap1.layerA : snap1.layerB;
    expect(active1.scaleMode).toBe('cover');

    // Switching live to 'stretch' updates Program layer immediately
    useSwitcherStore.getState().updateMediaItem(ppt.id, { scaleMode: 'stretch' });
    const snap2 = useSwitcherStore.getState().refreshActiveProgramLayer();
    const active2 = snap2.activeLayer === 'A' ? snap2.layerA : snap2.layerB;
    expect(active2.scaleMode).toBe('stretch');

    // Cue override takes precedence over media default
    const cue = useSwitcherStore.getState().addCueFromMedia(ppt.id)!;
    useSwitcherStore.getState().updateCue(cue.id, { scaleMode: 'contain' });
    useSwitcherStore.getState().loadPreviewFromCue(cue.id);
    const snap3 = useSwitcherStore.getState().take('cut');
    const active3 = snap3.activeLayer === 'A' ? snap3.layerA : snap3.layerB;
    expect(active3.scaleMode).toBe('contain');
  });

  it('manages Phase 3 Multiple Custom Image Overlays (position, size, reorder, toggle, remove)', () => {
    const img1 = useSwitcherStore.getState().addImageOverlay('C:\\Overlays\\frame.png', 'Event Frame');
    const img2 = useSwitcherStore.getState().addImageOverlay('C:\\Overlays\\qr.png', 'Feedback QR');

    expect(useSwitcherStore.getState().overlays.images).toHaveLength(2);
    expect(img1.xPercent).toBe(50);

    // Clamp & update position + size
    useSwitcherStore.getState().updateImageOverlay(img2.id, {
      xPercent: 85,
      yPercent: 80,
      widthPercent: 18,
      opacity: 0.9,
    });
    const afterToggle = useSwitcherStore.getState().toggleImageOverlay(img2.id);
    const qr = afterToggle.overlays.images.find((i) => i.id === img2.id)!;
    expect(qr.enabled).toBe(true);
    expect(qr.xPercent).toBe(85);
    expect(qr.widthPercent).toBe(18);

    // Reorder layers
    useSwitcherStore.getState().reorderImageOverlay(1, 0);
    expect(useSwitcherStore.getState().overlays.images[0].id).toBe(img2.id);

    // Remove overlay
    useSwitcherStore.getState().removeImageOverlay(img1.id);
    expect(useSwitcherStore.getState().overlays.images).toHaveLength(1);
  });

  it('manages Phase 3 Event Countdown Timer lifecycle and wall-clock sync', () => {
    useSwitcherStore.getState().resetTimer(120);
    expect(useSwitcherStore.getState().overlays.timer.durationSec).toBe(120);
    expect(useSwitcherStore.getState().overlays.timer.remainingSec).toBe(120);

    const started = useSwitcherStore.getState().startTimer();
    expect(started.overlays.timer.running).toBe(true);
    expect(started.overlays.timer.targetEndTimeMs).not.toBeNull();

    // Live nudge +60s while running
    const nudged = useSwitcherStore.getState().nudgeTimer(60);
    expect(nudged.overlays.timer.remainingSec).toBeGreaterThanOrEqual(179);

    const paused = useSwitcherStore.getState().pauseTimer();
    expect(paused.overlays.timer.running).toBe(false);
    expect(paused.overlays.timer.targetEndTimeMs).toBeNull();

    const visible = useSwitcherStore.getState().toggleTimerVisible();
    expect(visible.overlays.timer.enabled).toBe(true);
  });

  it('supports Phase 3 Chrome Window Capture, Built-in Web URL, and v3 show file persistence', () => {
    const win = useSwitcherStore.getState().addWindowCaptureMedia({
      name: 'Google Chrome — Raffle',
      sourceId: 'window:777:0',
      windowTitle: 'Wheel of Names - Google Chrome',
      crop: { topPercent: 11, bottomPercent: 0, leftPercent: 0, rightPercent: 0 },
    });

    useSwitcherStore.getState().loadPreviewFromMedia(win.id);
    const snapWin = useSwitcherStore.getState().take('fade');
    const activeWin = snapWin.activeLayer === 'A' ? snapWin.layerA : snapWin.layerB;
    expect(activeWin.kind).toBe('window-capture');
    expect(activeWin.liveSourceId).toBe('window:777:0');
    expect(activeWin.windowCrop?.topPercent).toBe(11);

    const web = useSwitcherStore.getState().addWebUrlMedia({
      name: 'Slido Live',
      url: 'slido.com/event',
    });
    expect(web.webUrl).toBe('https://slido.com/event');
    useSwitcherStore.getState().loadPreviewFromMedia(web.id);
    const snapWeb = useSwitcherStore.getState().take('cut');
    const activeWeb = snapWeb.activeLayer === 'A' ? snapWeb.layerA : snapWeb.layerB;
    expect(activeWeb.kind).toBe('web-url');
    expect(activeWeb.webUrl).toBe('https://slido.com/event');

    // v3 show file round-trip
    useSwitcherStore.getState().addImageOverlay('C:\\Overlays\\sponsor.png', 'Sponsor');
    useSwitcherStore.getState().setTimerConfig({ label: 'QUIZ BEE', style: 'stage' });
    const saved = useSwitcherStore.getState().buildShowFileData();
    expect(saved.version).toBe(3);
    expect(saved.overlays?.images).toHaveLength(1);
    expect(saved.overlays?.timer.label).toBe('QUIZ BEE');

    useSwitcherStore.getState().resetShow();
    useSwitcherStore.getState().loadShowFileData(saved, 'C:\\Shows\\phase3.stagedesk.json');
    expect(useSwitcherStore.getState().overlays.images).toHaveLength(1);
    expect(useSwitcherStore.getState().overlays.timer.style).toBe('stage');
    expect(useSwitcherStore.getState().mediaBin.some((m) => m.type === 'web-url')).toBe(true);
  });

  it('supports non-destructive video cue trimming, splitting at playhead, and layer propagation', () => {
    const [avp] = useSwitcherStore.getState().addMediaFiles(['C:\\AVP\\ProgramHighlight.mp4']);
    useSwitcherStore.getState().updateMediaItem(avp.id, { duration: 180 });
    const cue = useSwitcherStore.getState().addCueFromMedia(avp.id)!;

    // Invalid split near edges should return null
    expect(useSwitcherStore.getState().splitCue(cue.id, 0.2)).toBeNull();
    expect(useSwitcherStore.getState().splitCue(cue.id, 179.8)).toBeNull();

    // Valid split at 75.5s creates Part 1 & Part 2 cleanly in Rundown
    const parts = useSwitcherStore.getState().splitCue(cue.id, 75.5);
    expect(parts).not.toBeNull();
    const [part1, part2] = parts!;
    expect(part1.label).toBe('ProgramHighlight (Part 1)');
    expect(part1.trimStartSec).toBeUndefined();
    expect(part1.trimEndSec).toBe(75.5);
    expect(part2.label).toBe('ProgramHighlight (Part 2)');
    expect(part2.trimStartSec).toBe(75.5);
    expect(part2.trimEndSec).toBeUndefined();
    expect(useSwitcherStore.getState().rundown.map((c) => c.id)).toEqual([part1.id, part2.id]);

    // Taking Part 2 propagates trim bounds onto the active Program layer
    useSwitcherStore.getState().loadPreviewFromCue(part2.id);
    const snap = useSwitcherStore.getState().take('fade');
    const active = snap.activeLayer === 'A' ? snap.layerA : snap.layerB;
    expect(active.trimStartSec).toBe(75.5);
    expect(active.trimEndSec).toBeUndefined();
  });

  it('supports 1-input webcam capture device reuse, mirroring, and live layer propagation', () => {
    const cam = useSwitcherStore.getState().addWebcamMedia({
      name: 'Stage Front Cam',
      deviceId: 'cam_dev_1',
      label: 'USB Video Capture',
      mirrored: true,
    });
    expect(cam.type).toBe('webcam');
    expect(cam.webcamMirrored).toBe(true);

    // Updating the 1-input webcam reuses the same media slot cleanly
    const cam2 = useSwitcherStore.getState().addWebcamMedia({
      name: 'Laptop Webcam',
      deviceId: 'cam_dev_2',
      label: 'Integrated Camera',
      mirrored: false,
    });
    expect(cam2.id).toBe(cam.id);
    expect(useSwitcherStore.getState().mediaBin.filter((m) => m.type === 'webcam')).toHaveLength(1);

    useSwitcherStore.getState().loadPreviewFromMedia(cam2.id);
    const snap = useSwitcherStore.getState().take('fade');
    const active = snap.activeLayer === 'A' ? snap.layerA : snap.layerB;
    expect(active.kind).toBe('webcam');
    expect(active.webcamDeviceId).toBe('cam_dev_2');
    expect(active.webcamMirrored).toBe(false);
  });
});
