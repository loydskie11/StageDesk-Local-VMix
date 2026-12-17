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
      className={`flex flex-1 flex-col overflow-hidden p-3 gap-3 ${draggingOver ? 'bg-white/[0.03]' : ''}`}
    >
      {!outputConfig.isLive && (
        <div className="flex items-center gap-2 rounded-md border border-white/[0.08] bg-[#0c0d10] px-3 py-1.5 text-[11px] text-zinc-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>Open Test Win or Go Live to hear BGM through Program Output.</span>
        </div>
      )}

      {/* NOW PLAYING & MASTER BGM MIXER */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Music className={`h-4 w-4 shrink-0 ${bgmTelemetry.playing ? 'text-emerald-400' : 'text-zinc-500'}`} />
            <span className="truncate text-xs font-semibold text-zinc-100">
              {activeTrack ? activeTrack.name : 'No track selected'}
            </span>
            {bgmTelemetry.ducked && (
              <span className="shrink-0 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                DUCKED
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => activeTrack && playTrack(activeTrack.id, true)}
              disabled={!activeTrack}
              className="flex items-center gap-1 whitespace-nowrap rounded-md border border-white/[0.08] bg-[#191c22] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-[#242832] disabled:opacity-35"
            >
              <ArrowUpRight className="h-3 w-3" />
              <span>Fade In</span>
            </button>
            <button
              onClick={() => onBgmCommand({ type: 'BGM_PAUSE', fadeOut: true })}
              disabled={!bgmTelemetry.playing}
              className="flex items-center gap-1 whitespace-nowrap rounded-md border border-white/[0.08] bg-[#191c22] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-[#242832] disabled:opacity-35"
            >
              <ArrowDownRight className="h-3 w-3" />
              <span>Fade Out</span>
            </button>
            <button
              onClick={() =>
                bgmTelemetry.playing
                  ? onBgmCommand({ type: 'BGM_PAUSE', fadeOut: false })
                  : activeTrack && playTrack(activeTrack.id, false)
              }
              disabled={!activeTrack}
              className="rounded-md bg-zinc-100 p-1.5 text-zinc-950 hover:bg-white disabled:opacity-35"
              title="Play / Pause"
            >
              {bgmTelemetry.playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            </button>
            <button
              onClick={() => onBgmCommand({ type: 'BGM_STOP', fadeOut: false })}
              disabled={!activeTrack}
              className="rounded-md border border-white/[0.08] bg-[#191c22] p-1.5 text-zinc-400 hover:text-white disabled:opacity-35"
              title="Stop & Rewind"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          </div>
        </div>

        {/* Seek Bar */}
        <div className="flex items-center gap-2">
          <span className="w-10 text-right font-mono text-[11px] text-zinc-300 tabular-nums">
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
            className="flex-1"
          />
          <span className="w-10 font-mono text-[11px] text-zinc-500 tabular-nums">
            {formatTimecode(bgmTelemetry.duration || activeTrack?.duration || 0)}
          </span>
        </div>

        {/* Master BGM Volume + Auto-Ducking */}
        <div className="grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-2.5 text-[11px]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setBgmConfig({ muted: !bgm.muted });
                onSyncOutput();
              }}
              className={`rounded p-1 ${bgm.muted ? 'text-red-400' : 'text-zinc-400 hover:text-white'}`}
              title="Mute BGM"
            >
              {bgm.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <div className="flex-1">
              <div className="flex justify-between text-[10px] text-zinc-500">
                <span>Volume</span>
                <span className="font-mono text-zinc-300">{bgm.muted ? 'MUTED' : `${Math.round(bgm.volume * 100)}%`}</span>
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
                className="w-full"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-zinc-400">
              <label className="flex items-center gap-1.5 cursor-pointer hover:text-zinc-200">
                <input
                  type="checkbox"
                  checked={bgm.autoDuck}
                  onChange={(e) => {
                    setBgmConfig({ autoDuck: e.target.checked });
                    onSyncOutput();
                  }}
                  className="accent-zinc-200"
                />
                <span>Auto-Duck ({Math.round(bgm.duckLevel * 100)}%)</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer hover:text-zinc-200">
                <input
                  type="checkbox"
                  checked={bgm.muteOnFtb}
                  onChange={(e) => {
                    setBgmConfig({ muteOnFtb: e.target.checked });
                    onSyncOutput();
                  }}
                  className="accent-zinc-200"
                />
                <span>FTB Mute</span>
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
                className="w-full"
              />
            )}
          </div>
        </div>
      </div>

      {/* TRACKS LIST */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-white/[0.07] bg-[#0c0d10]">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2">
          <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
            Tracks ({bgm.tracks.length})
          </span>
          <button
            onClick={onImportAudio}
            className="flex items-center gap-1 whitespace-nowrap rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-white transition"
          >
            <Plus className="h-3 w-3" />
            <span>Add Audio</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {bgm.tracks.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-md border border-dashed border-white/[0.08] p-4 text-center text-zinc-500">
              <Music className="h-5 w-5 opacity-35 mb-1.5" />
              <p className="text-xs font-medium text-zinc-400">Drop .mp3, .wav, or .m4a tracks</p>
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
                      ? 'border-emerald-500/40 bg-white/[0.06]'
                      : isCurrent
                        ? 'border-white/[0.12] bg-white/[0.03]'
                        : 'border-transparent hover:border-white/[0.07] hover:bg-white/[0.02]'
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
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'bg-[#191c22] text-zinc-300 hover:bg-white/[0.14] hover:text-white'
                      }`}
                    >
                      {isPlayingThis ? <Pause className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                    </button>

                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-zinc-200">{track.name}</div>
                      <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 font-mono">
                        <span>{track.duration ? formatTimecode(track.duration) : 'Audio'}</span>
                        <span>· {track.loop ? 'Loop' : 'One-Shot'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => playTrack(track.id, true, true)}
                      className="rounded-md border border-white/[0.08] bg-[#191c22] px-2 py-1 text-[10px] font-medium text-zinc-300 hover:bg-[#242832] hover:text-white"
                    >
                      Fade In
                    </button>
                    <button
                      onClick={() => {
                        updateAudioTrack(track.id, { loop: !track.loop });
                        onSyncOutput();
                      }}
                      className={`rounded-md border p-1 transition ${
                        track.loop
                          ? 'border-white/25 bg-white/[0.12] text-white'
                          : 'border-white/[0.06] bg-[#14171c] text-zinc-500 hover:text-zinc-200'
                      }`}
                      title={track.loop ? 'Looping ON' : 'One-Shot Stinger'}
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
