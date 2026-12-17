# StageDesk — Simple Operator Manual

StageDesk replaces juggling vMix / Resolume and PowerPoint during school events.
Your **laptop screen** is the control desk, and your **external HDMI TV / LED wall** is the clean fullscreen output.

---

## 1. Before You Start (Connecting Your TV / LED Wall)

1. Plug your laptop into the school's **LED wall processor or TV** via HDMI.
2. Press **`Windows + P`** on your keyboard and choose **Extend** (NOT Duplicate!).
   - **Display 1 (Laptop):** StageDesk Control Desk (only you see this).
   - **Display 2 (TV / LED Wall):** Clean fullscreen Program Output (only the audience sees this).
3. Double-click **`launch-stagedesk.bat`** inside `c:\Projects\local-vmix` to open StageDesk.

> **Testing on your laptop alone (no TV plugged in yet)?**
> Click **`Test Win`** in the top-right bar! It opens a small movable preview window representing the LED wall so you can practice everything safely on one screen.
> *(If you accidentally click `GO LIVE` without a 2nd screen plugged in, StageDesk will now automatically open `Test Win` instead of covering your laptop screen. You can also press **`Esc`** on any Output window to close it immediately.)*

---

## 2. Understanding the Screen Layout

| Area | What It Does |
| --- | --- |
| **Top Bar** | Save/Open show files, pick Audio Output (headphone jack vs. HDMI), pick Display 2, open **LED Map**, toggle **Grid**, open **Test Win**, or click **GO LIVE**. |
| **PREVIEW (Left — Green)** | What you are preparing **next**. The audience CANNOT see this yet. For AVPs, you can click Play, scrub the timeline, or audition sound privately before going live (auto-pauses & mutes on CUT/FADE). |
| **Transition Strip (Center)** | **`CUT`** (instant switch), **`FADE`** (smooth dissolve), fade speed (`250m`–`1.5s`), and **`FTB`** (emergency Fade to Black). |
| **PROGRAM (Right — Red)** | What is **LIVE on the LED wall right now**, with Play/Pause, Restart, Timeline scrub, Remaining Countdown timer, and Master Volume. |
| **Event Rundown (Bottom-Left)** | Your ordered program list (e.g., `01. Prayer AVP` → `02. Opening Remarks PPT` → `03. Intermission AVP`). |
| **Deck Control (Bottom-Center)** | For **PPT:** visual slide grid, Next/Prev buttons, and Export vs. Live Animated Mode. For **AVP:** Loop, Scaling, Auto-Play, End Action, and Volume trim. |
| **Media Bin (Bottom-Right)** | All your imported `.mp4`/`.mov` AVPs and `.pptx`/`.ppt` files. |

---

## 3. Step-by-Step: Running a School Event

### Step 1: Import Your AVPs and PowerPoints
- Drag and drop your `.mp4` videos and `.pptx` presentations into the **Media Bin** (bottom-right), OR click **`Import`**.
- **For PowerPoint files:** StageDesk automatically uses your installed Microsoft PowerPoint in the background to render crisp 1080p slides (takes a few seconds the first time, instant after that).
- **For Video files:** StageDesk checks if the codec is supported. Standard **MP4 (H.264 / AAC)** works best with smooth RTX GPU playback.

### Step 2: Build Your Event Rundown (Program Order)
- In the **Media Bin**, click the **`+`** button next to each file to add it to the **Event Rundown** (bottom-left).
- Click **`Section`** to add dividers like `PART I — OPENING` or `PART II — AWARDING`.
- Drag and drop cues in the Rundown to reorder them anytime. Double-click a cue's title to rename it.
- Click **`Save`** in the top bar to save your whole event as a `.stagedesk.json` file (you can prepare the night before and click **`Open`** before the event!).

### Step 3: Send Output to the LED Wall / TV
1. In the top bar display dropdown, make sure **Display 2 (External HDMI / LED Wall)** is selected.
2. *(Optional for LED wall processors like NovaStar / Colorlight)* Click **`LED Map`** to pick **Fit / Fill / Stretch**, or switch to **Custom Pixel Region** to enter exact `X`, `Y`, `Width`, `Height` pixels. Click **`Grid`** to show the alignment test pattern on the LED wall, then click **`Grid`** again to hide it.
3. Click **`GO LIVE`**. The LED wall is now cleanly locked on black standby — no taskbar, no mouse cursor, no desktop peek!

### Step 4: Switch Seamlessly Between AVP and PPT!
1. Click your first cue in the **Event Rundown** → it loads into **PREVIEW (Green)**.
2. Press **`Space`** (or click **`FADE`**) to smoothly fade it onto the LED wall (**PROGRAM — Red**).
   - If it's an **AVP**, it starts playing automatically! Watch the **countdown timer** on the Program monitor (turns yellow at 15s left, red at 5s left).
   - Because **Auto-Cue Next** is on, the **next cue** in your Rundown is already waiting in Preview!
3. When it's time for the **PowerPoint**, just press **`Space`** (`FADE`) or **`Enter`** (`CUT`) — zero Alt-Tabbing!
4. While the PPT is live on Program:
   - Press **`→`** / **`←`** (or click **NEXT / PREV**, or click any slide thumbnail in the center **Deck Control** panel) to flip slides live.
   - Want a 4:3 PPT to fill or stretch cleanly on your 16:9 LED wall? Click **`Auto | Fit | Fill | Stretch`** right in the **Deck Control** toolbar — it updates **live immediately** for just that presentation without affecting your other cues!
   - If you switch away from a PPT to play an AVP and switch back to the PPT later, **StageDesk remembers the exact slide you left off on!**

---

## 4. Pro Features (Overlays Studio, Event Timer, Browser/Chrome & BGM)

### A. Custom Image Overlays, Event Timer, Standby & Lower-Thirds (`OVERLAYS` Tab)
Click the **`OVERLAYS`** tab in the bottom-center panel — organized into 4 sub-tabs:
1. **Images (Multiple Free-Positioned Overlays):** Click **`+ Add Image Overlay`** to add QR codes, sponsor banners, or transparent PNG event frames. **Drag images directly on the 16:9 stage preview** to position them, adjust Width %, Opacity, or click **`Center`** / **`Full Frame`**, and toggle multiple overlays **`ON AIR`** simultaneously!
2. **Timer (Event Countdown Overlay):** Choose quick presets (`1m`–`15m`) or set custom `Min : Sec`, type a custom label (e.g., *PROGRAM STARTS IN*, *SPEAKER TIMER*, *QUIZ BEE*), switch between **`Compact Corner Pill`** and **`Big Center Stage`**, adjust position & scale, nudge live with **`-30s` / `+1m`**, and toggle **`TIMER ON AIR`** (also accessible anytime via the quick **`TMR`** pill in the center strip).
3. **Standby & Logo:** Pick a looping `.mp4` motion background or banner (`F11` / **`STANDBY`**) and a persistent transparent PNG corner Logo Bug.
4. **Lower-3rds:** Save speaker name presets and animate them cleanly over live AVPs or PPTs.

### B. Live Google Chrome & Built-in Web URL Display
- **Capture Real Google Chrome (`+ Chrome` in Media Bin):** Click **`+ Chrome`** to pick any open Google Chrome (or Edge / Zoom / Canva) window. Keeps all your Google logins, interactive clicks, and scrolling! Leave **"Auto-crop top 11%"** checked (or tweak Top/Bottom/Left/Right % live in Deck Control) to hide Chrome's tabs and address bar cleanly on the LED wall. *(Keep Chrome un-minimized behind StageDesk.)*
- **Built-in Web URL (`+ Web URL` in Media Bin):** Paste any URL (Wheel of Names, Canva publish link, Slido/Mentimeter, scoreboard) directly as a cue with Back/Forward/Reload/Zoom controls — or click **`Interactive Capture`** inside Deck Control to pop out a clean interactive browser window whose every click mirrors live to Display 2!

### C. Canva PDFs, Posters & Multi-Image Slideshows
- **Canva PDF Exports (`.pdf`):** Drag and drop any `.pdf` into the **Media Bin** — StageDesk renders every page offline at Full HD and caches them locally so flipping pages (`←`/`→`) is instant, just like PowerPoint!
- **Single Posters / Certificates:** Drop any `.png`/`.jpg`/`.webp` into the Media Bin to cue it as a crisp full-screen still graphic.
- **Multi-Image Slideshow Deck:** Click **`+ Deck`** in the Media Bin header, select multiple photos/certificates, and StageDesk bundles them into a reorderable slideshow deck with thumbnail navigation.

### D. Background Music & Stingers (`BGM` Tab)
Click the **`BGM`** tab in the bottom-center panel (or simply drag `.mp3`/`.wav`/`.m4a` files anywhere onto the Media Bin — they auto-route to BGM!):
- **Continuous Playback:** BGM plays independently in the Program Output window, so music keeps playing smoothly while you flip PPT slides, PDFs, images, or Standby!
- **Smooth Fade In / Fade Out:** Use **`Fade In`** and **`Fade Out`** for smooth broadcast transitions instead of abrupt cuts.
- **Loop vs. One-Shot Stingers:** Keep Loop **ON** for intermission background music, or click the loop icon **OFF** for one-shot tracks like *Lupang Hinirang* or awarding fanfares.
- **Auto-Duck on AVP:** When checked, BGM automatically lowers smoothly (e.g., down to 20%) whenever a Program AVP video starts playing, and swells cleanly back up when you switch back to a PPT or Standby!

---

## 5. Using Animated PowerPoints (Click Animations & Embedded Videos)

By default, PPTs run in **Exported Slides** mode (fastest, ultra-smooth fades, zero glitches — great for 90% of decks).

If a speaker brings a PPT with **click animations, Morph transitions, or embedded videos inside slides**:
1. Select that PPT in **Deck Control** (bottom-center).
2. Click **`Live Animated`** (amber button) → StageDesk launches PowerPoint behind the scenes in windowed mode and captures its live output.
3. Fade/Cut that PPT to **PROGRAM** just like any other source.
4. Press **`→`** (or **`NEXT STEP`**) to trigger each animation click and slide transition!
5. Click **`Stop Live`** when done with that deck.

---

## 6. Quick Keyboard Shortcuts Cheat Sheet

| Key | Action |
| --- | --- |
| **`Space`** or **`F2`** | **FADE** Preview → Program |
| **`Enter`** or **`F1`** | **CUT** Preview → Program |
| **`→`** or **`PageDown`** | Next PPT / PDF / Slideshow slide (or next animation step in Live Mode) |
| **`←`** or **`PageUp`** | Previous PPT / PDF / Slideshow slide |
| **`P`** | Play / Pause active Program AVP |
| **`F11`** | Toggle **STANDBY** motion backdrop |
| **`F12`** | Toggle **FTB (Fade to Black)** emergency blackout |
| **`Esc`** *(on Output window)* | Close Output window safely |

---

## 7. Quick Troubleshooting

- **Audio coming from laptop speakers instead of the school mixer / TV?**
  Use the **Audio Output** dropdown in the top bar to switch between your headphone/aux jack and HDMI audio.
- **Need to black out the LED wall immediately during an error?**
  Press **`F12`** (`FTB`). Audio and video both fade cleanly to black. Press **`F12`** again (or `FADE`/`CUT` a new cue) to come back.
- **Speaker edited their PPT 5 minutes before going on stage?**
  Save their updated `.pptx` file, select it in StageDesk, and click the small **↻ Re-export** icon in Deck Control.
