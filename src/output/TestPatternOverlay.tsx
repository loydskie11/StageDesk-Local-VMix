import React from 'react';
import type { OutputConfig } from '../shared/types';
import { clampCustomRect } from '../shared/mapping';

interface TestPatternOverlayProps {
  config: OutputConfig;
}

export const TestPatternOverlay: React.FC<TestPatternOverlayProps> = ({ config }) => {
  const custom = clampCustomRect(config.customRect);
  const label =
    config.mappingMode === 'custom'
      ? `${custom.width} × ${custom.height} px @ (${custom.x}, ${custom.y})`
      : 'FULL DISPLAY OUTPUT';

  return (
    <div className="pointer-events-none absolute inset-0 z-50 overflow-hidden bg-zinc-950/90 text-white select-none">
      {/* Subtle 64px calibration grid */}
      <div
        className="absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Exact outer edge border (verifies zero overscan/clipping on LED wall) */}
      <div className="absolute inset-0 border-4 border-emerald-400" />
      <div className="absolute inset-3 border border-dashed border-white/50" />

      {/* Corner registration brackets */}
      <div className="absolute left-2 top-2 h-8 w-8 border-l-4 border-t-4 border-red-500" />
      <div className="absolute right-2 top-2 h-8 w-8 border-r-4 border-t-4 border-red-500" />
      <div className="absolute bottom-2 left-2 h-8 w-8 border-b-4 border-l-4 border-red-500" />
      <div className="absolute bottom-2 right-2 h-8 w-8 border-b-4 border-r-4 border-red-500" />

      {/* Center crosshairs */}
      <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-emerald-400/50" />
      <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-emerald-400/50" />

      {/* Center readout badge */}
      <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 rounded-xl border border-white/25 bg-black/85 px-8 py-6 text-center shadow-2xl">
        <div className="text-xs font-semibold tracking-[0.25em] text-emerald-400 uppercase">
          StageDesk LED Alignment Test Pattern
        </div>
        <div className="font-mono text-2xl font-bold tracking-tight text-white">{label}</div>
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono uppercase">
            Scale: {config.scaleMode}
          </span>
          <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono uppercase">
            Mapping: {config.mappingMode}
          </span>
        </div>

        {/* Color bars */}
        <div className="mt-1 flex h-5 w-72 overflow-hidden rounded border border-white/20">
          <div className="flex-1 bg-white" />
          <div className="flex-1 bg-yellow-400" />
          <div className="flex-1 bg-cyan-400" />
          <div className="flex-1 bg-emerald-500" />
          <div className="flex-1 bg-fuchsia-500" />
          <div className="flex-1 bg-red-600" />
          <div className="flex-1 bg-blue-600" />
          <div className="flex-1 bg-black" />
        </div>
      </div>
    </div>
  );
};
