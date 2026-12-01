<p align="center">
  <img src="./logo.png" alt="StageDesk Logo" width="460" />
</p>

# StageDesk — Local Unified AVP & PowerPoint LED Wall Switcher

A free, 100% local Windows desktop switcher (Electron + React + TypeScript) designed for school events, auditoriums, and LED wall / TV operators. Switch seamlessly between **AVP videos**, **Microsoft PowerPoint presentations**, **Canva PDFs**, **Image Slideshows**, **Overlays**, and **Background Music** from a single Operator Control Desk without ever Alt-Tabbing away from Display 2.

## Features
- **Dual-Monitor Broadcast Workflow:** Preview (Green) + Program (Red) monitors on your laptop screen, one-click frameless fullscreen output on Display 2 (HDMI LED Wall / TV), single-screen safety guard, emergency `Esc` output close, and Windowed Test Mode (`Test Win`).
- **Dual-Mode PowerPoint Engine (Local Office COM):**
  - *Exported Slides Mode:* Silently renders crisp 1920×1080 PNG slides via local Microsoft PowerPoint with thumbnails, speaker notes, and last-slide memory.
  - *Live Animated Mode:* Runs PowerPoint in windowed capture mode behind StageDesk so click animations, Morph transitions, and embedded slide videos play seamlessly inside the switcher.
- **Overlays & Standby Engine (Layer C):**
  - Looping **Standby Motion Backdrop** (video or banner) with one-click `STANDBY` (`F11`) and auto-show when blank.
  - Persistent **School / Event Logo Bug** (transparent PNG corner watermark with corner, size, and opacity controls).
  - **Animated Lower-Third Title Cards** with saved speaker presets, accent themes, and Bar / Pill broadcast styles.
- **PDF & Image Slideshows:**
  - Native offline **PDF deck rendering** (`pdfjs-dist` with local PNG caching) for Canva exports.
  - **Still Graphics / Posters** and **Multi-Image Slideshow Decks** with slide reordering and `←`/`→` navigation.
- **Independent Audio / BGM Deck:**
  - Continuous background music & stingers (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.flac`) that keep playing across slide flips and transitions.
  - Smooth **Fade-In / Fade-Out**, loop vs. one-shot stinger mode, Mute-on-FTB, and **Broadcast Auto-Ducking** (automatically lowers BGM while a Program AVP plays, then swells back up).
- **Resolume-Style LED Pixel Mapping:** Full Display or Custom Pixel Region (`X`, `Y`, `Width`, `Height`) with `Fit`/`Fill`/`Stretch` scaling and a built-in LED alignment test grid.
- **Event Rundown & Show Files:** Drag-and-drop ordered cues, section headers, color-coded remaining-time countdown, FTB (`F12`), and `.stagedesk.json` show file save/load.

## Quick Start (Windows)
```bash
npm install
npm run build
npm run start
```
Or double-click `launch-stagedesk.bat`. See [USER_MANUAL.md](./USER_MANUAL.md) for the full operator guide.

## Building Shareable Windows Executables (No Node.js Needed for Recipients)
```bash
npm run dist:portable   # Builds release/StageDesk-Portable-1.0.0.exe (zero-install)
npm run dist:installer  # Builds release/StageDesk-Setup-1.0.0.exe (Windows Setup Wizard)
npm run dist:win        # Builds both
```
Upload either `.exe` from `release/` to **GitHub Releases**, **Google Drive**, or copy to a **USB flash drive** to share with other operators.
