import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Layers,
  MessageSquareText,
  Plus,
  Sparkles,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';
import { buildMediaUrl } from '../../shared/mapping';
import type { LogoPosition, LowerThirdAccent, LowerThirdStyle, ScaleMode } from '../../shared/types';

interface OverlaysPanelProps {
  onPickStandby: () => void;
  onPickLogo: () => void;
  onSyncOutput: () => void;
}

const ACCENTS: Array<{ id: LowerThirdAccent; swatch: string; label: string }> = [
  { id: 'emerald', swatch: 'bg-emerald-400', label: 'Emerald' },
  { id: 'amber', swatch: 'bg-amber-400', label: 'Gold' },
  { id: 'sky', swatch: 'bg-sky-400', label: 'Sky' },
  { id: 'red', swatch: 'bg-red-500', label: 'Crimson' },
  { id: 'violet', swatch: 'bg-violet-400', label: 'Violet' },
];

export const OverlaysPanel: React.FC<OverlaysPanelProps> = ({
  onPickStandby,
  onPickLogo,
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

  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newAccent, setNewAccent] = useState<LowerThirdAccent>('emerald');
  const [newStyle, setNewStyle] = useState<LowerThirdStyle>('bar');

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
    <div className="flex-1 overflow-y-auto p-3 space-y-3">
      {/* 1. STANDBY MOTION BACKGROUND */}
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

      {/* 2. SCHOOL / EVENT LOGO BUG OVERLAY */}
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

      {/* 3. ANIMATED LOWER-THIRD TITLE CARDS */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-950/75 p-3 space-y-2.5">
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

        {/* Add New Preset Form */}
        <form onSubmit={handleAddPreset} className="space-y-2 rounded-md border border-zinc-800 bg-zinc-900/60 p-2">
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Speaker / Title (e.g. Dr. Maria Santos)"
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
            <input
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="Subtitle (e.g. School Principal)"
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-white focus:border-amber-500 focus:outline-none"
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
                      newAccent === a.id ? 'ring-2 ring-white ring-offset-1 ring-offset-zinc-950 scale-110' : 'opacity-60 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
              <div className="flex rounded border border-zinc-800 bg-zinc-950 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setNewStyle('bar')}
                  className={`rounded px-2 py-0.5 font-semibold ${
                    newStyle === 'bar' ? 'bg-zinc-800 text-white' : 'text-zinc-500'
                  }`}
                >
                  Bar
                </button>
                <button
                  type="button"
                  onClick={() => setNewStyle('pill')}
                  className={`rounded px-2 py-0.5 font-semibold ${
                    newStyle === 'pill' ? 'bg-zinc-800 text-white' : 'text-zinc-500'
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

        {/* Preset List */}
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
                        if (isShowing) {
                          hideLowerThird();
                        } else {
                          showLowerThirdPreset(preset.id);
                        }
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
    </div>
  );
};
