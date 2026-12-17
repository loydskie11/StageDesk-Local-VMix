import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Image as ImageIcon,
  Layers,
  Maximize2,
  MessageSquareText,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';
import { buildMediaUrl, formatTimecode } from '../../shared/mapping';
import { computeTimerRemainingSec } from '../../output/OverlayLayer';
import type { LogoPosition, LowerThirdAccent, LowerThirdStyle, ScaleMode, TimerStyle } from '../../shared/types';

interface OverlaysPanelProps {
  onPickStandby: () => void;
  onPickLogo: () => void;
  onPickCustomImageOverlay: () => void;
  onSyncOutput: () => void;
}

type OverlaySubTab = 'images' | 'timer' | 'standby-logo' | 'lower-third';

const ACCENTS: Array<{ id: LowerThirdAccent; swatch: string; label: string }> = [
  { id: 'emerald', swatch: 'bg-emerald-400', label: 'Emerald' },
  { id: 'amber', swatch: 'bg-amber-400', label: 'Gold' },
  { id: 'sky', swatch: 'bg-sky-400', label: 'Sky' },
  { id: 'red', swatch: 'bg-red-500', label: 'Crimson' },
  { id: 'violet', swatch: 'bg-violet-400', label: 'Violet' },
];

const TIMER_PRESETS_SEC = [
  { label: '1m', sec: 60 },
  { label: '3m', sec: 180 },
  { label: '5m', sec: 300 },
  { label: '10m', sec: 600 },
  { label: '15m', sec: 900 },
];

export const OverlaysPanel: React.FC<OverlaysPanelProps> = ({
  onPickStandby,
  onPickLogo,
  onPickCustomImageOverlay,
  onSyncOutput,
}) => {
  const overlays = useSwitcherStore((s) => s.overlays);
  const setStandbyConfig = useSwitcherStore((s) => s.setStandbyConfig);
  const toggleStandby = useSwitcherStore((s) => s.toggleStandby);
  const setLogoOverlay = useSwitcherStore((s) => s.setLogoOverlay);
  const toggleLogoOverlay = useSwitcherStore((s) => s.toggleLogoOverlay);
  const addLowerThirdPreset = useSwitcherStore((s) => s.addLowerThirdPreset);
  const removeLowerThirdPreset = useSwitcherStore((s) => s.removeLowerThirdPreset);
  const showLowerThirdPreset = useSwitcherStore((s) => s.showLowerThirdPreset);
  const hideLowerThird = useSwitcherStore((s) => s.hideLowerThird);

  // Phase 3: Custom Image Overlays
  const updateImageOverlay = useSwitcherStore((s) => s.updateImageOverlay);
  const toggleImageOverlay = useSwitcherStore((s) => s.toggleImageOverlay);
  const removeImageOverlay = useSwitcherStore((s) => s.removeImageOverlay);
  const reorderImageOverlay = useSwitcherStore((s) => s.reorderImageOverlay);

  // Phase 3: Event Timer
  const setTimerConfig = useSwitcherStore((s) => s.setTimerConfig);
  const toggleTimerVisible = useSwitcherStore((s) => s.toggleTimerVisible);
  const startTimer = useSwitcherStore((s) => s.startTimer);
  const pauseTimer = useSwitcherStore((s) => s.pauseTimer);
  const resetTimer = useSwitcherStore((s) => s.resetTimer);
  const nudgeTimer = useSwitcherStore((s) => s.nudgeTimer);

  const [subTab, setSubTab] = useState<OverlaySubTab>('images');
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  // Lower-third form state
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newAccent, setNewAccent] = useState<LowerThirdAccent>('emerald');
  const [newStyle, setNewStyle] = useState<LowerThirdStyle>('bar');

  // Timer live readout & custom MM:SS inputs
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [customMin, setCustomMin] = useState(5);
  const [customSec, setCustomSec] = useState(0);

  useEffect(() => {
    if (!overlays.timer.running) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 150);
    return () => window.clearInterval(id);
  }, [overlays.timer.running, overlays.timer.targetEndTimeMs]);

  // Auto-select latest custom image overlay when list changes
  useEffect(() => {
    if (overlays.images.length === 0) {
      setSelectedImageId(null);
    } else if (!overlays.images.some((i) => i.id === selectedImageId)) {
      setSelectedImageId(overlays.images[overlays.images.length - 1].id);
    }
  }, [overlays.images, selectedImageId]);

  const selectedImage = overlays.images.find((i) => i.id === selectedImageId) ?? overlays.images[0] ?? null;
  const activeImagesCount = overlays.images.filter((i) => i.enabled).length;
  const timerRemaining = computeTimerRemainingSec(overlays.timer, nowMs);

  // Pointer drag positioning on the 16:9 stage preview canvas
  const updateDragPosition = (clientX: number, clientY: number, imgId: string) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    let x = ((clientX - rect.left) / rect.width) * 100;
    let y = ((clientY - rect.top) / rect.height) * 100;
    // Gentle center snap at 50% ± 2%
    if (Math.abs(x - 50) <= 2) x = 50;
    if (Math.abs(y - 50) <= 2) y = 50;
    updateImageOverlay(imgId, {
      xPercent: Math.max(0, Math.min(100, Math.round(x))),
      yPercent: Math.max(0, Math.min(100, Math.round(y))),
    });
    onSyncOutput();
  };

  const handleAddPreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addLowerThirdPreset({
      title: newTitle.trim(),
      subtitle: newSubtitle.trim(),
      accent: newAccent,
      style: newStyle,
    });
    setNewTitle('');
    setNewSubtitle('');
    onSyncOutput();
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Sub-tab Strip */}
      <div className="grid grid-cols-4 gap-1 border-b border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-[11px]">
        <button
          onClick={() => setSubTab('images')}
          className={`flex items-center justify-center gap-1.5 rounded py-1 font-semibold transition ${
            subTab === 'images' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span>Images</span>
          {activeImagesCount > 0 && (
            <span className="rounded-full bg-emerald-400 px-1.5 text-[9px] font-black text-zinc-950">
              {activeImagesCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setSubTab('timer')}
          className={`flex items-center justify-center gap-1.5 rounded py-1 font-semibold transition ${
            subTab === 'timer' ? 'bg-cyan-600 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Timer</span>
          {overlays.timer.enabled && <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse" />}
        </button>

        <button
          onClick={() => setSubTab('standby-logo')}
          className={`flex items-center justify-center gap-1.5 rounded py-1 font-semibold transition ${
            subTab === 'standby-logo'
              ? 'bg-sky-600 text-white'
              : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
          }`}
        >
          <Tv className="h-3.5 w-3.5" />
          <span>Standby &amp; Logo</span>
          {(overlays.standby.enabled || overlays.logo.enabled) && (
            <span className="h-2 w-2 rounded-full bg-sky-300 animate-pulse" />
          )}
        </button>

        <button
          onClick={() => setSubTab('lower-third')}
          className={`flex items-center justify-center gap-1.5 rounded py-1 font-semibold transition ${
            subTab === 'lower-third'
              ? 'bg-amber-600 text-white'
              : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
          }`}
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          <span>Lower-3rds</span>
          {overlays.lowerThird.enabled && <span className="h-2 w-2 rounded-full bg-amber-300 animate-pulse" />}
        </button>
      </div>

      {/* SUB-TAB 1: MULTIPLE CUSTOM IMAGE OVERLAYS (WITH VISUAL 16:9 DRAG CANVAS) */}
      {subTab === 'images' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-zinc-100">Custom Image Overlays (Free Position &amp; Size)</div>
              <div className="text-[10px] text-zinc-500">
                Add QR codes, sponsor banners, or full-screen frames — drag directly on the 16:9 stage below.
              </div>
            </div>
            <button
              onClick={onPickCustomImageOverlay}
              className="flex items-center gap-1 rounded bg-violet-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-violet-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Image Overlay</span>
            </button>
          </div>

          {overlays.images.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 bg-zinc-950/60 py-10 text-center text-zinc-500">
              <ImageIcon className="h-8 w-8 opacity-35 mb-2" />
              <p className="text-xs font-medium text-zinc-300">No Custom Image Overlays yet</p>
              <p className="mt-1 max-w-sm text-[11px]">
                Click <strong>Add Image Overlay</strong> to place transparent PNG frames, QR codes, event badges, or
                pop-up graphics anywhere on your LED wall.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-3">
              {/* Interactive 16:9 Stage Canvas */}
              <div className="space-y-2">
                <div
                  ref={canvasRef}
                  onPointerMove={(e) => {
                    if (draggingId) updateDragPosition(e.clientX, e.clientY, draggingId);
                  }}
                  onPointerUp={() => setDraggingId(null)}
                  onPointerLeave={() => setDraggingId(null)}
                  className="relative aspect-video w-full overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 select-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                    backgroundSize: '10% 10%',
                  }}
                >
                  {/* Center crosshairs */}
                  <div className="pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-violet-400/25" />
                  <div className="pointer-events-none absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-violet-400/25" />

                  {overlays.images.map((img) => {
                    const isSelected = selectedImage?.id === img.id;
                    return (
                      <div
                        key={img.id}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setSelectedImageId(img.id);
                          setDraggingId(img.id);
                          updateDragPosition(e.clientX, e.clientY, img.id);
                        }}
                        className={`absolute cursor-move transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-violet-400 shadow-lg'
                            : 'hover:ring-1 hover:ring-zinc-400/70'
                        }`}
                        style={{
                          left: `${img.xPercent}%`,
                          top: `${img.yPercent}%`,
                          width: `${img.widthPercent}%`,
                          transform: 'translate(-50%, -50%)',
                          opacity: img.enabled ? img.opacity : Math.min(0.45, img.opacity),
                        }}
                        title="Drag to position on LED wall"
                      >
                        <img
                          src={buildMediaUrl(img.filePath)}
                          alt={img.name}
                          draggable={false}
                          className="block h-auto w-full object-contain"
                        />
                        {isSelected && (
                          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-violet-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                            {img.xPercent}%, {img.yPercent}% • W:{img.widthPercent}%
                          </span>
                        )}
                      </div>
                    );
                  })}

                  <div className="pointer-events-none absolute bottom-1.5 right-2 flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-zinc-400">
                    <Move className="h-2.5 w-2.5" />
                    <span>Drag image to move</span>
                  </div>
                </div>

                {/* Selected Image Precision Controls */}
                {selectedImage && (
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="truncate text-[11px] font-bold text-violet-200">
                        Adjusting: {selectedImage.name}
                      </span>
                      <div className="flex flex-wrap gap-1 text-[10px]">
                        <button
                          onClick={() => {
                            updateImageOverlay(selectedImage.id, { xPercent: 50, yPercent: 50 });
                            onSyncOutput();
                          }}
                          className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-zinc-200 hover:bg-zinc-700"
                        >
                          Center
                        </button>
                        <button
                          onClick={() => {
                            updateImageOverlay(selectedImage.id, { xPercent: 50, yPercent: 50, widthPercent: 100 });
                            onSyncOutput();
                          }}
                          className="flex items-center gap-0.5 rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-zinc-200 hover:bg-zinc-700"
                          title="Stretch to 100% width centered (great for decorative PNG event frames)"
                        >
                          <Maximize2 className="h-2.5 w-2.5" />
                          <span>Full Frame</span>
                        </button>
                        {(
                          [
                            { label: 'TL', x: 16, y: 18 },
                            { label: 'TR', x: 84, y: 18 },
                            { label: 'BL', x: 16, y: 82 },
                            { label: 'BR', x: 84, y: 82 },
                          ] as const
                        ).map((pt) => (
                          <button
                            key={pt.label}
                            onClick={() => {
                              updateImageOverlay(selectedImage.id, { xPercent: pt.x, yPercent: pt.y });
                              onSyncOutput();
                            }}
                            className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-zinc-400 hover:text-white"
                          >
                            {pt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px]">
                      <label className="block">
                        <div className="flex justify-between text-zinc-400">
                          <span>Width Size</span>
                          <span className="font-mono text-zinc-200">{selectedImage.widthPercent}%</span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          step={1}
                          value={selectedImage.widthPercent}
                          onChange={(e) => {
                            updateImageOverlay(selectedImage.id, { widthPercent: Number(e.target.value) });
                            onSyncOutput();
                          }}
                          className="w-full accent-violet-500"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between text-zinc-400">
                          <span>Opacity</span>
                          <span className="font-mono text-zinc-200">{Math.round(selectedImage.opacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={selectedImage.opacity}
                          onChange={(e) => {
                            updateImageOverlay(selectedImage.id, { opacity: Number(e.target.value) });
                            onSyncOutput();
                          }}
                          className="w-full accent-violet-500"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between text-zinc-400">
                          <span>Horizontal (X)</span>
                          <span className="font-mono text-zinc-200">{selectedImage.xPercent}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={selectedImage.xPercent}
                          onChange={(e) => {
                            updateImageOverlay(selectedImage.id, { xPercent: Number(e.target.value) });
                            onSyncOutput();
                          }}
                          className="w-full accent-violet-500"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between text-zinc-400">
                          <span>Vertical (Y)</span>
                          <span className="font-mono text-zinc-200">{selectedImage.yPercent}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={selectedImage.yPercent}
                          onChange={(e) => {
                            updateImageOverlay(selectedImage.id, { yPercent: Number(e.target.value) });
                            onSyncOutput();
                          }}
                          className="w-full accent-violet-500"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Layer Stack List */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                  Image Overlay Layers ({overlays.images.length})
                </div>
                {overlays.images.map((img, idx) => {
                  const isSelected = selectedImage?.id === img.id;
                  return (
                    <div
                      key={img.id}
                      onClick={() => setSelectedImageId(img.id)}
                      className={`flex items-center gap-2 rounded-md border p-2 transition cursor-pointer ${
                        isSelected
                          ? 'border-violet-500 bg-violet-950/30'
                          : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
                      }`}
                    >
                      <img
                        src={buildMediaUrl(img.filePath)}
                        alt={img.name}
                        className="h-9 w-12 shrink-0 rounded border border-zinc-800 bg-black object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-zinc-100">{img.name}</div>
                        <div className="font-mono text-[10px] text-zinc-500">
                          W:{img.widthPercent}% • ({img.xPercent}%, {img.yPercent}%)
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            toggleImageOverlay(img.id);
                            onSyncOutput();
                          }}
                          className={`rounded px-2 py-1 text-[10px] font-bold transition ${
                            img.enabled
                              ? 'bg-emerald-500 text-zinc-950'
                              : 'bg-zinc-800 text-zinc-300 hover:bg-emerald-600 hover:text-white'
                          }`}
                        >
                          {img.enabled ? 'ON AIR' : 'SHOW'}
                        </button>
                        {idx > 0 && (
                          <button
                            onClick={() => {
                              reorderImageOverlay(idx, idx - 1);
                              onSyncOutput();
                            }}
                            className="rounded p-1 text-zinc-500 hover:text-white"
                            title="Send Back"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        )}
                        {idx < overlays.images.length - 1 && (
                          <button
                            onClick={() => {
                              reorderImageOverlay(idx, idx + 1);
                              onSyncOutput();
                            }}
                            className="rounded p-1 text-zinc-500 hover:text-white"
                            title="Bring Forward"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            removeImageOverlay(img.id);
                            onSyncOutput();
                          }}
                          className="rounded p-1 text-zinc-500 hover:text-red-400"
                          title="Delete Overlay"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: EVENT COUNTDOWN TIMER OVERLAY */}
      {subTab === 'timer' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Live Digital Readout & Transport */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3">
            <div>
              <div className="text-[10px] font-bold tracking-widest text-cyan-400 uppercase">
                {overlays.timer.label || 'EVENT COUNTDOWN'}
              </div>
              <div
                className={`font-mono text-4xl font-black tracking-wider tabular-nums ${
                  timerRemaining <= overlays.timer.criticalSec
                    ? 'text-red-400'
                    : timerRemaining <= overlays.timer.warningSec
                      ? 'text-amber-300'
                      : 'text-white'
                }`}
              >
                {timerRemaining <= 0 && overlays.timer.durationSec > 0
                  ? overlays.timer.timeUpText || "TIME'S UP!"
                  : formatTimecode(timerRemaining)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => {
                  if (overlays.timer.running) pauseTimer();
                  else startTimer();
                  onSyncOutput();
                }}
                className={`flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-extrabold transition ${
                  overlays.timer.running
                    ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                    : 'bg-emerald-600 text-white hover:bg-emerald-500'
                }`}
              >
                {overlays.timer.running ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" />
                    <span>PAUSE</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>START</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  resetTimer();
                  onSyncOutput();
                }}
                className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
                title="Reset to full duration"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>

              <button
                onClick={() => {
                  nudgeTimer(-30);
                  onSyncOutput();
                }}
                className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-2 font-mono text-xs font-bold text-zinc-300 hover:bg-zinc-800"
                title="Subtract 30 seconds live"
              >
                -30s
              </button>
              <button
                onClick={() => {
                  nudgeTimer(60);
                  onSyncOutput();
                }}
                className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-2 font-mono text-xs font-bold text-zinc-300 hover:bg-zinc-800"
                title="Add 1 minute live"
              >
                +1m
              </button>

              <button
                onClick={() => {
                  toggleTimerVisible();
                  onSyncOutput();
                }}
                className={`rounded-md px-3.5 py-2 text-xs font-extrabold tracking-wide transition ${
                  overlays.timer.enabled
                    ? 'bg-cyan-500 text-zinc-950 ring-2 ring-cyan-400/50'
                    : 'border border-cyan-500/40 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-600 hover:text-white'
                }`}
              >
                {overlays.timer.enabled ? 'TIMER ON AIR' : 'SHOW TIMER'}
              </button>
            </div>
          </div>

          {/* Duration Presets & Custom MM:SS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/75 p-3 space-y-2.5">
              <div className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase">Duration &amp; Presets</div>
              <div className="grid grid-cols-5 gap-1">
                {TIMER_PRESETS_SEC.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => {
                      resetTimer(p.sec);
                      setCustomMin(Math.floor(p.sec / 60));
                      setCustomSec(p.sec % 60);
                      onSyncOutput();
                    }}
                    className={`rounded border py-1 font-mono text-xs font-bold transition ${
                      overlays.timer.durationSec === p.sec
                        ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={customMin}
                  onChange={(e) => setCustomMin(Math.max(0, Number(e.target.value)))}
                  className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs text-white"
                />
                <span className="text-zinc-500">min</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={customSec}
                  onChange={(e) => setCustomSec(Math.max(0, Math.min(59, Number(e.target.value))))}
                  className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs text-white"
                />
                <span className="text-zinc-500">sec</span>
                <button
                  onClick={() => {
                    const total = Math.max(5, customMin * 60 + customSec);
                    resetTimer(total);
                    onSyncOutput();
                  }}
                  className="ml-auto rounded bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-cyan-600"
                >
                  Set
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-zinc-400">Label Text</span>
                  <input
                    type="text"
                    value={overlays.timer.label}
                    onChange={(e) => {
                      setTimerConfig({ label: e.target.value });
                      onSyncOutput();
                    }}
                    placeholder="PROGRAM STARTS IN"
                    className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-zinc-400">Text at 00:00</span>
                  <input
                    type="text"
                    value={overlays.timer.timeUpText}
                    onChange={(e) => {
                      setTimerConfig({ timeUpText: e.target.value });
                      onSyncOutput();
                    }}
                    placeholder="TIME'S UP!"
                    className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {/* Style, Position, Scale & Color Alerts */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/75 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase">Style &amp; Placement</span>
                <div className="flex items-center gap-1">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => {
                        setTimerConfig({ accent: a.id });
                        onSyncOutput();
                      }}
                      title={a.label}
                      className={`h-3.5 w-3.5 rounded-full ${a.swatch} ${
                        overlays.timer.accent === a.id
                          ? 'ring-2 ring-white ring-offset-1 ring-offset-zinc-950'
                          : 'opacity-55 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {(
                  [
                    { id: 'pill', label: 'Compact Corner Pill', x: 84, y: 12 },
                    { id: 'stage', label: 'Big Center Stage', x: 50, y: 50 },
                  ] as Array<{ id: TimerStyle; label: string; x: number; y: number }>
                ).map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      setTimerConfig({ style: st.id, xPercent: st.x, yPercent: st.y });
                      onSyncOutput();
                    }}
                    className={`rounded border py-1.5 text-[11px] font-semibold transition ${
                      overlays.timer.style === st.id
                        ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Quick Position Presets */}
              <div className="grid grid-cols-5 gap-1 text-[10px]">
                {[
                  { label: 'Top L', x: 16, y: 12 },
                  { label: 'Top R', x: 84, y: 12 },
                  { label: 'Center', x: 50, y: 50 },
                  { label: 'Bot L', x: 16, y: 86 },
                  { label: 'Bot R', x: 84, y: 86 },
                ].map((pos) => (
                  <button
                    key={pos.label}
                    onClick={() => {
                      setTimerConfig({ xPercent: pos.x, yPercent: pos.y });
                      onSyncOutput();
                    }}
                    className="rounded border border-zinc-800 bg-zinc-900 py-1 text-zinc-300 hover:border-cyan-500/60 hover:text-white"
                  >
                    {pos.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <label className="block">
                  <div className="flex justify-between text-zinc-400">
                    <span>Scale</span>
                    <span className="font-mono text-zinc-200">{Math.round(overlays.timer.scale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={2}
                    step={0.05}
                    value={overlays.timer.scale}
                    onChange={(e) => {
                      setTimerConfig({ scale: Number(e.target.value) });
                      onSyncOutput();
                    }}
                    className="w-full accent-cyan-500"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-400">
                    <span>X Pos</span>
                    <span className="font-mono text-zinc-200">{overlays.timer.xPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    step={1}
                    value={overlays.timer.xPercent}
                    onChange={(e) => {
                      setTimerConfig({ xPercent: Number(e.target.value) });
                      onSyncOutput();
                    }}
                    className="w-full accent-cyan-500"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-400">
                    <span>Y Pos</span>
                    <span className="font-mono text-zinc-200">{overlays.timer.yPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    step={1}
                    value={overlays.timer.yPercent}
                    onChange={(e) => {
                      setTimerConfig({ yPercent: Number(e.target.value) });
                      onSyncOutput();
                    }}
                    className="w-full accent-cyan-500"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: STANDBY MOTION BACKDROP & SCHOOL LOGO BUG */}
      {subTab === 'standby-logo' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* STANDBY MOTION BACKGROUND */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/75 p-3">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Tv className="h-4 w-4 text-sky-400" />
                <div>
                  <div className="text-xs font-bold text-zinc-100">Standby Motion Backdrop</div>
                  <div className="text-[10px] text-zinc-500">Looping video or banner between segments (F11)</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={onPickStandby}
                  className="rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
                >
                  {overlays.standby.filePath ? 'Change' : 'Select File'}
                </button>
                <button
                  onClick={() => {
                    toggleStandby();
                    onSyncOutput();
                  }}
                  disabled={!overlays.standby.filePath}
                  className={`rounded px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-35 ${
                    overlays.standby.enabled
                      ? 'bg-sky-500 text-zinc-950 ring-2 ring-sky-400/50'
                      : 'bg-zinc-800 text-zinc-200 hover:bg-sky-600 hover:text-white'
                  }`}
                >
                  {overlays.standby.enabled ? 'STANDBY ON' : 'SHOW STANDBY'}
                </button>
              </div>
            </div>

            {overlays.standby.filePath ? (
              <div className="flex items-center gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-2">
                <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded border border-zinc-700 bg-black">
                  {overlays.standby.mediaKind === 'video' ? (
                    <video
                      src={buildMediaUrl(overlays.standby.filePath)}
                      muted
                      loop
                      autoPlay
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src={buildMediaUrl(overlays.standby.filePath)}
                      alt="Standby"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-zinc-200">{overlays.standby.label}</span>
                    <button
                      onClick={() => {
                        setStandbyConfig({ enabled: false, filePath: null, mediaKind: null, label: '' });
                        onSyncOutput();
                      }}
                      className="text-zinc-500 hover:text-red-400"
                      title="Clear Standby Backdrop"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overlays.standby.showWhenBlank}
                        onChange={(e) => {
                          setStandbyConfig({ showWhenBlank: e.target.checked });
                          onSyncOutput();
                        }}
                        className="accent-sky-500"
                      />
                      <span>Auto-show when Program is blank</span>
                    </label>
                    <div className="flex items-center gap-1">
                      {(['cover', 'contain', 'stretch'] as ScaleMode[]).map((sm) => (
                        <button
                          key={sm}
                          onClick={() => {
                            setStandbyConfig({ scaleMode: sm });
                            onSyncOutput();
                          }}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            overlays.standby.scaleMode === sm
                              ? 'bg-sky-500/25 text-sky-200 border border-sky-500/50'
                              : 'bg-zinc-950 text-zinc-500 border border-zinc-800'
                          }`}
                        >
                          {sm === 'contain' ? 'Fit' : sm === 'cover' ? 'Fill' : 'Stretch'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded border border-dashed border-zinc-800 py-2.5 text-center text-[11px] text-zinc-500">
                Pick a looping `.mp4` motion background or `.png/.jpg` school banner to show between segments.
              </div>
            )}
          </div>

          {/* SCHOOL / EVENT LOGO BUG OVERLAY */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/75 p-3">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-zinc-100">School / Event Logo Bug</div>
                  <div className="text-[10px] text-zinc-500">Persistent transparent PNG corner watermark</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onPickLogo}
                  className="rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
                >
                  {overlays.logo.filePath ? 'Change Logo' : 'Select PNG'}
                </button>
                <button
                  onClick={() => {
                    toggleLogoOverlay();
                    onSyncOutput();
                  }}
                  disabled={!overlays.logo.filePath}
                  className={`rounded px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-35 ${
                    overlays.logo.enabled
                      ? 'bg-emerald-500 text-zinc-950 ring-2 ring-emerald-400/50'
                      : 'bg-zinc-800 text-zinc-200 hover:bg-emerald-600 hover:text-white'
                  }`}
                >
                  {overlays.logo.enabled ? 'LOGO ON AIR' : 'SHOW LOGO'}
                </button>
              </div>
            </div>

            {overlays.logo.filePath && (
              <div className="grid grid-cols-[72px_1fr] gap-3 items-center rounded-md border border-zinc-800 bg-zinc-900/70 p-2.5">
                <div className="relative flex h-16 w-16 items-center justify-center rounded border border-zinc-700 bg-zinc-950 p-1.5">
                  <img
                    src={buildMediaUrl(overlays.logo.filePath)}
                    alt="Logo"
                    className="max-h-full max-w-full object-contain"
                  />
                  <button
                    onClick={() => {
                      setLogoOverlay({ enabled: false, filePath: null });
                      onSyncOutput();
                    }}
                    className="absolute -right-1.5 -top-1.5 rounded-full bg-zinc-800 p-0.5 text-zinc-400 hover:text-red-400"
                    title="Remove Logo"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400">Corner:</span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'top-left', label: 'Top L' },
                          { id: 'top-right', label: 'Top R' },
                          { id: 'bottom-left', label: 'Bot L' },
                          { id: 'bottom-right', label: 'Bot R' },
                        ] as Array<{ id: LogoPosition; label: string }>
                      ).map((pos) => (
                        <button
                          key={pos.id}
                          onClick={() => {
                            setLogoOverlay({ position: pos.id });
                            onSyncOutput();
                          }}
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                            overlays.logo.position === pos.id
                              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>Size</span>
                        <span className="font-mono text-zinc-200">{overlays.logo.sizePercent}%</span>
                      </div>
                      <input
                        type="range"
                        min={4}
                        max={25}
                        step={1}
                        value={overlays.logo.sizePercent}
                        onChange={(e) => {
                          setLogoOverlay({ sizePercent: Number(e.target.value) });
                          onSyncOutput();
                        }}
                        className="w-full accent-emerald-500"
                      />
                    </label>

                    <label className="block">
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>Opacity</span>
                        <span className="font-mono text-zinc-200">{Math.round(overlays.logo.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={overlays.logo.opacity}
                        onChange={(e) => {
                          setLogoOverlay({ opacity: Number(e.target.value) });
                          onSyncOutput();
                        }}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: ANIMATED LOWER-THIRD TITLE CARDS */}
      {subTab === 'lower-third' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-amber-400" />
              <div>
                <div className="text-xs font-bold text-zinc-100">Animated Lower-Thirds</div>
                <div className="text-[10px] text-zinc-500">Speaker names &amp; segment titles over live video/slides</div>
              </div>
            </div>
            {overlays.lowerThird.enabled && (
              <button
                onClick={() => {
                  hideLowerThird();
                  onSyncOutput();
                }}
                className="rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-500"
              >
                HIDE L3
              </button>
            )}
          </div>

          <form onSubmit={handleAddPreset} className="space-y-2 rounded-md border border-zinc-800 bg-zinc-950/75 p-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Speaker / Title (e.g. Dr. Maria Santos)"
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Subtitle (e.g. School Principal)"
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setNewAccent(a.id)}
                      title={a.label}
                      className={`h-4 w-4 rounded-full ${a.swatch} transition ${
                        newAccent === a.id
                          ? 'ring-2 ring-white ring-offset-1 ring-offset-zinc-950 scale-110'
                          : 'opacity-60 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex rounded border border-zinc-800 bg-zinc-900 p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setNewStyle('bar')}
                    className={`rounded px-2 py-0.5 font-semibold ${
                      newStyle === 'bar' ? 'bg-zinc-700 text-white' : 'text-zinc-500'
                    }`}
                  >
                    Bar
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStyle('pill')}
                    className={`rounded px-2 py-0.5 font-semibold ${
                      newStyle === 'pill' ? 'bg-zinc-700 text-white' : 'text-zinc-500'
                    }`}
                  >
                    Pill
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-500 disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
                <span>Add Preset</span>
              </button>
            </div>
          </form>

          <div className="space-y-1.5">
            {overlays.lowerThird.presets.length === 0 ? (
              <div className="py-3 text-center text-[11px] text-zinc-500">
                <Layers className="mx-auto mb-1 h-4 w-4 opacity-40" />
                No lower-third presets yet. Add your speakers above!
              </div>
            ) : (
              overlays.lowerThird.presets.map((preset) => {
                const isShowing =
                  overlays.lowerThird.enabled && overlays.lowerThird.activePresetId === preset.id;
                const accentSwatch = ACCENTS.find((a) => a.id === preset.accent)?.swatch ?? 'bg-emerald-400';

                return (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition ${
                      isShowing
                        ? 'border-amber-500/80 bg-amber-950/35'
                        : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-6 w-1 shrink-0 rounded-full ${accentSwatch}`} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">{preset.title}</div>
                        {preset.subtitle && (
                          <div className="truncate text-[10px] text-zinc-400">{preset.subtitle}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          if (isShowing) hideLowerThird();
                          else showLowerThirdPreset(preset.id);
                          onSyncOutput();
                        }}
                        className={`flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold transition ${
                          isShowing
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-zinc-800 text-zinc-200 hover:bg-amber-600 hover:text-white'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{isShowing ? 'ON AIR' : 'SHOW'}</span>
                      </button>
                      <button
                        onClick={() => {
                          removeLowerThirdPreset(preset.id);
                          onSyncOutput();
                        }}
                        className="rounded p-1 text-zinc-500 hover:text-red-400"
                        title="Delete Preset"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
