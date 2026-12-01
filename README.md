# StageDesk — Local Unified AVP & PowerPoint LED Wall Switcher

A free, 100% local Windows desktop switcher (Electron + React + TypeScript) designed for school events, auditoriums, and LED wall / TV operators. Switch seamlessly between **AVP videos** and **Microsoft PowerPoint presentations** from a single Operator Control Desk without ever Alt-Tabbing away from Display 2.

## Key Features
- **Dual-Monitor Broadcast Workflow:** Preview (Green) + Program (Red) monitors on your laptop screen, with one-click frameless fullscreen output on Display 2 (HDMI LED Wall / TV) + Windowed Test Mode for single-screen prep.
- **Dual-Mode PowerPoint Engine (Local Office COM):**
  - *Exported Slides Mode (Default):* Silently renders crisp 1920×1080 slide PNGs via local Microsoft PowerPoint with thumbnails, speaker notes, and last-slide memory.
  - *Live Animated Mode:* Runs PowerPoint in windowed capture mode behind StageDesk so click animations, Morph transitions, and embedded slide videos play seamlessly inside the switcher.
- **Resolume-Style LED Pixel Mapping:** Full Display or Custom Pixel Region (`X`, `Y`, `Width`, `Height`) with `Fit`/`Fill`/`Stretch` scaling and a built-in LED alignment test grid.
- **Event Rundown & Media Bin:** Drag-and-drop ordered program cues, section headers, per-cue loop/end actions, color-coded remaining-time countdown, FTB (Fade to Black), and `.stagedesk.json` show file save/load.

## Quick Start (Windows)
```bash
npm install
npm run build
npm run start
```
Or simply double-click `launch-stagedesk.bat`. See [USER_MANUAL.md](./USER_MANUAL.md) for the full operator guide.
