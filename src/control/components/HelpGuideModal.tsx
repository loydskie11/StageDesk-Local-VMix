import React from 'react';
import { HelpCircle, Keyboard, PlayCircle, X } from 'lucide-react';

interface HelpGuideModalProps {
  open: boolean;
  onClose: () => void;
  onStartTour: () => void;
}

const SHORTCUTS: Array<{ keys: string; desc: string }> = [
  { keys: 'Enter / F1', desc: 'Instant CUT Preview to Program' },
  { keys: 'Space / F2', desc: 'Smooth FADE Preview to Program' },
  { keys: '← / → (or PgUp/PgDn)', desc: 'Previous / Next Slide in target deck' },
  { keys: 'F11', desc: 'Toggle Standby Motion Backdrop' },
  { keys: 'F12', desc: 'Toggle Fade to Black (FTB)' },
  { keys: 'Esc (Live Screen)', desc: 'Emergency close Output window' },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({ open, onClose, onStartTour }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex w-full max-w-xl flex-col overflow-hidden rounded-xl border border-white/[0.12] bg-[#111317] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#13161b] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-zinc-300" />
            <div>
              <h3 className="text-sm font-semibold text-white">StageDesk Quick Guide &amp; Shortcuts</h3>
              <p className="text-[11px] text-zinc-500">
                Fast operator reference &amp; replayable walkthrough.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* 3-Step Pre-Show Checklist */}
          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3.5">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              30-Second Pre-Show Setup
            </div>
            <ol className="space-y-1.5 text-xs text-zinc-300">
              <li>
                <span className="mr-1.5 font-mono text-zinc-400">01.</span>
                Connect your HDMI LED wall or projector in <strong>Extend</strong> display mode (click <strong>Extend</strong> in top bar if in Duplicate).
              </li>
              <li>
                <span className="mr-1.5 font-mono text-zinc-400">02.</span>
                Import AVPs, PPTs, PDFs, Chrome windows, or a Webcam in <strong>Media Bin</strong> and queue them into <strong>Rundown</strong>.
              </li>
              <li>
                <span className="mr-1.5 font-mono text-zinc-400">03.</span>
                Click <strong>Test Win</strong> to rehearse on one laptop, or select <strong>Display 2</strong> and hit <strong>Go Live</strong>.
              </li>
            </ol>
          </div>

          {/* Keyboard Shortcuts */}
          <div className="rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              <Keyboard className="h-3.5 w-3.5" />
              <span>Keyboard Shortcuts</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-3 rounded bg-white/[0.02] px-2.5 py-1.5 text-xs">
                  <span className="text-zinc-300">{s.desc}</span>
                  <kbd className="shrink-0 rounded border border-white/[0.12] bg-[#191c22] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-100">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.06] bg-[#13161b] px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-md border border-white/[0.08] bg-[#191c22] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
          >
            Close
          </button>
          <button
            onClick={() => {
              onClose();
              onStartTour();
            }}
            className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white transition"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            <span>Start Interactive Tour</span>
          </button>
        </div>
      </div>
    </div>
  );
};
