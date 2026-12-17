import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  FolderOpen,
  Grid,
  Monitor,
  MonitorPlay,
  PlusSquare,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';
import { useSwitcherStore } from '../store/useSwitcherStore';

interface TopBarProps {
  onNewShow: () => void;
  onOpenShow: () => void;
  onSaveShow: () => void;
  onToggleOutput: (windowed: boolean) => void;
  onOpenLedMapping: () => void;
  onRefreshDisplays: () => void;
  onExtendDisplays: () => void;
  onSyncOutput: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onNewShow,
  onOpenShow,
  onSaveShow,
  onToggleOutput,
  onOpenLedMapping,
  onRefreshDisplays,
  onExtendDisplays,
  onSyncOutput,
}) => {
  const showName = useSwitcherStore((s) => s.showName);
  const setShowName = useSwitcherStore((s) => s.setShowName);
  const displays = useSwitcherStore((s) => s.displays);
  const likelyDuplicateMode = useSwitcherStore((s) => s.likelyDuplicateMode);
  const outputConfig = useSwitcherStore((s) => s.outputConfig);
  const setOutputConfig = useSwitcherStore((s) => s.setOutputConfig);

  const [audioDevices, setAudioDevices] = useState<Array<{ deviceId: string; label: string }>>([]);

  useEffect(() => {
    const loadDevices = async () => {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        const outputs = list
          .filter((d) => d.kind === 'audiooutput')
          .map((d, i) => ({
            deviceId: d.deviceId,
            label: d.label || (d.deviceId === 'default' ? 'System Default Audio' : `Audio Output ${i + 1}`),
          }));
        setAudioDevices(outputs);
      } catch {
        setAudioDevices([{ deviceId: 'default', label: 'System Default Audio' }]);
      }
    };
    void loadDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', loadDevices);
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', loadDevices);
  }, []);

  const toggleTestPattern = () => {
    setOutputConfig({ showTestPattern: !outputConfig.showTestPattern });
    onSyncOutput();
  };

  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/95 px-3">
      {/* Brand + Show File Controls */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-lg bg-[#011136] px-2.5 py-1 border border-cyan-500/30 shadow-sm">
          <img
            src="./logo-mark.png"
            alt="StageDesk"
            draggable={false}
            className="h-6 w-6 rounded-sm object-cover select-none"
          />
          <span className="text-sm font-extrabold tracking-tight text-white">
            Stage<span className="text-cyan-400">Desk</span>
          </span>
        </div>

        <input
          type="text"
          value={showName}
          onChange={(e) => setShowName(e.target.value)}
          className="w-44 rounded border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-zinc-200 hover:border-zinc-700 focus:border-emerald-500 focus:bg-zinc-950 focus:outline-none"
          title="Event / Show Name"
        />

        <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
          <button
            onClick={onNewShow}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
            title="New Show"
          >
            <PlusSquare className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">New</span>
          </button>
          <button
            onClick={onOpenShow}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
            title="Open Show File (.stagedesk.json)"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Open</span>
          </button>
          <button
            onClick={onSaveShow}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
            title="Save Show File"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Save</span>
          </button>
        </div>
      </div>

      {/* Output Routing, Audio & LED Wall Controls */}
      <div className="flex items-center gap-2">
        {/* Audio Output Device Selector */}
        <div className="hidden lg:flex items-center gap-1.5 rounded border border-zinc-800 bg-zinc-950 px-2 py-1">
          <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
          <select
            value={outputConfig.audioDeviceId}
            onChange={(e) => {
              setOutputConfig({ audioDeviceId: e.target.value });
              onSyncOutput();
            }}
            className="max-w-36 bg-transparent text-xs text-zinc-200 focus:outline-none"
            title="Program Audio Output Device"
          >
            {audioDevices.length === 0 ? (
              <option value="default" className="bg-zinc-900">
                System Default Audio
              </option>
            ) : (
              audioDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId} className="bg-zinc-900">
                  {d.label}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Display Selector + Refresh + Duplicate-Mode Extend Helper */}
        <div className="flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1">
          <Monitor className="h-3.5 w-3.5 text-zinc-400" />
          <select
            value={outputConfig.targetDisplayId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              setOutputConfig({ targetDisplayId: Number.isFinite(id) ? id : null });
            }}
            className="max-w-52 bg-transparent text-xs text-zinc-200 focus:outline-none"
            title="Target Output Display (LED Wall / TV)"
          >
            {displays.map((d) => (
              <option key={d.id} value={d.id} className="bg-zinc-900">
                {d.label}
              </option>
            ))}
          </select>
          <button
            onClick={onRefreshDisplays}
            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            title="Refresh Connected Displays"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>

        {likelyDuplicateMode && (
          <button
            onClick={onExtendDisplays}
            className="flex items-center gap-1 rounded border border-amber-500/70 bg-amber-500/20 px-2 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30 animate-pulse"
            title="2nd HDMI display detected in Windows Duplicate mode — click to switch to Extend Displays"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            <span>Extend</span>
          </button>
        )}

        {/* LED Mapping Button */}
        <button
          onClick={onOpenLedMapping}
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition ${
            outputConfig.mappingMode === 'custom'
              ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
          }`}
          title="Configure LED Wall Scaling & Custom Pixel Mapping"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>LED Map</span>
        </button>

        {/* Alignment Test Pattern Toggle */}
        <button
          onClick={toggleTestPattern}
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition ${
            outputConfig.showTestPattern
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
              : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
          }`}
          title="Toggle LED Wall Alignment Test Grid"
        >
          <Grid className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Grid</span>
        </button>

        {/* Windowed Test Output Button */}
        <button
          onClick={() => onToggleOutput(true)}
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition ${
            outputConfig.isLive && outputConfig.windowedTestMode
              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
              : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
          }`}
          title="Open Program Output in a Movable Test Window on Laptop"
        >
          <AppWindow className="h-3.5 w-3.5" />
          <span>Test Win</span>
        </button>

        {/* Main GO LIVE Fullscreen Display 2 Button */}
        <button
          onClick={() => onToggleOutput(false)}
          className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold tracking-wide transition shadow-sm ${
            outputConfig.isLive && !outputConfig.windowedTestMode
              ? 'bg-red-600 text-white hover:bg-red-500 ring-2 ring-red-400/50'
              : 'bg-emerald-600 text-white hover:bg-emerald-500'
          }`}
          title="Send Borderless Fullscreen Output Directly to Selected External Display"
        >
          {outputConfig.isLive && !outputConfig.windowedTestMode ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>OUTPUT LIVE</span>
            </>
          ) : (
            <>
              <MonitorPlay className="h-3.5 w-3.5" />
              <span>GO LIVE</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
