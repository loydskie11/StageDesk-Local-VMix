import React, { useCallback, useEffect, useState } from 'react';
import { AppWindow, Globe, Loader2, RefreshCw, X } from 'lucide-react';
import type { CapturableWindowInfo } from '../../shared/types';

interface WindowPickerModalProps {
  open: boolean;
  title?: string;
  onClose: () => void;
  onSelect: (win: CapturableWindowInfo, hideChromeBar: boolean) => void;
}

export const WindowPickerModal: React.FC<WindowPickerModalProps> = ({
  open,
  title = 'Capture Live Window (Google Chrome / App)',
  onClose,
  onSelect,
}) => {
  const [windows, setWindows] = useState<CapturableWindowInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [hideChromeBar, setHideChromeBar] = useState(true);

  const loadWindows = useCallback(async () => {
    setLoading(true);
    try {
      const list = await window.stageDesk.listCapturableWindows();
      setWindows(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadWindows();
    }
  }, [open, loadWindows]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/[0.12] bg-[#111317] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#13161b] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <AppWindow className="h-4 w-4 text-zinc-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <p className="text-[11px] text-zinc-500">
                Keep the chosen Chrome/App window open (not minimized) behind StageDesk so it streams live to Display 2.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void loadWindows()}
              disabled={loading}
              className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#191c22] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-[#242832] disabled:opacity-40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Chrome Tab-Bar Crop Option */}
        <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#0c0d10] px-5 py-2.5 text-xs">
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={hideChromeBar}
              onChange={(e) => setHideChromeBar(e.target.checked)}
              className="accent-zinc-200"
            />
            <span>Auto-crop top 11% for browsers (hides Google Chrome tabs &amp; address bar on LED wall)</span>
          </label>
          <span className="text-[11px] text-zinc-500">Adjustable anytime in Deck Control</span>
        </div>

        {/* Window Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-300" />
              <span className="text-xs">Scanning open windows...</span>
            </div>
          ) : windows.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-zinc-500">
              <AppWindow className="h-7 w-7 opacity-35" />
              <p className="text-xs font-medium text-zinc-400">No capturable windows found</p>
              <p className="text-[11px]">Open Google Chrome (un-minimized) and click Refresh.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {windows.map((win) => (
                <button
                  key={win.id}
                  onClick={() => onSelect(win, win.isBrowser && hideChromeBar)}
                  className="group flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#0c0d10] text-left transition hover:border-white/35"
                >
                  <div className="relative aspect-video w-full bg-black overflow-hidden">
                    <img
                      src={win.thumbnailDataUrl}
                      alt={win.name}
                      className="h-full w-full object-contain"
                    />
                    {win.isBrowser && (
                      <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-black/80 border border-white/15 px-1.5 py-0.5 text-[9px] font-semibold text-zinc-200">
                        <Globe className="h-2.5 w-2.5" />
                        BROWSER
                      </span>
                    )}
                  </div>
                  <div className="truncate px-2.5 py-2 text-xs font-medium text-zinc-300 group-hover:text-white">
                    {win.name}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
