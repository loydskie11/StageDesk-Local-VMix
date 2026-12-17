import React from 'react';
import { Grid, Monitor, X } from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';
import { clampCustomRect, LED_PRESETS } from '../../shared/mapping';
import type { ScaleMode } from '../../shared/types';

interface LedMappingModalProps {
  open: boolean;
  onClose: () => void;
  onSyncOutput: () => void;
}

export const LedMappingModal: React.FC<LedMappingModalProps> = ({ open, onClose, onSyncOutput }) => {
  const outputConfig = useSwitcherStore((s) => s.outputConfig);
  const displays = useSwitcherStore((s) => s.displays);
  const setOutputConfig = useSwitcherStore((s) => s.setOutputConfig);

  if (!open) return null;

  const targetDisplay =
    displays.find((d) => d.id === outputConfig.targetDisplayId) ?? displays[0] ?? {
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      label: 'Display (1920×1080)',
    };

  const dispW = Math.max(640, targetDisplay.bounds.width);
  const dispH = Math.max(360, targetDisplay.bounds.height);
  const rect = clampCustomRect(outputConfig.customRect, { width: dispW, height: dispH });

  const updateAndSync = (partial: Parameters<typeof setOutputConfig>[0]) => {
    setOutputConfig(partial);
    onSyncOutput();
  };

  const updateRectField = (field: 'x' | 'y' | 'width' | 'height', value: number) => {
    const next = clampCustomRect({ ...outputConfig.customRect, [field]: value }, { width: dispW, height: dispH });
    updateAndSync({ customRect: next, mappingMode: 'custom' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-white/[0.12] bg-[#111317] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#13161b] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-white">LED Wall Output Mapping &amp; Scaling</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <div>
            <label className="mb-2 block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Default Content Scaling
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'contain', title: 'Fit (Contain)', desc: 'Preserve aspect ratio with black bars' },
                  { id: 'cover', title: 'Fill (Cover)', desc: 'Fill wall completely, crop overflow' },
                  { id: 'stretch', title: 'Stretch (100%)', desc: 'Stretch to exact LED canvas size' },
                ] as Array<{ id: ScaleMode; title: string; desc: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => updateAndSync({ scaleMode: opt.id })}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    outputConfig.scaleMode === opt.id
                      ? 'border-white/30 bg-white/[0.1] text-white'
                      : 'border-white/[0.07] bg-[#0c0d10] text-zinc-300 hover:border-white/[0.15]'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                LED Processor Output Area
              </label>
              <div className="flex rounded-md border border-white/[0.08] bg-[#0a0b0d] p-0.5 text-xs">
                <button
                  onClick={() => updateAndSync({ mappingMode: 'full' })}
                  className={`rounded px-3 py-1 font-medium ${
                    outputConfig.mappingMode === 'full' ? 'bg-white/[0.14] text-white' : 'text-zinc-500'
                  }`}
                >
                  Full Display
                </button>
                <button
                  onClick={() => updateAndSync({ mappingMode: 'custom' })}
                  className={`rounded px-3 py-1 font-medium ${
                    outputConfig.mappingMode === 'custom' ? 'bg-white/[0.14] text-white' : 'text-zinc-500'
                  }`}
                >
                  Custom Region
                </button>
              </div>
            </div>

            <div className="grid grid-cols-[1.2fr_1fr] gap-4 rounded-lg border border-white/[0.07] bg-[#0c0d10] p-3">
              <div className="flex flex-col items-center justify-center">
                <div
                  className="relative w-full overflow-hidden rounded border border-white/[0.1] bg-black"
                  style={{ aspectRatio: `${dispW} / ${dispH}` }}
                >
                  <div
                    className="absolute flex items-center justify-center border border-white/60 bg-white/[0.08] text-center"
                    style={
                      outputConfig.mappingMode === 'custom'
                        ? {
                            left: `${(rect.x / dispW) * 100}%`,
                            top: `${(rect.y / dispH) * 100}%`,
                            width: `${(rect.width / dispW) * 100}%`,
                            height: `${(rect.height / dispH) * 100}%`,
                          }
                        : { inset: 0 }
                    }
                  >
                    <span className="rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">
                      {outputConfig.mappingMode === 'custom'
                        ? `${rect.width}×${rect.height} @ (${rect.x},${rect.y})`
                        : `${dispW}×${dispH} FULL`}
                    </span>
                  </div>
                </div>
                <span className="mt-1.5 text-[10px] text-zinc-500">{targetDisplay.label}</span>
              </div>

              <div className="flex flex-col justify-between gap-2">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'x', label: 'Offset X (px)' },
                      { key: 'y', label: 'Offset Y (px)' },
                      { key: 'width', label: 'Width (px)' },
                      { key: 'height', label: 'Height (px)' },
                    ] as const
                  ).map((f) => (
                    <label key={f.key} className="block">
                      <span className="mb-1 block text-[10px] text-zinc-500">{f.label}</span>
                      <input
                        type="number"
                        value={rect[f.key]}
                        disabled={outputConfig.mappingMode !== 'custom'}
                        onChange={(e) => updateRectField(f.key, Number(e.target.value))}
                        className="w-full rounded-md border border-white/[0.08] bg-[#111317] px-2 py-1 font-mono text-xs text-white disabled:opacity-35 focus:border-white/30 focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                <div>
                  <span className="mb-1 block text-[10px] text-zinc-500">Presets</span>
                  <div className="flex flex-wrap gap-1">
                    {LED_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        onClick={() =>
                          updateAndSync({
                            mappingMode: 'custom',
                            customRect: clampCustomRect(p.rect, { width: dispW, height: dispH }),
                          })
                        }
                        className="rounded border border-white/[0.07] bg-[#16191f] px-1.5 py-0.5 text-[10px] text-zinc-300 hover:border-white/25 hover:text-white"
                      >
                        {p.rect.width}×{p.rect.height}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#0e1014] px-5 py-3">
          <button
            onClick={() => updateAndSync({ showTestPattern: !outputConfig.showTestPattern })}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
              outputConfig.showTestPattern
                ? 'border-white/30 bg-white/[0.14] text-white'
                : 'border-white/[0.08] bg-[#191c22] text-zinc-300 hover:bg-[#242832]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            <span>{outputConfig.showTestPattern ? 'Hide Test Grid' : 'Show Test Grid'}</span>
          </button>

          <button
            onClick={onClose}
            className="rounded-md bg-zinc-100 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
