<p align="center">
  <img src="./logo.png" alt="StageDesk Logo" width="460" />
</p>

# StageDesk — Local Unified AVP & PowerPoint LED Wall Switcher

A free, open-source, 100% local Windows desktop switcher (**Electron + React + TypeScript**) built for school programs, church services, auditoriums, and live LED wall / projector operators. Switch cleanly between **AVP videos**, **Microsoft PowerPoint decks**, **Canva PDFs**, **Image Slideshows**, **Chrome windows**, **Overlays**, and **Background Music** from a single hardware-style Operator Console—without ever Alt-Tabbing away from Display 2.

---

## Download (Windows — No Setup Required)

Grab the latest standalone build from **[GitHub Releases](https://github.com/loydskie11/StageDesk-Local-VMix/releases)**:
- **`StageDesk-Portable-2.1.0.exe`** — Zero-install single executable (run from Desktop or USB)
- **`StageDesk-Setup-2.1.0.exe`** — Standard Windows installer

> **SmartScreen note:** Because releases are indie-built and not EV code-signed, Windows may show *"Windows protected your PC"* on first launch. Click **More info → Run anyway** (or build directly from source below).

---

## What's New in v2.1.0
- **Non-Destructive Video Slicing & Trimming:** Dual-handle timeline slider with live Preview frame scrubbing, `-0.5s`/`+0.5s` nudges, **`Set In` / `Set Out`** at the Preview playhead, and **Split at Playhead** to slice one AVP into two Rundown cues—without re-encoding or altering the original file.
- **True A/B Crossfade & Fade Presets:** Select **`250ms`**, **`500ms`**, **`1s`**, or **`1.5s`** fade durations with smooth compositor A/B dissolves mirrored across both Display 2 and the console Program monitor, paired with clean video audio volume ramps.
- **Highlighted Rundown Sections & Drop-Gap Drag-Drop:** Section headers stand out cleanly with double-click inline rename, and dragging cues or sections opens a monochrome insertion gap between neighboring rows before you drop.
- **Hardware-Style Monochrome Console (`v2.0`):** Clean, distraction-free dark operator layout where `LIVE` (red) and `PRV` (green) tally states stand out immediately.

---

## Features
- **Dual-Monitor Broadcast Workflow:** Preview (Green) + Program (Red) monitors on your laptop screen, one-click frameless fullscreen output on Display 2 (HDMI LED Wall / TV), single-screen safety guard, emergency `Esc` output close, and Windowed Test Mode (`Test Win`).
- **Dual-Mode PowerPoint Engine (Local Office COM):**
  - *Exported Slides Mode:* Silently renders crisp 1920×1080 PNG slides via local Microsoft PowerPoint with thumbnails, speaker notes, and automatic last-slide memory when switching to videos and back.
  - *Live Animated Mode:* Runs PowerPoint in windowed capture mode behind StageDesk so click animations, Morph transitions, and embedded slide videos play inside the switcher.
- **Overlays & Standby Studio (Layer C):**
  - **Custom Image Overlays:** Interactive 16:9 drag-and-position canvas (X/Y, width %, opacity, layer order, Full Frame & corner presets — great for QR codes, sponsor banners, and PNG frames).
  - **Event Countdown Timer:** Wall-clock synced across displays with Corner Pill & Center Stage styles, `1m`–`15m` or custom `MM:SS`, live `-30s`/`+1m` nudges, amber/red alerts, and `TIME'S UP!` state.
  - Looping **Standby Motion Backdrop** (`F11`), persistent **Logo Bug**, and **Animated Lower-Third Cards**.
- **Live Browser & Chrome Capture:**
  - **Window Capture (`+ Chrome`):** Capture Google Chrome, Edge, Zoom, or Canva with live edge-crop sliders (1-click *"Hide Chrome Bar 11%"* hides tabs and address bars).
  - **Built-in Web URL (`+ Web URL`):** Native `<webview>` cues with Back/Forward/Reload/Zoom + **Interactive Capture** pop-out window.
- **Display Duplicate-Mode Helper:** Shows true physical display resolutions (`1920×1080`), quick **↻ Refresh Displays**, and detects when an external HDMI LED wall (e.g. NovaStar) is in Windows Duplicate mode with a 1-click **`Extend`** button.
- **PDF & Image Slideshows:**
  - Offline **PDF deck rendering** (`pdfjs-dist` with local PNG caching) for Canva exports.
  - **Still Graphics** and **Multi-Image Slideshow Decks** with slide reordering and `←`/`→` navigation.
- **Independent Audio / BGM Deck:**
  - Background music & stingers (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.flac`) that persist across slide flips and transitions.
  - Smooth **Fade-In / Fade-Out**, loop vs. one-shot stinger mode, Mute-on-FTB, and **Broadcast Auto-Ducking** when Program video plays.
- **LED Pixel Mapping:** Full Display or Custom Pixel Region (`X`, `Y`, `Width`, `Height`) with `Auto` / `Fit` / `Fill` / `Stretch` scaling and a built-in LED alignment test grid.
- **Event Rundown & Show Files:** Highlighted section dividers, drag-and-drop cue reordering with visual drop-gap indicator, color-coded remaining-time countdown, FTB (`F12`), and `.stagedesk.json` show save/load.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Enter` / `F1` | Instant **CUT** Preview → Program |
| `Space` / `F2` | Smooth **FADE** Preview → Program (uses selected duration) |
| `←` / `→` (`PageUp` / `PageDown`) | Previous / Next Slide |
| `F11` | Toggle Standby Backdrop |
| `F12` | Toggle Fade to Black (FTB) |
| `Esc` (on output window) | Close Program Output window |

---

## Run from Source (Windows)

```bash
npm install
npm run build
npm run start
```

Or double-click `launch-stagedesk.bat`. See [USER_MANUAL.md](./USER_MANUAL.md) for the full operator guide.

### Development & Testing

```bash
npm run dev        # Vite dev server + Electron hot launch
npm run typecheck  # TypeScript check (renderer + Electron main)
npm test           # Run Vitest unit suite
```

### Building Windows Executables

```bash
npm run dist:portable   # Builds release/StageDesk-Portable-2.1.0.exe (zero-install)
npm run dist:installer  # Builds release/StageDesk-Setup-2.1.0.exe (Windows Setup Wizard)
npm run dist:win        # Builds both
```
