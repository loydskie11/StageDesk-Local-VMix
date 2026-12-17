import React, { useState } from 'react';
import {
  AppWindow,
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
  Radio,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';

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

  let mediaCounter = 0;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/80">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <div>
          <h2 className="text-xs font-bold tracking-wider text-zinc-200 uppercase">Event Rundown</h2>
          <p className="text-[10px] text-zinc-500">Ordered program flow</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setAddingHeader((v) => !v)}
            className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
            title="Add Section Header (e.g. PART II: AWARDING)"
          >
            <Heading className="h-3 w-3" />
            <span>Section</span>
          </button>
          <button
            onClick={() => cueNextInRundown()}
            disabled={rundown.every((c) => c.kind !== 'media')}
            className="flex items-center gap-1 rounded bg-emerald-600/25 border border-emerald-500/40 px-2 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-600/35 disabled:opacity-40"
            title="Load Next Cue to Preview"
          >
            <span>Cue Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Add Header Form */}
      {addingHeader && (
        <form onSubmit={handleAddHeader} className="flex items-center gap-1.5 border-b border-zinc-800 bg-zinc-950 p-2">
          <input
            type="text"
            autoFocus
            value={headerText}
            onChange={(e) => setHeaderText(e.target.value)}
            placeholder="e.g. PART I — OPENING CEREMONY"
            className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Add
          </button>
        </form>
      )}

      {/* Cue List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {rundown.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center text-zinc-500">
            <p className="text-xs font-medium text-zinc-400">Rundown is empty</p>
            <p className="mt-1 text-[11px]">
              Import AVPs and PPTs in the Media Bin on the right, then click <strong className="text-zinc-300">+</strong>{' '}
              to build your event order.
            </p>
          </div>
        ) : (
          rundown.map((cue, idx) => {
            if (cue.kind === 'header') {
              return (
                <div
                  key={cue.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      reorderCue(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  className="group flex items-center justify-between gap-2 rounded bg-zinc-950/90 px-2 py-1.5 border border-zinc-800/80"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-600 cursor-grab" />
                    <span className="truncate text-[11px] font-bold tracking-wider text-amber-400 uppercase">
                      {cue.label}
                    </span>
                  </div>
                  <button
                    onClick={() => removeCue(cue.id)}
                    className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            }

            mediaCounter += 1;
            const media = mediaBin.find((m) => m.id === cue.mediaId);
            const isLive = program.cueId === cue.id;
            const isPreview = preview.cueId === cue.id;

            return (
              <div
                key={cue.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== idx) {
                    reorderCue(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
                onClick={() => loadPreviewFromCue(cue.id)}
                onDoubleClick={() => onTakeCue(cue.id)}
                className={`group flex items-center gap-2 rounded-md border px-2 py-2 transition cursor-pointer ${
                  isLive
                    ? 'border-red-500/80 bg-red-950/35'
                    : isPreview
                      ? 'border-emerald-500/70 bg-emerald-950/30'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-600 cursor-grab" />

                <span className="w-5 shrink-0 font-mono text-[10px] font-bold text-zinc-500">
                  {String(mediaCounter).padStart(2, '0')}
                </span>

                {media?.type === 'ppt' ? (
                  <Presentation className="h-4 w-4 shrink-0 text-amber-400" />
                ) : media?.type === 'pdf' ? (
                  <FileText className="h-4 w-4 shrink-0 text-rose-400" />
                ) : media?.type === 'slideshow' ? (
                  <Images className="h-4 w-4 shrink-0 text-violet-300" />
                ) : media?.type === 'image' ? (
                  <ImageIcon className="h-4 w-4 shrink-0 text-violet-400" />
                ) : media?.type === 'window-capture' ? (
                  <AppWindow className="h-4 w-4 shrink-0 text-cyan-400" />
                ) : media?.type === 'web-url' ? (
                  <Globe className="h-4 w-4 shrink-0 text-cyan-300" />
                ) : (
                  <Film className="h-4 w-4 shrink-0 text-sky-400" />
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
                      className="w-full rounded bg-zinc-900 px-1.5 py-0.5 text-xs text-white border border-emerald-500 focus:outline-none"
                    />
                  ) : (
                    <div
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingId(cue.id);
                      }}
                      className="truncate text-xs font-semibold text-zinc-100"
                      title="Click to Preview • Double-click row to Fade Live • Double-click title to rename"
                    >
                      {cue.label}
                    </div>
                  )}

                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                    <span className="uppercase">
                      {media?.type === 'ppt'
                        ? 'PPT'
                        : media?.type === 'pdf'
                          ? 'PDF'
                          : media?.type === 'slideshow'
                            ? 'DECK'
                            : media?.type === 'image'
                              ? 'IMG'
                              : media?.type === 'window-capture'
                                ? 'CHROME / WIN'
                                : media?.type === 'web-url'
                                  ? 'WEB URL'
                                  : 'AVP'}
                    </span>
                    {(media?.type === 'ppt' || media?.type === 'pdf' || media?.type === 'slideshow') &&
                    media.slideCount ? (
                      <span>
                        • {media.slideCount} {media.type === 'pdf' ? 'pages' : 'slides'}
                      </span>
                    ) : null}
                    {media?.type === 'ppt' && media.pptMode === 'live' && (
                      <span className="rounded bg-amber-500/20 px-1 text-amber-300 font-semibold">LIVE PPT</span>
                    )}
                    {cue.loop && (
                      <span className="inline-flex items-center gap-0.5 text-sky-400">
                        <Repeat className="h-2.5 w-2.5" /> Loop
                      </span>
                    )}
                    {cue.endAction === 'ftb' && <span className="text-red-400">End→FTB</span>}
                    {cue.endAction === 'next' && <span className="text-emerald-400">End→Next</span>}
                  </div>
                </div>

                {/* Status / Quick Take */}
                <div className="flex items-center gap-1 shrink-0">
                  {isLive && (
                    <span className="flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      <Radio className="h-2.5 w-2.5" />
                      LIVE
                    </span>
                  )}
                  {isPreview && !isLive && (
                    <span className="rounded bg-emerald-500/25 border border-emerald-500/50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                      NEXT
                    </span>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onTakeCue(cue.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded bg-zinc-800 p-1 text-emerald-300 hover:bg-emerald-600 hover:text-white transition"
                    title="Fade This Cue Live Immediately"
                  >
                    <Play className="h-3 w-3 fill-current" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCue(cue.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-zinc-500 hover:text-red-400"
                    title="Remove from Rundown"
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
  );
};
