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
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">LED Wall Output Mapping &amp; Scaling</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Global Scaling Mode */}
          <div>
            <label className="mb-2 block text-xs font-bold tracking-wider text-zinc-400 uppercase">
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
                      ? 'border-emerald-500 bg-emerald-500/15 text-white'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.title}</div>
                  <div className="mt-0.5 text-[10px] text-zinc-400">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Output Canvas Region Mode */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold tracking-wider text-zinc-400 uppercase">
                LED Processor Output Area
              </label>
              <div className="flex rounded-md border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                <button
                  onClick={() => updateAndSync({ mappingMode: 'full' })}
                  className={`rounded px-3 py-1 font-semibold ${
                    outputConfig.mappingMode === 'full' ? 'bg-emerald-600 text-white' : 'text-zinc-400'
                  }`}
                >
                  Full Display
                </button>
                <button
                  onClick={() => updateAndSync({ mappingMode: 'custom' })}
                  className={`rounded px-3 py-1 font-semibold ${
                    outputConfig.mappingMode === 'custom' ? 'bg-amber-600 text-white' : 'text-zinc-400'
                  }`}
                >
                  Custom Pixel Region
                </button>
              </div>
            </div>

            {/* Visual Display Preview */}
            <div className="grid grid-cols-[1.2fr_1fr] gap-4 rounded-lg border border-zinc-800 bg-zinc-950 p-3">
              <div className="flex flex-col items-center justify-center">
                <div
                  className="relative w-full overflow-hidden rounded border border-zinc-700 bg-black"
                  style={{ aspectRatio: `${dispW} / ${dispH}` }}
                >
                  <div
                    className="absolute flex items-center justify-center border-2 border-emerald-400 bg-emerald-500/20 text-center"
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
                    <span className="rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                      {outputConfig.mappingMode === 'custom'
                        ? `${rect.width}×${rect.height} @ (${rect.x},${rect.y})`
                        : `${dispW}×${dispH} FULL`}
                    </span>
                  </div>
                </div>
                <span className="mt-1.5 text-[10px] text-zinc-500">Target: {targetDisplay.label}</span>
              </div>

              {/* Numeric Pixel Inputs */}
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
                      <span className="mb-1 block text-[10px] font-semibold text-zinc-400">{f.label}</span>
                      <input
                        type="number"
                        value={rect[f.key]}
                        disabled={outputConfig.mappingMode !== 'custom'}
                        onChange={(e) => updateRectField(f.key, Number(e.target.value))}
                        className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-xs text-white disabled:opacity-40 focus:border-emerald-500 focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-semibold text-zinc-400">Quick Presets</span>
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
                        className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:border-emerald-500/60 hover:text-white"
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

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950 px-5 py-3">
          <button
            onClick={() => updateAndSync({ showTestPattern: !outputConfig.showTestPattern })}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition ${
              outputConfig.showTestPattern
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            <span>{outputConfig.showTestPattern ? 'Hide Alignment Test Grid' : 'Show Alignment Test Grid'}</span>
          </button>

          <button
            onClick={onClose}
            className="rounded bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
