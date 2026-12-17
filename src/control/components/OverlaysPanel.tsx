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

  const updateImageOverlay = useSwitcherStore((s) => s.updateImageOverlay);
  const toggleImageOverlay = useSwitcherStore((s) => s.toggleImageOverlay);
  const removeImageOverlay = useSwitcherStore((s) => s.removeImageOverlay);
  const reorderImageOverlay = useSwitcherStore((s) => s.reorderImageOverlay);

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

  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newAccent, setNewAccent] = useState<LowerThirdAccent>('emerald');
  const [newStyle, setNewStyle] = useState<LowerThirdStyle>('bar');

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [customMin, setCustomMin] = useState(5);
  const [customSec, setCustomSec] = useState(0);

  useEffect(() => {
    if (!overlays.timer.running) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 150);
    return () => window.clearInterval(id);
  }, [overlays.timer.running, overlays.timer.targetEndTimeMs]);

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

  const updateDragPosition = (clientX: number, clientY: number, imgId: string) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    let x = ((clientX - rect.left) / rect.width) * 100;
    let y = ((clientY - rect.top) / rect.height) * 100;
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
      {/* Monochrome Sub-tab Strip */}
      <div className="grid grid-cols-4 gap-1 border-b border-white/[0.06] bg-[#0e1014] px-3 py-1.5 text-[11px]">
        {(
          [
            { id: 'images', label: 'Images', icon: ImageIcon, live: activeImagesCount > 0 },
            { id: 'timer', label: 'Timer', icon: Clock, live: overlays.timer.enabled },
            {
              id: 'standby-logo',
              label: 'Standby / Logo',
              icon: Tv,
              live: overlays.standby.enabled || overlays.logo.enabled,
            },
            { id: 'lower-third', label: 'Lower-3rds', icon: MessageSquareText, live: overlays.lowerThird.enabled },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md py-1 font-medium transition ${
                active ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5 text-zinc-400" />
              <span>{t.label}</span>
              {t.live && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: MULTIPLE CUSTOM IMAGE OVERLAYS */}
      {subTab === 'images' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-zinc-200">Custom Image Overlays</div>
              <div className="text-[10px] text-zinc-500">Drag images on the 16:9 stage to place over live output.</div>
            </div>
            <button
              onClick={onPickCustomImageOverlay}
              className="flex items-center gap-1 whitespace-nowrap rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Image</span>
            </button>
          </div>

          {overlays.images.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-[#0c0d10] py-10 text-center text-zinc-500">
              <ImageIcon className="h-7 w-7 opacity-30 mb-2" />
              <p className="text-xs font-medium text-zinc-400">No custom image overlays</p>
              <p className="mt-1 max-w-xs text-[11px] text-zinc-500">
                Add PNG frames, QR codes, or event graphics and position them anywhere on screen.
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
                  className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/[0.1] bg-[#090a0c] select-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
                    backgroundSize: '10% 10%',
                  }}
                >
                  <div className="pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/[0.1]" />
                  <div className="pointer-events-none absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white/[0.1]" />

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
                        className={`absolute cursor-move ${
                          isSelected
                            ? 'ring-1 ring-white shadow-lg'
                            : 'hover:ring-1 hover:ring-white/40'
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
                          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-zinc-950">
                            {img.xPercent}%, {img.yPercent}% · {img.widthPercent}%
                          </span>
                        )}
                      </div>
                    );
                  })}

                  <div className="pointer-events-none absolute bottom-1.5 right-2 flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[9px] text-zinc-400">
                    <Move className="h-2.5 w-2.5" />
                    <span>Drag to position</span>
                  </div>
                </div>

                {selectedImage && (
                  <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="truncate text-[11px] font-semibold text-zinc-200">{selectedImage.name}</span>
                      <div className="flex flex-wrap gap-1 text-[10px]">
                        <button
                          onClick={() => {
                            updateImageOverlay(selectedImage.id, { xPercent: 50, yPercent: 50 });
                            onSyncOutput();
                          }}
                          className="rounded border border-white/[0.08] bg-[#191c22] px-1.5 py-0.5 text-zinc-300 hover:text-white"
                        >
                          Center
                        </button>
                        <button
                          onClick={() => {
                            updateImageOverlay(selectedImage.id, { xPercent: 50, yPercent: 50, widthPercent: 100 });
                            onSyncOutput();
                          }}
                          className="flex items-center gap-0.5 rounded border border-white/[0.08] bg-[#191c22] px-1.5 py-0.5 text-zinc-300 hover:text-white"
                        >
                          <Maximize2 className="h-2.5 w-2.5" />
                          <span>Full</span>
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
                            className="rounded border border-white/[0.06] bg-[#14171c] px-1.5 py-0.5 text-zinc-400 hover:text-white"
                          >
                            {pt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px]">
                      <label className="block">
                        <div className="flex justify-between text-zinc-500">
                          <span>Size</span>
                          <span className="font-mono text-zinc-300">{selectedImage.widthPercent}%</span>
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
                          className="w-full"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between text-zinc-500">
                          <span>Opacity</span>
                          <span className="font-mono text-zinc-300">{Math.round(selectedImage.opacity * 100)}%</span>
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
                          className="w-full"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between text-zinc-500">
                          <span>X Pos</span>
                          <span className="font-mono text-zinc-300">{selectedImage.xPercent}%</span>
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
                          className="w-full"
                        />
                      </label>

                      <label className="block">
                        <div className="flex justify-between text-zinc-500">
                          <span>Y Pos</span>
                          <span className="font-mono text-zinc-300">{selectedImage.yPercent}%</span>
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
                          className="w-full"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Layer Stack List */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                  Layers ({overlays.images.length})
                </div>
                {overlays.images.map((img, idx) => {
                  const isSelected = selectedImage?.id === img.id;
                  return (
                    <div
                      key={img.id}
                      onClick={() => setSelectedImageId(img.id)}
                      className={`flex items-center gap-2 rounded-md border p-2 transition cursor-pointer ${
                        isSelected
                          ? 'border-white/25 bg-white/[0.06]'
                          : 'border-white/[0.06] bg-[#0c0d10] hover:border-white/[0.12]'
                      }`}
                    >
                      <img
                        src={buildMediaUrl(img.filePath)}
                        alt={img.name}
                        className="h-9 w-12 shrink-0 rounded border border-white/[0.08] bg-black object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-zinc-200">{img.name}</div>
                        <div className="font-mono text-[10px] text-zinc-500">
                          {img.widthPercent}% · ({img.xPercent}, {img.yPercent})
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            toggleImageOverlay(img.id);
                            onSyncOutput();
                          }}
                          className={`rounded px-2 py-1 text-[10px] font-semibold transition ${
                            img.enabled
                              ? 'bg-red-600 text-white'
                              : 'border border-white/[0.08] bg-[#191c22] text-zinc-300 hover:bg-[#242832] hover:text-white'
                          }`}
                        >
                          {img.enabled ? 'LIVE' : 'Show'}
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
                          title="Delete"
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div>
              <div className="text-[10px] font-semibold tracking-[0.16em] text-zinc-500 uppercase">
                {overlays.timer.label || 'EVENT COUNTDOWN'}
              </div>
              <div
                className={`font-mono text-4xl font-bold tracking-wider tabular-nums ${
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
                className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition ${
                  overlays.timer.running
                    ? 'border border-white/20 bg-white/[0.14] text-white'
                    : 'bg-zinc-100 text-zinc-950 hover:bg-white'
                }`}
              >
                {overlays.timer.running ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Start</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  resetTimer();
                  onSyncOutput();
                }}
                className="flex h-8 items-center gap-1 rounded-md border border-white/[0.08] bg-[#191c22] px-2.5 text-xs font-medium text-zinc-300 hover:bg-[#22262e] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>

              <button
                onClick={() => {
                  nudgeTimer(-30);
                  onSyncOutput();
                }}
                className="h-8 rounded-md border border-white/[0.07] bg-[#16191f] px-2 font-mono text-xs text-zinc-300 hover:bg-[#22262e]"
              >
                -30s
              </button>
              <button
                onClick={() => {
                  nudgeTimer(60);
                  onSyncOutput();
                }}
                className="h-8 rounded-md border border-white/[0.07] bg-[#16191f] px-2 font-mono text-xs text-zinc-300 hover:bg-[#22262e]"
              >
                +1m
              </button>

              <button
                onClick={() => {
                  toggleTimerVisible();
                  onSyncOutput();
                }}
                className={`h-8 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition ${
                  overlays.timer.enabled
                    ? 'bg-red-600 text-white hover:bg-red-500'
                    : 'border border-white/[0.1] bg-[#191c22] text-zinc-200 hover:bg-[#242832]'
                }`}
              >
                {overlays.timer.enabled ? 'ON AIR' : 'Show Timer'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3 space-y-2.5">
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Duration</div>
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
                    className={`rounded-md border py-1 font-mono text-xs font-medium transition ${
                      overlays.timer.durationSec === p.sec
                        ? 'border-white/25 bg-white/[0.12] text-white'
                        : 'border-white/[0.06] bg-[#16191f] text-zinc-400 hover:text-zinc-200'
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
                  className="w-16 rounded-md border border-white/[0.08] bg-[#111317] px-2 py-1 font-mono text-xs text-white"
                />
                <span className="text-zinc-500">m</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={customSec}
                  onChange={(e) => setCustomSec(Math.max(0, Math.min(59, Number(e.target.value))))}
                  className="w-16 rounded-md border border-white/[0.08] bg-[#111317] px-2 py-1 font-mono text-xs text-white"
                />
                <span className="text-zinc-500">s</span>
                <button
                  onClick={() => {
                    const total = Math.max(5, customMin * 60 + customSec);
                    resetTimer(total);
                    onSyncOutput();
                  }}
                  className="ml-auto rounded-md border border-white/[0.08] bg-[#191c22] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-[#242832]"
                >
                  Set
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-zinc-500">Label</span>
                  <input
                    type="text"
                    value={overlays.timer.label}
                    onChange={(e) => {
                      setTimerConfig({ label: e.target.value });
                      onSyncOutput();
                    }}
                    placeholder="PROGRAM STARTS IN"
                    className="w-full rounded-md border border-white/[0.08] bg-[#111317] px-2 py-1 text-xs text-white focus:border-white/30 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-zinc-500">At 00:00</span>
                  <input
                    type="text"
                    value={overlays.timer.timeUpText}
                    onChange={(e) => {
                      setTimerConfig({ timeUpText: e.target.value });
                      onSyncOutput();
                    }}
                    placeholder="TIME'S UP!"
                    className="w-full rounded-md border border-white/[0.08] bg-[#111317] px-2 py-1 text-xs text-white focus:border-white/30 focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">Style &amp; Position</span>
                <div className="flex items-center gap-1">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => {
                        setTimerConfig({ accent: a.id });
                        onSyncOutput();
                      }}
                      title={`Output LED Accent: ${a.label}`}
                      className={`h-3 w-3 rounded-full ${a.swatch} ${
                        overlays.timer.accent === a.id
                          ? 'ring-2 ring-white ring-offset-1 ring-offset-[#0c0d10]'
                          : 'opacity-45 hover:opacity-90'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {(
                  [
                    { id: 'pill', label: 'Corner Pill', x: 84, y: 12 },
                    { id: 'stage', label: 'Center Stage', x: 50, y: 50 },
                  ] as Array<{ id: TimerStyle; label: string; x: number; y: number }>
                ).map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      setTimerConfig({ style: st.id, xPercent: st.x, yPercent: st.y });
                      onSyncOutput();
                    }}
                    className={`rounded-md border py-1.5 text-[11px] font-medium transition ${
                      overlays.timer.style === st.id
                        ? 'border-white/25 bg-white/[0.12] text-white'
                        : 'border-white/[0.06] bg-[#16191f] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-5 gap-1 text-[10px]">
                {[
                  { label: 'TL', x: 16, y: 12 },
                  { label: 'TR', x: 84, y: 12 },
                  { label: 'Mid', x: 50, y: 50 },
                  { label: 'BL', x: 16, y: 86 },
                  { label: 'BR', x: 84, y: 86 },
                ].map((pos) => (
                  <button
                    key={pos.label}
                    onClick={() => {
                      setTimerConfig({ xPercent: pos.x, yPercent: pos.y });
                      onSyncOutput();
                    }}
                    className="rounded border border-white/[0.06] bg-[#16191f] py-1 text-zinc-400 hover:text-white"
                  >
                    {pos.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <label className="block">
                  <div className="flex justify-between text-zinc-500">
                    <span>Scale</span>
                    <span className="font-mono text-zinc-300">{Math.round(overlays.timer.scale * 100)}%</span>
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
                    className="w-full"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-500">
                    <span>X</span>
                    <span className="font-mono text-zinc-300">{overlays.timer.xPercent}%</span>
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
                    className="w-full"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-500">
                    <span>Y</span>
                    <span className="font-mono text-zinc-300">{overlays.timer.yPercent}%</span>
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
                    className="w-full"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: STANDBY & LOGO */}
      {subTab === 'standby-logo' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Tv className="h-4 w-4 text-zinc-400" />
                <div>
                  <div className="text-xs font-semibold text-zinc-200">Standby Backdrop</div>
                  <div className="text-[10px] text-zinc-500">Looping video or banner between segments (F11)</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={onPickStandby}
                  className="rounded-md border border-white/[0.08] bg-[#191c22] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-[#242832]"
                >
                  {overlays.standby.filePath ? 'Change' : 'Select'}
                </button>
                <button
                  onClick={() => {
                    toggleStandby();
                    onSyncOutput();
                  }}
                  disabled={!overlays.standby.filePath}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-35 ${
                    overlays.standby.enabled
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-100 text-zinc-950 hover:bg-white'
                  }`}
                >
                  {overlays.standby.enabled ? 'ON AIR' : 'Show'}
                </button>
              </div>
            </div>

            {overlays.standby.filePath ? (
              <div className="flex items-center gap-3 rounded-md border border-white/[0.06] bg-[#111317] p-2">
                <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded border border-white/[0.08] bg-black">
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
                    <span className="truncate text-xs font-medium text-zinc-200">{overlays.standby.label}</span>
                    <button
                      onClick={() => {
                        setStandbyConfig({ enabled: false, filePath: null, mediaKind: null, label: '' });
                        onSyncOutput();
                      }}
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <label className="flex items-center gap-1.5 text-zinc-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overlays.standby.showWhenBlank}
                        onChange={(e) => {
                          setStandbyConfig({ showWhenBlank: e.target.checked });
                          onSyncOutput();
                        }}
                        className="accent-zinc-200"
                      />
                      <span>Auto-show when blank</span>
                    </label>
                    <div className="flex items-center gap-1">
                      {(['cover', 'contain', 'stretch'] as ScaleMode[]).map((sm) => (
                        <button
                          key={sm}
                          onClick={() => {
                            setStandbyConfig({ scaleMode: sm });
                            onSyncOutput();
                          }}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            overlays.standby.scaleMode === sm
                              ? 'bg-white/[0.14] text-white'
                              : 'bg-[#0a0b0d] text-zinc-500 hover:text-zinc-300'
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
              <div className="rounded-md border border-dashed border-white/[0.08] py-2.5 text-center text-[11px] text-zinc-500">
                Select a looping .mp4 motion backdrop or .png/.jpg banner.
              </div>
            )}
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-zinc-400" />
                <div>
                  <div className="text-xs font-semibold text-zinc-200">Corner Logo Bug</div>
                  <div className="text-[10px] text-zinc-500">Persistent transparent PNG corner watermark</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onPickLogo}
                  className="rounded-md border border-white/[0.08] bg-[#191c22] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-[#242832]"
                >
                  {overlays.logo.filePath ? 'Change' : 'Select PNG'}
                </button>
                <button
                  onClick={() => {
                    toggleLogoOverlay();
                    onSyncOutput();
                  }}
                  disabled={!overlays.logo.filePath}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-35 ${
                    overlays.logo.enabled
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-100 text-zinc-950 hover:bg-white'
                  }`}
                >
                  {overlays.logo.enabled ? 'ON AIR' : 'Show'}
                </button>
              </div>
            </div>

            {overlays.logo.filePath && (
              <div className="grid grid-cols-[68px_1fr] gap-3 items-center rounded-md border border-white/[0.06] bg-[#111317] p-2.5">
                <div className="relative flex h-16 w-16 items-center justify-center rounded border border-white/[0.08] bg-black p-1.5">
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
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500">Corner</span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'top-left', label: 'TL' },
                          { id: 'top-right', label: 'TR' },
                          { id: 'bottom-left', label: 'BL' },
                          { id: 'bottom-right', label: 'BR' },
                        ] as Array<{ id: LogoPosition; label: string }>
                      ).map((pos) => (
                        <button
                          key={pos.id}
                          onClick={() => {
                            setLogoOverlay({ position: pos.id });
                            onSyncOutput();
                          }}
                          className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                            overlays.logo.position === pos.id
                              ? 'border-white/25 bg-white/[0.14] text-white'
                              : 'border-white/[0.06] bg-[#0a0b0d] text-zinc-400'
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="flex justify-between text-[10px] text-zinc-500">
                        <span>Size</span>
                        <span className="font-mono text-zinc-300">{overlays.logo.sizePercent}%</span>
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
                        className="w-full"
                      />
                    </label>

                    <label className="block">
                      <div className="flex justify-between text-[10px] text-zinc-500">
                        <span>Opacity</span>
                        <span className="font-mono text-zinc-300">{Math.round(overlays.logo.opacity * 100)}%</span>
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
                        className="w-full"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: LOWER-THIRDS */}
      {subTab === 'lower-third' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-zinc-200">Lower-Third Presets</div>
              <div className="text-[10px] text-zinc-500">Speaker titles and segment cards</div>
            </div>
            {overlays.lowerThird.enabled && (
              <button
                onClick={() => {
                  hideLowerThird();
                  onSyncOutput();
                }}
                className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500"
              >
                Hide L3
              </button>
            )}
          </div>

          <form onSubmit={handleAddPreset} className="space-y-2 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Speaker / Title"
                className="rounded-md border border-white/[0.08] bg-[#111317] px-2 py-1 text-xs text-white focus:border-white/30 focus:outline-none"
              />
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Subtitle / Role"
                className="rounded-md border border-white/[0.08] bg-[#111317] px-2 py-1 text-xs text-white focus:border-white/30 focus:outline-none"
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
                      title={`Output Accent: ${a.label}`}
                      className={`h-3.5 w-3.5 rounded-full ${a.swatch} transition ${
                        newAccent === a.id
                          ? 'ring-2 ring-white ring-offset-1 ring-offset-[#0c0d10]'
                          : 'opacity-45 hover:opacity-90'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex rounded-md border border-white/[0.07] bg-[#111317] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setNewStyle('bar')}
                    className={`rounded px-2 py-0.5 font-medium ${
                      newStyle === 'bar' ? 'bg-white/[0.14] text-white' : 'text-zinc-500'
                    }`}
                  >
                    Bar
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStyle('pill')}
                    className={`rounded px-2 py-0.5 font-medium ${
                      newStyle === 'pill' ? 'bg-white/[0.14] text-white' : 'text-zinc-500'
                    }`}
                  >
                    Pill
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="flex items-center gap-1 rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white disabled:opacity-35"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>
          </form>

          <div className="space-y-1.5">
            {overlays.lowerThird.presets.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-zinc-500">
                <Layers className="mx-auto mb-1 h-4 w-4 opacity-35" />
                No lower-third presets yet.
              </div>
            ) : (
              overlays.lowerThird.presets.map((preset) => {
                const isShowing =
                  overlays.lowerThird.enabled && overlays.lowerThird.activePresetId === preset.id;
                const accentSwatch = ACCENTS.find((a) => a.id === preset.accent)?.swatch ?? 'bg-zinc-400';

                return (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition ${
                      isShowing
                        ? 'border-red-500/40 bg-white/[0.06]'
                        : 'border-white/[0.06] bg-[#0c0d10] hover:border-white/[0.12]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-5 w-1 shrink-0 rounded-full ${accentSwatch}`} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-zinc-100">{preset.title}</div>
                        {preset.subtitle && (
                          <div className="truncate text-[10px] text-zinc-500">{preset.subtitle}</div>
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
                        className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                          isShowing
                            ? 'bg-red-600 text-white'
                            : 'border border-white/[0.08] bg-[#191c22] text-zinc-200 hover:bg-[#242832]'
                        }`}
                      >
                        {isShowing ? 'ON AIR' : 'Show'}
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
