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
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-white/[0.12] bg-[#111317] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#13161b] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-white">Add Built-in Web URL Input</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Cue Title</label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Raffle Wheel / Canva Live / Slido Q&A"
              className="w-full rounded-md border border-white/[0.1] bg-[#0a0b0d] px-3 py-2 text-xs text-white focus:border-white/30 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Website URL</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://wheelofnames.com"
              className="w-full rounded-md border border-white/[0.1] bg-[#0a0b0d] px-3 py-2 font-mono text-xs text-white focus:border-white/30 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] text-zinc-500">Quick Presets:</span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setName(ex.label);
                    setUrl(ex.url);
                  }}
                  className="rounded-md border border-white/[0.07] bg-[#181b21] px-2.5 py-1 text-[11px] text-zinc-300 hover:border-white/25 hover:text-white"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/[0.08] bg-[#191c22] px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-[#242832]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!url.trim()}
              className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-35"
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
