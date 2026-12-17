import React, { useState } from 'react';
import { Globe, Plus, X } from 'lucide-react';

interface WebUrlModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (name: string, url: string) => void;
}

const QUICK_EXAMPLES = [
  { label: 'Wheel of Names', url: 'https://wheelofnames.com' },
  { label: 'Kahoot', url: 'https://kahoot.it' },
  { label: 'Slido', url: 'https://www.slido.com' },
  { label: 'YouTube', url: 'https://www.youtube.com' },
];

export const WebUrlModal: React.FC<WebUrlModalProps> = ({ open, onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    onAdd(name.trim() || url.trim().replace(/^https?:\/\//i, ''), url.trim());
    setName('');
    setUrl('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Add Built-in Web URL Input</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">Cue Title</label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Raffle Wheel / Canva Live / Slido Q&A"
              className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-300">Website URL</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://wheelofnames.com"
              className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] text-zinc-400">Quick Event Presets:</span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setName(ex.label);
                    setUrl(ex.url);
                  }}
                  className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-cyan-500/60 hover:text-white"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-zinc-800 bg-zinc-950/70 p-2.5 text-[11px] text-zinc-400">
            <strong className="text-zinc-200">Tip:</strong> For pages where you need to click buttons live (like spinning a
            raffle wheel), use the <strong>Interactive Capture Window</strong> button inside Deck Control — or use{' '}
            <strong>+ Win</strong> to capture your real Google Chrome window directly!
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-zinc-700 bg-zinc-800 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!url.trim()}
              className="flex items-center gap-1.5 rounded bg-cyan-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Web Cue</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
