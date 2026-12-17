import React, { useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  FileText,
  Film,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  Images,
  Loader2,
  Plus,
  Presentation,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';
import { formatTimecode } from '../../shared/mapping';
import type { MediaType } from '../../shared/types';

interface MediaBinPanelProps {
  onImportClick: () => void;
  onCreateSlideshowClick: () => void;
  onOpenWindowPicker: () => void;
  onOpenWebUrlModal: () => void;
  onDropFiles: (paths: string[]) => void;
  onInstantCut: (mediaId: string) => void;
}

function MediaIcon({ type }: { type: MediaType }) {
  switch (type) {
    case 'ppt':
      return <Presentation className="h-4 w-4 shrink-0 text-amber-400" />;
    case 'pdf':
      return <FileText className="h-4 w-4 shrink-0 text-rose-400" />;
    case 'image':
      return <ImageIcon className="h-4 w-4 shrink-0 text-violet-400" />;
    case 'slideshow':
      return <Images className="h-4 w-4 shrink-0 text-violet-300" />;
    case 'window-capture':
      return <AppWindow className="h-4 w-4 shrink-0 text-cyan-400" />;
    case 'web-url':
      return <Globe className="h-4 w-4 shrink-0 text-cyan-300" />;
    case 'video':
    default:
      return <Film className="h-4 w-4 shrink-0 text-sky-400" />;
  }
}

export const MediaBinPanel: React.FC<MediaBinPanelProps> = ({
  onImportClick,
  onCreateSlideshowClick,
  onOpenWindowPicker,
  onOpenWebUrlModal,
  onDropFiles,
  onInstantCut,
}) => {
  const mediaBin = useSwitcherStore((s) => s.mediaBin);
  const preview = useSwitcherStore((s) => s.preview);
  const program = useSwitcherStore((s) => s.program);

  const loadPreviewFromMedia = useSwitcherStore((s) => s.loadPreviewFromMedia);
  const addCueFromMedia = useSwitcherStore((s) => s.addCueFromMedia);
  const removeMediaItem = useSwitcherStore((s) => s.removeMediaItem);
  const showToast = useSwitcherStore((s) => s.showToast);

  const [filter, setFilter] = useState<'all' | 'video' | 'ppt' | 'pdf' | 'img' | 'web'>('all');
  const [draggingOver, setDraggingOver] = useState(false);

  const filtered = mediaBin.filter((m) => {
    if (filter === 'all') return true;
    if (filter === 'img') return m.type === 'image' || m.type === 'slideshow';
    if (filter === 'web') return m.type === 'window-capture' || m.type === 'web-url';
    return m.type === filter;
  });

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingOver(false);
    const files = Array.from(e.dataTransfer.files);
    const paths = files
      .map((f) => window.stageDesk?.getPathForFile?.(f) || '')
      .filter((p) => Boolean(p));
    if (paths.length > 0) {
      onDropFiles(paths);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={() => setDraggingOver(false)}
      onDrop={handleDrop}
      className={`flex h-full flex-col overflow-hidden rounded-lg border transition ${
        draggingOver
          ? 'border-emerald-400 bg-emerald-950/30 ring-2 ring-emerald-400/40'
          : 'border-zinc-800 bg-zinc-900/80'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col gap-1.5 border-b border-zinc-800 px-3 py-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold tracking-wider text-zinc-200 uppercase">Media Bin</h2>
            <p className="text-[10px] text-zinc-500">AVP, PPT, PDF, Images &amp; Browser</p>
          </div>
          <button
            onClick={onImportClick}
            className="flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
        </div>

        {/* Phase 2/3 Quick Live Input Creators */}
        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={onOpenWindowPicker}
            className="flex items-center justify-center gap-1 rounded border border-cyan-500/35 bg-cyan-950/40 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-600/30"
            title="Capture live Google Chrome or any open app window"
          >
            <AppWindow className="h-3 w-3" />
            <span>+ Chrome</span>
          </button>
          <button
            onClick={onOpenWebUrlModal}
            className="flex items-center justify-center gap-1 rounded border border-cyan-500/30 bg-zinc-950 py-1 text-[10px] font-semibold text-cyan-300 hover:bg-zinc-800"
            title="Add a Built-in Web URL cue (Wheel of Names, Canva, Slido)"
          >
            <Globe className="h-3 w-3" />
            <span>+ Web URL</span>
          </button>
          <button
            onClick={onCreateSlideshowClick}
            className="flex items-center justify-center gap-1 rounded border border-zinc-800 bg-zinc-950 py-1 text-[10px] font-semibold text-violet-300 hover:bg-zinc-800"
            title="Bundle multiple images into a slideshow deck"
          >
            <Images className="h-3 w-3" />
            <span>+ Deck</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-6 gap-0.5 border-b border-zinc-800 bg-zinc-950/60 px-1.5 py-1 text-[10px]">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'video', label: 'AVP' },
            { id: 'ppt', label: 'PPT' },
            { id: 'pdf', label: 'PDF' },
            { id: 'img', label: 'IMG' },
            { id: 'web', label: 'WEB' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`rounded py-1 font-semibold transition ${
              filter === tab.id ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Media List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 p-4 text-center text-zinc-500">
            <Upload className="h-7 w-7 mb-2 opacity-40" />
            <p className="text-xs font-medium text-zinc-400">Drag &amp; drop media here</p>
            <p className="mt-1 text-[10px] text-zinc-500">
              .mp4, .pptx, .pdf, .png/.jpg, .mp3 — or click <strong>+ Chrome</strong> / <strong>+ Web URL</strong> above
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isPreview = preview.mediaId === item.id;
            const isLive = program.mediaId === item.id;

            return (
              <div
                key={item.id}
                onClick={() => loadPreviewFromMedia(item.id)}
                className={`group flex items-center gap-2 rounded-md border px-2 py-2 transition cursor-pointer ${
                  isLive
                    ? 'border-red-500/70 bg-red-950/30'
                    : isPreview
                      ? 'border-emerald-500/60 bg-emerald-950/25'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700 hover:bg-zinc-900'
                }`}
              >
                <MediaIcon type={item.type} />

                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-zinc-100" title={item.filePath}>
                    {item.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                    {item.type === 'video' && (
                      <span>{item.duration ? formatTimecode(item.duration) : 'AVP Video'}</span>
                    )}
                    {item.type === 'image' && <span>Still Graphic</span>}
                    {item.type === 'window-capture' && (
                      <span className="truncate text-cyan-400">Live Window Capture</span>
                    )}
                    {item.type === 'web-url' && (
                      <span className="truncate text-cyan-300">{item.webUrl?.replace(/^https?:\/\//i, '')}</span>
                    )}
                    {(item.type === 'ppt' || item.type === 'pdf') && item.exportStatus === 'exporting' && (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        Rendering {item.exportProgress?.current ?? 0}/{item.exportProgress?.total ?? '?'}
                      </span>
                    )}
                    {(item.type === 'ppt' || item.type === 'pdf' || item.type === 'slideshow') &&
                      item.exportStatus === 'ready' && (
                        <span>
                          {item.slideCount} {item.type === 'pdf' ? 'pages' : 'slides'} • #{item.lastSlideIndex ?? 1}
                        </span>
                      )}
                    {(item.missing || item.warning || item.exportStatus === 'error') && (
                      <span
                        className="inline-flex items-center gap-0.5 text-amber-400"
                        title={item.missing ? 'File missing from disk' : item.warning || item.exportError}
                      >
                        <AlertTriangle className="h-2.5 w-2.5" />
                        {item.missing ? 'Missing' : 'Check'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Quick Action Buttons */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addCueFromMedia(item.id);
                      showToast(`Added "${item.name}" to Event Rundown`, 'success');
                    }}
                    className="rounded bg-zinc-800 p-1 text-zinc-200 hover:bg-emerald-600 hover:text-white"
                    title="Add to Event Rundown"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onInstantCut(item.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded bg-zinc-800 p-1 text-amber-300 hover:bg-red-600 hover:text-white"
                    title="Emergency Instant Cut to Program"
                  >
                    <Zap className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMediaItem(item.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-zinc-500 hover:text-red-400"
                    title="Remove from Media Bin"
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
