import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';

export const ONBOARDING_STORAGE_KEY = 'stagedesk.onboarding.v22.seen';

interface TourStep {
  selector: string | null;
  title: string;
  body: string;
  preferredSide?: 'left' | 'right' | 'bottom' | 'top';
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: null,
    title: 'Welcome to StageDesk',
    body: 'A fast, 100% local switcher for AVPs, PowerPoint, PDFs, Chrome windows, and Webcams — built so you never Alt-Tab in front of an audience.',
  },
  {
    selector: '[data-tour="media-bin"]',
    title: '1. Import Media & Live Inputs',
    body: 'Drop in videos, PowerPoint/Canva PDF decks, and images — or add Chrome window captures, Web URLs, Slideshows, and a Webcam.',
    preferredSide: 'left',
  },
  {
    selector: '[data-tour="rundown"]',
    title: '2. Build Your Event Rundown',
    body: 'Order cues by drag-and-drop, group parts with Section headers, or trim/slice video duration cleanly in the center inspector.',
    preferredSide: 'right',
  },
  {
    selector: '[data-tour="transition"]',
    title: '3. Preview Privately, Then Go Live',
    body: 'Check videos and slides on Preview first, pick a fade speed, then hit CUT (Enter) or FADE (Space) to switch Display 2. F12 triggers Fade to Black.',
    preferredSide: 'bottom',
  },
  {
    selector: '[data-tour="go-live"]',
    title: '4. Output to LED Wall or Test Window',
    body: 'Select Display 2 and click Go Live (or Test Win to rehearse on one laptop). Press Esc on the live output anytime to close it — and click Guide anytime to replay this tour.',
    preferredSide: 'bottom',
  },
];

interface OnboardingTourProps {
  open: boolean;
  onClose: () => void;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ open, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const current = TOUR_STEPS[stepIndex];
    const measure = () => {
      if (!current?.selector) {
        setRect(null);
        return;
      }
      const el = document.querySelector(current.selector);
      setRect(el ? el.getBoundingClientRect() : null);
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, stepIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        finishTour();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (!open) return null;

  const finishTour = () => {
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    onClose();
  };

  const step = TOUR_STEPS[stepIndex];
  const isWelcome = stepIndex === 0 || !rect;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Compute safe popover position clamped inside viewport
  const cardW = 340;
  const cardH = 210;
  const pad = 16;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  let cardTop = Math.max(pad, Math.round((vh - cardH) / 2));
  let cardLeft = Math.max(pad, Math.round((vw - cardW) / 2));

  if (!isWelcome && rect) {
    if (step.preferredSide === 'left') {
      cardLeft = rect.left - cardW - 18;
      cardTop = rect.top + 20;
    } else if (step.preferredSide === 'right') {
      cardLeft = rect.right + 18;
      cardTop = rect.top + 20;
    } else if (step.preferredSide === 'top') {
      cardLeft = rect.left + rect.width / 2 - cardW / 2;
      cardTop = rect.top - cardH - 18;
    } else {
      cardLeft = rect.left + rect.width / 2 - cardW / 2;
      cardTop = rect.bottom + 18;
    }
    cardLeft = Math.max(pad, Math.min(vw - cardW - pad, Math.round(cardLeft)));
    cardTop = Math.max(pad, Math.min(vh - cardH - pad, Math.round(cardTop)));
  }

  const cutPad = 5;
  const sx = rect ? Math.max(0, rect.left - cutPad) : 0;
  const sy = rect ? Math.max(0, rect.top - cutPad) : 0;
  const sw = rect ? rect.width + cutPad * 2 : 0;
  const sh = rect ? rect.height + cutPad * 2 : 0;

  return (
    <div className="fixed inset-0 z-50 select-none">
      {/* 4-Panel Spotlight Backdrop (or Full Dim for Welcome) */}
      {isWelcome ? (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-[2px]" onClick={finishTour} />
      ) : (
        <>
          <div className="absolute left-0 right-0 top-0 bg-black/72" style={{ height: sy }} />
          <div
            className="absolute left-0 right-0 bottom-0 bg-black/72"
            style={{ top: sy + sh }}
          />
          <div
            className="absolute left-0 bg-black/72"
            style={{ top: sy, width: sx, height: sh }}
          />
          <div
            className="absolute right-0 bg-black/72"
            style={{ top: sy, left: sx + sw, height: sh }}
          />

          {/* Crisp Spotlight Highlight Frame */}
          <div
            className="pointer-events-none fixed rounded-lg border-2 border-cyan-400/90 shadow-[0_0_24px_rgba(34,211,238,0.28)] transition-all duration-200"
            style={{ left: sx, top: sy, width: sw, height: sh }}
          />
        </>
      )}

      {/* Floating Guide Card */}
      <div
        className="fixed z-10 flex flex-col justify-between rounded-xl border border-white/[0.15] bg-[#12151b] p-4 shadow-2xl transition-all duration-200"
        style={{
          width: isWelcome ? 420 : cardW,
          left: isWelcome ? Math.max(pad, Math.round((vw - 420) / 2)) : cardLeft,
          top: cardTop,
        }}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              {isWelcome && (
                <img
                  src="./logo-mark.png"
                  alt="StageDesk"
                  className="h-5 w-5 rounded-[3px] object-cover"
                />
              )}
              <h3 className="text-sm font-semibold text-white">{step.title}</h3>
            </div>
            <button
              onClick={finishTour}
              className="rounded p-1 text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200"
              title="Skip tour"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">{step.body}</p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
          {isWelcome ? (
            <>
              <button
                onClick={finishTour}
                className="text-xs font-medium text-zinc-400 hover:text-zinc-200"
              >
                Skip
              </button>
              <button
                onClick={() => setStepIndex(1)}
                className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white transition"
              >
                <span>Start 20s Tour</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-zinc-500">
                  {stepIndex} / {TOUR_STEPS.length - 1}
                </span>
                <button
                  onClick={finishTour}
                  className="text-[11px] font-medium text-zinc-400 hover:text-zinc-200"
                >
                  Skip
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#191c22] px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-white"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back</span>
                </button>
                <button
                  onClick={() => (isLast ? finishTour() : setStepIndex((i) => i + 1))}
                  className="flex items-center gap-1 rounded-md bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-950 hover:bg-white transition"
                >
                  {isLast ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Done</span>
                    </>
                  ) : (
                    <>
                      <span>Next</span>
                      <ArrowRight className="h-3 w-3" />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
