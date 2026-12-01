import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';
import { formatTimecode } from '../../shared/mapping';
import type { BgmCommand } from '../../shared/types';

interface BgmDeckPanelProps {
  onImportAudio: () => void;
  onDropAudioFiles: (paths: string[]) => void;
  onBgmCommand: (cmd: BgmCommand) => void;
  onSyncOutput: () => void;
}

export const BgmDeckPanel: React.FC<BgmDeckPanelProps> = ({
  onImportAudio,
  onDropAudioFiles,
  onBgmCommand,
  onSyncOutput,
}) => {
  const bgm = useSwitcherStore((s) => s.bgm);
  const bgmTelemetry = useSwitcherStore((s) => s.bgmTelemetry);
  const outputConfig = useSwitcherStore((s) => s.outputConfig);

  const setBgmConfig = useSwitcherStore((s) => s.setBgmConfig);
  const updateAudioTrack = useSwitcherStore((s) => s.updateAudioTrack);
  const removeAudioTrack = useSwitcherStore((s) => s.removeAudioTrack);

  const [draggingOver, setDraggingOver] = useState(false);

  const activeTrack = bgm.tracks.find((t) => t.id === (bgmTelemetry.trackId ?? bgm.activeTrackId));

  const playTrack = (trackId: string, fadeIn: boolean, restart = false) => {
    const track = bgm.tracks.find((t) => t.id === trackId);
    if (!track) return;
    setBgmConfig({ activeTrackId: track.id });
    onSyncOutput();
    onBgmCommand({ type: 'BGM_PLAY', trackId: track.id, filePath: track.filePath, fadeIn, restart });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingOver(false);
    const paths = Array.from(e.dataTransfer.files)
      .map((f) => window.stageDesk?.getPathForFile?.(f) || '')
      .filter(Boolean);
    if (paths.length > 0) onDropAudioFiles(paths);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={() => setDraggingOver(false)}
      onDrop={handleDrop}
      className={`flex flex-1 flex-col overflow-hidden p-3 gap-3 ${
        draggingOver ? 'bg-emerald-950/25' : ''
      }`}
    >
      {!outputConfig.isLive && (
        <div className="flex items-center gap-2 rounded-md border border-amber-500/35 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            BGM plays through Program Output so it stays continuous across switches. Click{' '}
            <strong>Test Win</strong> or <strong>GO LIVE</strong> to hear BGM audio.
          </span>
        </div>
      )}

      {/* NOW PLAYING & MASTER BGM MIXER */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-950/85 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Music className={`h-4 w-4 shrink-0 ${bgmTelemetry.playing ? 'text-emerald-400 animate-pulse' : 'text-zinc-500'}`} />
            <span className="truncate text-xs font-bold text-white">
              {activeTrack ? activeTrack.name : 'No BGM track selected'}
            </span>
            {bgmTelemetry.ducked && (
              <span className="shrink-0 rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                AUTO-DUCKED
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => activeTrack && playTrack(activeTrack.id, true)}
              disabled={!activeTrack}
              className="flex items-center gap-1 rounded bg-emerald-600/25 border border-emerald-500/40 px-2 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-600/40 disabled:opacity-35"
              title="Smooth Fade-In BGM"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              <span>Fade In</span>
            </button>
            <button
              onClick={() => onBgmCommand({ type: 'BGM_PAUSE', fadeOut: true })}
              disabled={!bgmTelemetry.playing}
              className="flex items-center gap-1 rounded bg-amber-600/25 border border-amber-500/40 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-600/40 disabled:opacity-35"
              title="Smooth Fade-Out & Pause BGM"
            >
              <ArrowDownRight className="h-3.5 w-3.5" />
              <span>Fade Out</span>
            </button>
            <button
              onClick={() =>
                bgmTelemetry.playing
                  ? onBgmCommand({ type: 'BGM_PAUSE', fadeOut: false })
                  : activeTrack && playTrack(activeTrack.id, false)
              }
              disabled={!activeTrack}
              className="rounded bg-zinc-800 p-1.5 text-white hover:bg-zinc-700 disabled:opacity-35"
              title="Play / Pause BGM"
            >
              {bgmTelemetry.playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            </button>
            <button
              onClick={() => onBgmCommand({ type: 'BGM_STOP', fadeOut: false })}
              disabled={!activeTrack}
              className="rounded bg-zinc-800 p-1.5 text-zinc-300 hover:bg-red-600 hover:text-white disabled:opacity-35"
              title="Stop & Rewind BGM"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          </div>
        </div>

        {/* Seek Bar */}
        <div className="flex items-center gap-2">
          <span className="w-10 text-right font-mono text-[11px] text-zinc-300">
            {formatTimecode(bgmTelemetry.currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(1, bgmTelemetry.duration || activeTrack?.duration || 1)}
            step={0.1}
            value={Math.min(bgmTelemetry.currentTime, bgmTelemetry.duration || activeTrack?.duration || 1)}
            disabled={!activeTrack}
            onChange={(e) => onBgmCommand({ type: 'BGM_SEEK', time: Number(e.target.value) })}
            className="h-1.5 flex-1 accent-emerald-500 disabled:opacity-35"
          />
          <span className="w-10 font-mono text-[11px] text-zinc-500">
            {formatTimecode(bgmTelemetry.duration || activeTrack?.duration || 0)}
          </span>
        </div>

        {/* Master BGM Volume + Broadcast Auto-Ducking */}
        <div className="grid grid-cols-2 gap-3 border-t border-zinc-800 pt-2.5 text-[11px]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setBgmConfig({ muted: !bgm.muted });
                onSyncOutput();
              }}
              className={`rounded p-1 ${bgm.muted ? 'bg-red-950/60 text-red-400' : 'text-zinc-300 hover:bg-zinc-800'}`}
              title="Mute BGM"
            >
              {bgm.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <div className="flex-1">
              <div className="flex justify-between text-[10px] text-zinc-400">
                <span>BGM Volume</span>
                <span className="font-mono text-emerald-300">{bgm.muted ? 'MUTED' : `${Math.round(bgm.volume * 100)}%`}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={bgm.muted ? 0 : bgm.volume}
                onChange={(e) => {
                  setBgmConfig({ volume: Number(e.target.value), muted: false });
                  onSyncOutput();
                }}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-zinc-200 cursor-pointer" title="Automatically lower BGM volume whenever a Program AVP video is playing">
                <input
                  type="checkbox"
                  checked={bgm.autoDuck}
                  onChange={(e) => {
                    setBgmConfig({ autoDuck: e.target.checked });
                    onSyncOutput();
                  }}
                  className="accent-amber-500"
                />
                <span>Auto-Duck on AVP ({Math.round(bgm.duckLevel * 100)}%)</span>
              </label>
              <label className="flex items-center gap-1 text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bgm.muteOnFtb}
                  onChange={(e) => {
                    setBgmConfig({ muteOnFtb: e.target.checked });
                    onSyncOutput();
                  }}
                  className="accent-red-500"
                />
                <span>Mute on FTB</span>
              </label>
            </div>
            {bgm.autoDuck && (
              <input
                type="range"
                min={0.05}
                max={0.5}
                step={0.05}
                value={bgm.duckLevel}
                onChange={(e) => {
                  setBgmConfig({ duckLevel: Number(e.target.value) });
                  onSyncOutput();
                }}
                className="w-full accent-amber-500"
                title="Volume percentage BGM ducks down to while an AVP plays"
              />
            )}
          </div>
        </div>
      </div>

      {/* TRACKS & STINGERS PLAYLIST */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/60">
        <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
          <span className="text-[11px] font-bold tracking-wider text-zinc-300 uppercase">
            BGM Tracks &amp; Stingers ({bgm.tracks.length})
          </span>
          <button
            onClick={onImportAudio}
            className="flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Audio</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {bgm.tracks.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded border border-dashed border-zinc-800 p-4 text-center text-zinc-500">
              <Music className="h-6 w-6 opacity-40 mb-1.5" />
              <p className="text-xs font-medium text-zinc-400">Drop `.mp3`, `.wav`, or `.m4a` tracks here</p>
              <p className="mt-1 text-[10px]">
                Great for National Anthem, Awarding Fanfare, and Intermission Background Music.
              </p>
            </div>
          ) : (
            bgm.tracks.map((track) => {
              const isCurrent = (bgmTelemetry.trackId ?? bgm.activeTrackId) === track.id;
              const isPlayingThis = isCurrent && bgmTelemetry.playing;

              return (
                <div
                  key={track.id}
                  className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition ${
                    isPlayingThis
                      ? 'border-emerald-500/70 bg-emerald-950/30'
                      : isCurrent
                        ? 'border-zinc-700 bg-zinc-900'
                        : 'border-zinc-800 bg-zinc-950/80 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      onClick={() =>
                        isPlayingThis
                          ? onBgmCommand({ type: 'BGM_PAUSE', fadeOut: false })
                          : playTrack(track.id, false, !isCurrent)
                      }
                      className={`rounded-full p-1.5 transition ${
                        isPlayingThis
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-200 hover:bg-emerald-600 hover:text-white'
                      }`}
                      title={isPlayingThis ? 'Pause' : 'Play immediately (great for Stingers/Anthem)'}
                    >
                      {isPlayingThis ? <Pause className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                    </button>

                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-100">{track.name}</div>
                      <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-mono">
                        <span>{track.duration ? formatTimecode(track.duration) : 'Audio'}</span>
                        <span>• {track.loop ? 'BGM Loop' : 'One-Shot Stinger'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => playTrack(track.id, true, true)}
                      className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                      title="Fade In this track from 00:00"
                    >
                      Fade In
                    </button>
                    <button
                      onClick={() => {
                        updateAudioTrack(track.id, { loop: !track.loop });
                        onSyncOutput();
                      }}
                      className={`rounded border p-1 transition ${
                        track.loop
                          ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-zinc-200'
                      }`}
                      title={track.loop ? 'Looping ON (click for One-Shot Stinger)' : 'One-Shot (click to Loop)'}
                    >
                      <Repeat className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (isCurrent) onBgmCommand({ type: 'BGM_STOP', fadeOut: false });
                        removeAudioTrack(track.id);
                        onSyncOutput();
                      }}
                      className="rounded p-1 text-zinc-500 hover:text-red-400"
                      title="Remove Track"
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
