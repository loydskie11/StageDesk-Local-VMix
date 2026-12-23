import React, { useState } from 'react';
import {
  AppWindow,
  Camera,
  ChevronRight,
  FileText,
  Film,
  Globe,
  GripVertical,
  Heading,
  Image as ImageIcon,
  Images,
  Play,
  Presentation,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';
import { formatTimecode, normalizeTrimRange } from '../../shared/mapping';

interface RundownPanelProps {
  onTakeCue: (cueId: string) => void;
}

export const RundownPanel: React.FC<RundownPanelProps> = ({ onTakeCue }) => {
  const rundown = useSwitcherStore((s) => s.rundown);
  const mediaBin = useSwitcherStore((s) => s.mediaBin);
  const preview = useSwitcherStore((s) => s.preview);
  const program = useSwitcherStore((s) => s.program);

  const addHeaderCue = useSwitcherStore((s) => s.addHeaderCue);
  const updateCue = useSwitcherStore((s) => s.updateCue);
  const removeCue = useSwitcherStore((s) => s.removeCue);
  const reorderCue = useSwitcherStore((s) => s.reorderCue);
  const loadPreviewFromCue = useSwitcherStore((s) => s.loadPreviewFromCue);
  const cueNextInRundown = useSwitcherStore((s) => s.cueNextInRundown);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingHeader, setAddingHeader] = useState(false);
  const [headerText, setHeaderText] = useState('');

  const handleAddHeader = (e: React.FormEvent) => {
    e.preventDefault();
    if (!headerText.trim()) return;
    addHeaderCue(headerText.trim());
    setHeaderText('');
    setAddingHeader(false);
  };

  const resetDrag = () => {
    setDragIndex(null);
    setDropTargetIndex(null);
  };

  const commitDrop = (slot: number | null) => {
    if (dragIndex === null || slot === null) {
      resetDrag();
      return;
    }
    if (slot !== dragIndex && slot !== dragIndex + 1) {
      const targetIndex = slot < dragIndex ? slot : slot - 1;
      reorderCue(dragIndex, targetIndex);
    }
    resetDrag();
  };

  const makeRowDragHandlers = (idx: number) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent<HTMLDivElement>) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(idx));
      setDragIndex(idx);
      setDropTargetIndex(null);
    },
    onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (dragIndex === null) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const isBottomHalf = e.clientY >= rect.top + rect.height / 2;
      const rawSlot = isBottomHalf ? idx + 1 : idx;
      const validSlot = rawSlot === dragIndex || rawSlot === dragIndex + 1 ? null : rawSlot;
      if (dropTargetIndex !== validSlot) {
        setDropTargetIndex(validSlot);
      }
    },
    onDrop: (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const isBottomHalf = e.clientY >= rect.top + rect.height / 2;
      const rawSlot = isBottomHalf ? idx + 1 : idx;
      commitDrop(dropTargetIndex ?? rawSlot);
    },
    onDragEnd: resetDrag,
  });

  const draggingLabel = dragIndex !== null ? rundown[dragIndex]?.label : undefined;

  const renderDropSlot = (slot: number) => {
    const isActiveSlot = dragIndex !== null && dropTargetIndex === slot;
    return (
      <div
        key={`drop-slot-${slot}`}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          commitDrop(slot);
        }}
        className={`flex items-center justify-center rounded-md transition-all duration-150 ease-out overflow-hidden ${
          isActiveSlot
            ? 'my-1.5 h-8 border border-dashed border-white/35 bg-white/[0.06] opacity-100'
            : 'my-0 h-0 border-0 opacity-0 pointer-events-none'
        }`}
      >
        {isActiveSlot && (
          <span className="truncate px-2 text-[10px] font-medium tracking-wide text-zinc-200">
            Drop {draggingLabel ? `"${draggingLabel}"` : 'cue'} here
          </span>
        )}
      </div>
    );
  };

  let mediaCounter = 0;

  return (
    <div
      data-tour="rundown"
      className="flex h-full flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#111317]"
    >
      {/* Clean Single-Line Header (Zero Wrapping!) */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#13161b] px-3">
        <h2 className="whitespace-nowrap text-[11px] font-bold tracking-[0.12em] text-zinc-300 uppercase">
          Rundown
        </h2>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setAddingHeader((v) => !v)}
            className="flex h-6 items-center gap-1 whitespace-nowrap rounded-md border border-white/[0.08] bg-[#191c22] px-2 text-[11px] font-medium text-zinc-300 hover:bg-[#22262e] hover:text-white transition"
            title="Add Section Header (e.g. PART II: AWARDING)"
          >
            <Heading className="h-3 w-3 text-zinc-400" />
            <span>Section</span>
          </button>
          <button
            onClick={() => cueNextInRundown()}
            disabled={rundown.every((c) => c.kind !== 'media')}
            className="flex h-6 items-center gap-0.5 whitespace-nowrap rounded-md border border-white/[0.1] bg-[#1e222a] px-2 text-[11px] font-semibold text-zinc-200 hover:bg-white/[0.12] hover:text-white disabled:opacity-35 transition"
            title="Load Next Cue to Preview"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Add Header Form */}
      {addingHeader && (
        <form onSubmit={handleAddHeader} className="flex items-center gap-1.5 border-b border-white/[0.06] bg-[#0a0b0d] p-2">
          <input
            type="text"
            autoFocus
            value={headerText}
            onChange={(e) => setHeaderText(e.target.value)}
            placeholder="e.g. PART I — OPENING"
            className="flex-1 rounded-md border border-white/[0.1] bg-[#111317] px-2 py-1 text-xs text-white focus:border-white/30 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-white"
          >
            Add
          </button>
        </form>
      )}

      {/* Cue List */}
      <div
        className="flex-1 overflow-y-auto p-1.5 flex flex-col gap-0.5"
        onDragOver={(e) => {
          if (dragIndex === null) return;
          e.preventDefault();
          if (e.target === e.currentTarget && dragIndex < rundown.length - 1) {
            setDropTargetIndex(rundown.length);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          commitDrop(dropTargetIndex);
        }}
      >
        {rundown.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-5 text-center text-zinc-500">
            <p className="text-xs font-medium text-zinc-400">No cues in rundown</p>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              Import media in the Media Bin and click <strong className="text-zinc-300">+</strong> to sequence your event.
            </p>
          </div>
        ) : (
          <>
            {rundown.map((cue, idx) => {
              const isDraggedItem = dragIndex === idx;

              if (cue.kind === 'header') {
                return (
                  <React.Fragment key={cue.id}>
                    {renderDropSlot(idx)}
                    <div
                      {...makeRowDragHandlers(idx)}
                      className={`group ${idx > 0 ? 'mt-2' : ''} flex items-center justify-between gap-2 rounded-md border border-sky-400/30 border-l-[3px] border-l-sky-400 bg-sky-500/[0.13] px-2 py-1.5 transition-all duration-150 ${
                        isDraggedItem ? 'opacity-40 scale-[0.98]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <GripVertical className="h-3.5 w-3.5 shrink-0 text-sky-300/70 cursor-grab" />
                        <Heading className="h-3 w-3 shrink-0 text-sky-300" />
                        {editingId === cue.id ? (
                          <input
                            autoFocus
                            value={cue.label}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateCue(cue.id, { label: e.target.value })}
                            onBlur={() => setEditingId(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Escape') setEditingId(null);
                            }}
                            className="w-full rounded bg-[#0a0b0d] px-1.5 py-0.5 text-[11px] font-bold tracking-[0.1em] text-white uppercase border border-sky-400/50 focus:outline-none"
                          />
                        ) : (
                          <span
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setEditingId(cue.id);
                            }}
                            title="Double-click to rename section"
                            className="truncate text-[11px] font-bold tracking-[0.12em] text-sky-50 uppercase cursor-text"
                          >
                            {cue.label}
                          </span>
                        )}
                        <div className="h-px flex-1 bg-sky-400/25 min-w-[12px]" />
                      </div>
                      <button
                        onClick={() => removeCue(cue.id)}
                        className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-sky-300/70 hover:text-white transition"
                        title="Delete section"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </React.Fragment>
                );
              }

              mediaCounter += 1;
              const media = mediaBin.find((m) => m.id === cue.mediaId);
              const isLive = program.cueId === cue.id;
              const isPreview = preview.cueId === cue.id;

              return (
                <React.Fragment key={cue.id}>
                  {renderDropSlot(idx)}
                  <div
                    {...makeRowDragHandlers(idx)}
                    onClick={() => loadPreviewFromCue(cue.id)}
                    onDoubleClick={() => onTakeCue(cue.id)}
                    className={`group relative flex items-center gap-2 rounded-md border px-2 py-2 transition-all duration-150 cursor-pointer ${
                      isDraggedItem
                        ? 'opacity-40 scale-[0.98] border-white/20 bg-white/[0.04]'
                        : isLive
                          ? 'border-red-500/40 bg-white/[0.06]'
                          : isPreview
                            ? 'border-emerald-500/40 bg-white/[0.04]'
                            : 'border-transparent bg-transparent hover:border-white/[0.07] hover:bg-white/[0.03]'
                    }`}
                  >
                {/* Left Tally Bar */}
                <span
                  className={`absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full ${
                    isLive ? 'bg-red-500' : isPreview ? 'bg-emerald-500' : 'bg-transparent'
                  }`}
                />

                <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-600 cursor-grab" />

                <span className="w-4 shrink-0 font-mono text-[10px] text-zinc-500 tabular-nums">
                  {String(mediaCounter).padStart(2, '0')}
                </span>

                {media?.type === 'ppt' ? (
                  <Presentation className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : media?.type === 'pdf' ? (
                  <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : media?.type === 'slideshow' ? (
                  <Images className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : media?.type === 'image' ? (
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : media?.type === 'window-capture' ? (
                  <AppWindow className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : media?.type === 'web-url' ? (
                  <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : media?.type === 'webcam' ? (
                  <Camera className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : (
                  <Film className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                )}

                <div className="min-w-0 flex-1">
                  {editingId === cue.id ? (
                    <input
                      autoFocus
                      value={cue.label}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateCue(cue.id, { label: e.target.value })}
                      onBlur={() => setEditingId(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingId(null);
                      }}
                      className="w-full rounded bg-[#0a0b0d] px-1.5 py-0.5 text-xs text-white border border-white/30 focus:outline-none"
                    />
                  ) : (
                    <div
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingId(cue.id);
                      }}
                      className="truncate text-xs font-medium text-zinc-100"
                      title="Click to Preview · Double-click row to Fade Live · Double-click title to rename"
                    >
                      {cue.label}
                    </div>
                  )}

                  <div className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap overflow-hidden text-[10px] text-zinc-500">
                    <span className="shrink-0 uppercase">
                      {media?.type === 'ppt'
                        ? 'PPT'
                        : media?.type === 'pdf'
                          ? 'PDF'
                          : media?.type === 'slideshow'
                            ? 'DECK'
                            : media?.type === 'image'
                              ? 'IMG'
                              : media?.type === 'window-capture'
                                ? 'WIN'
                                : media?.type === 'web-url'
                                  ? 'WEB'
                                  : media?.type === 'webcam'
                                    ? 'CAM'
                                    : 'AVP'}
                    </span>
                    {(media?.type === 'ppt' || media?.type === 'pdf' || media?.type === 'slideshow') &&
                    media.slideCount ? (
                      <span className="shrink-0 whitespace-nowrap">
                        · {media.slideCount} {media.type === 'pdf' ? 'pg' : 'sl'}
                      </span>
                    ) : null}
                    {media?.type === 'ppt' && media.pptMode === 'live' && (
                      <span className="shrink-0 rounded bg-white/[0.08] px-1 text-zinc-300">LIVE</span>
                    )}
                    {media?.type === 'video' &&
                      (cue.trimStartSec !== undefined || cue.trimEndSec !== undefined) &&
                      (() => {
                        const trim = normalizeTrimRange(cue.trimStartSec, cue.trimEndSec, media.duration);
                        return trim.isTrimmed ? (
                          <span className="shrink-0 whitespace-nowrap font-mono text-zinc-400">
                            · {formatTimecode(trim.startSec)}–{formatTimecode(trim.endSec ?? media.duration ?? 0)}
                          </span>
                        ) : null;
                      })()}
                    {cue.loop && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-zinc-400">
                        <Repeat className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Status / Quick Take */}
                <div className="flex items-center gap-1 shrink-0">
                  {isLive && (
                    <span className="flex items-center gap-1 rounded bg-red-600/20 border border-red-500/40 px-1.5 py-0.5 text-[9px] font-bold text-red-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                      LIVE
                    </span>
                  )}
                  {isPreview && !isLive && (
                    <span className="flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      PRV
                    </span>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onTakeCue(cue.id);
                    }}
                    className="hidden group-hover:inline-flex rounded p-1 text-zinc-400 hover:bg-white/[0.1] hover:text-white transition"
                    title="Fade Live Immediately"
                  >
                    <Play className="h-3 w-3 fill-current" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCue(cue.id);
                    }}
                    className="hidden group-hover:inline-flex rounded p-1 text-zinc-500 hover:text-red-400 transition"
                    title="Remove from Rundown"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                  </div>
                </React.Fragment>
              );
            })}
            {renderDropSlot(rundown.length)}
          </>
        )}
      </div>
    </div>
  );
};
