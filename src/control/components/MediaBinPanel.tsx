import React, { useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Camera,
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
  onOpenWebcamPicker: () => void;
  onOpenWebUrlModal: () => void;
  onDropFiles: (paths: string[]) => void;
  onInstantCut: (mediaId: string) => void;
}

function MediaIcon({ type }: { type: MediaType }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-zinc-400';
  switch (type) {
    case 'ppt':
      return <Presentation className={cls} />;
    case 'pdf':
      return <FileText className={cls} />;
    case 'image':
      return <ImageIcon className={cls} />;
    case 'slideshow':
      return <Images className={cls} />;
    case 'window-capture':
      return <AppWindow className={cls} />;
    case 'web-url':
      return <Globe className={cls} />;
    case 'webcam':
      return <Camera className={cls} />;
    case 'video':
    default:
      return <Film className={cls} />;
  }
}

export const MediaBinPanel: React.FC<MediaBinPanelProps> = ({
  onImportClick,
  onCreateSlideshowClick,
  onOpenWindowPicker,
  onOpenWebcamPicker,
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
    if (filter === 'web') return m.type === 'window-capture' || m.type === 'web-url' || m.type === 'webcam';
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
      data-tour="media-bin"
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={() => setDraggingOver(false)}
      onDrop={handleDrop}
      className={`flex h-full flex-col overflow-hidden rounded-lg border transition ${
        draggingOver
          ? 'border-white/35 bg-white/[0.04]'
          : 'border-white/[0.08] bg-[#111317]'
      }`}
    >
      {/* Clean Single-Line Header */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#13161b] px-3">
        <h2 className="whitespace-nowrap text-[11px] font-bold tracking-[0.12em] text-zinc-300 uppercase">
          Media Bin
        </h2>
        <button
          onClick={onImportClick}
          className="flex h-6 items-center gap-1 whitespace-nowrap rounded-md bg-zinc-100 px-2.5 text-[11px] font-semibold text-zinc-950 hover:bg-white transition"
        >
          <FolderPlus className="h-3 w-3" />
          <span>Import</span>
        </button>
      </div>

      {/* Quick Source Creators */}
      <div className="grid grid-cols-4 gap-1 border-b border-white/[0.06] bg-[#0e1014] px-2 py-1.5">
        <button
          onClick={onOpenWindowPicker}
          className="flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-white/[0.07] bg-[#181b21] px-1 text-[10px] font-medium text-zinc-300 hover:bg-[#22262e] hover:text-white transition"
          title="Capture live Google Chrome or any open app window"
        >
          <AppWindow className="h-3 w-3 shrink-0 text-zinc-400" />
          <span>Chrome</span>
        </button>
        <button
          onClick={onOpenWebcamPicker}
          className="flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-white/[0.07] bg-[#181b21] px-1 text-[10px] font-medium text-zinc-300 hover:bg-[#22262e] hover:text-white transition"
          title="Connect 1-input Webcam or Capture Card"
        >
          <Camera className="h-3 w-3 shrink-0 text-zinc-400" />
          <span>Cam</span>
        </button>
        <button
          onClick={onOpenWebUrlModal}
          className="flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-white/[0.07] bg-[#181b21] px-1 text-[10px] font-medium text-zinc-300 hover:bg-[#22262e] hover:text-white transition"
          title="Add a Built-in Web URL cue"
        >
          <Globe className="h-3 w-3 shrink-0 text-zinc-400" />
          <span>URL</span>
        </button>
        <button
          onClick={onCreateSlideshowClick}
          className="flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-white/[0.07] bg-[#181b21] px-1 text-[10px] font-medium text-zinc-300 hover:bg-[#22262e] hover:text-white transition"
          title="Bundle multiple images into a slideshow deck"
        >
          <Images className="h-3 w-3 shrink-0 text-zinc-400" />
          <span>Deck</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-6 gap-0.5 border-b border-white/[0.06] bg-[#0a0b0d] px-1.5 py-1 text-[10px]">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'video', label: 'AVP' },
            { id: 'ppt', label: 'PPT' },
            { id: 'pdf', label: 'PDF' },
            { id: 'img', label: 'IMG' },
            { id: 'web', label: 'LIVE' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`rounded py-1 font-medium transition ${
              filter === tab.id ? 'bg-white/[0.12] text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Media List */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-md border border-dashed border-white/[0.08] p-4 text-center text-zinc-500">
            <Upload className="h-6 w-6 mb-2 opacity-35" />
            <p className="text-xs font-medium text-zinc-400">Drop media files here</p>
            <p className="mt-1 text-[10px] text-zinc-500">
              .mp4, .pptx, .pdf, .png/.jpg, .mp3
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
                className={`group relative flex items-center gap-2 rounded-md border px-2 py-1.5 transition cursor-pointer ${
                  isLive
                    ? 'border-red-500/35 bg-white/[0.06]'
                    : isPreview
                      ? 'border-emerald-500/35 bg-white/[0.04]'
                      : 'border-transparent hover:border-white/[0.07] hover:bg-white/[0.03]'
                }`}
              >
                <MediaIcon type={item.type} />

                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-zinc-200" title={item.filePath}>
                    {item.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                    {item.type === 'video' && (
                      <span className="font-mono">{item.duration ? formatTimecode(item.duration) : 'AVP'}</span>
                    )}
                    {item.type === 'image' && <span>Image</span>}
                    {item.type === 'window-capture' && <span className="truncate">Live Window</span>}
                    {item.type === 'webcam' && (
                      <span className="truncate">{item.webcamLabel || 'Live Camera'}</span>
                    )}
                    {item.type === 'web-url' && (
                      <span className="truncate">{item.webUrl?.replace(/^https?:\/\//i, '')}</span>
                    )}
                    {(item.type === 'ppt' || item.type === 'pdf') && item.exportStatus === 'exporting' && (
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        {item.exportProgress?.current ?? 0}/{item.exportProgress?.total ?? '?'}
                      </span>
                    )}
                    {(item.type === 'ppt' || item.type === 'pdf' || item.type === 'slideshow') &&
                      item.exportStatus === 'ready' && (
                        <span className="font-mono">
                          {item.slideCount} {item.type === 'pdf' ? 'pg' : 'sl'}
                        </span>
                      )}
                    {(item.missing || item.warning || item.exportStatus === 'error') && (
                      <span
                        className="inline-flex items-center gap-0.5 text-amber-400"
                        title={item.missing ? 'File missing from disk' : item.warning || item.exportError}
                      >
                        <AlertTriangle className="h-2.5 w-2.5" />
                        {item.missing ? 'Missing' : 'Warn'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Quick Action Buttons */}
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addCueFromMedia(item.id);
                      showToast(`Added "${item.name}" to Rundown`, 'success');
                    }}
                    className="rounded p-1 text-zinc-400 hover:bg-white/[0.1] hover:text-white transition"
                    title="Add to Rundown"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onInstantCut(item.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-zinc-400 hover:bg-red-600/80 hover:text-white transition"
                    title="Instant Cut to Program"
                  >
                    <Zap className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMediaItem(item.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-zinc-500 hover:text-red-400 transition"
                    title="Remove"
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
