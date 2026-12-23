import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  FolderOpen,
  Grid,
  HelpCircle,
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
  onOpenHelp: () => void;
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
  onOpenHelp,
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
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#111317] px-3">
      {/* Brand + Show File Controls */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex shrink-0 items-center gap-2 rounded-md border border-white/[0.08] bg-[#0a0b0d] px-2 py-1">
          <img
            src="./logo-mark.png"
            alt="StageDesk"
            draggable={false}
            className="h-5 w-5 rounded-[3px] object-cover select-none"
          />
          <span className="text-[13px] font-bold tracking-tight text-white">
            Stage<span className="text-cyan-400">Desk</span>
          </span>
        </div>

        <input
          type="text"
          value={showName}
          onChange={(e) => setShowName(e.target.value)}
          className="w-40 rounded-md border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-zinc-300 hover:border-white/[0.08] hover:bg-white/[0.02] focus:border-white/25 focus:bg-[#090a0c] focus:text-white focus:outline-none"
          title="Event / Show Name"
        />

        <div className="flex items-center gap-0.5 border-l border-white/[0.07] pl-2">
          <button
            onClick={onNewShow}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition"
            title="New Show"
          >
            <PlusSquare className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">New</span>
          </button>
          <button
            onClick={onOpenShow}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition"
            title="Open Show File (.stagedesk.json)"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Open</span>
          </button>
          <button
            onClick={onSaveShow}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition"
            title="Save Show File"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Save</span>
          </button>
          <button
            onClick={onOpenHelp}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition"
            title="Quick Guide, Interactive Tour & Keyboard Shortcuts"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Guide</span>
          </button>
        </div>
      </div>

      {/* Output Routing, Audio & LED Wall Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Audio Output Device Selector */}
        <div className="hidden lg:flex h-7 items-center gap-1.5 rounded-md border border-white/[0.07] bg-[#0a0b0d] px-2">
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <select
            value={outputConfig.audioDeviceId}
            onChange={(e) => {
              setOutputConfig({ audioDeviceId: e.target.value });
              onSyncOutput();
            }}
            className="max-w-36 bg-transparent text-xs text-zinc-300 focus:outline-none"
            title="Program Audio Output Device"
          >
            {audioDevices.length === 0 ? (
              <option value="default" className="bg-[#111317]">
                System Default Audio
              </option>
            ) : (
              audioDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId} className="bg-[#111317]">
                  {d.label}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Display Selector + Refresh */}
        <div
          data-tour="go-live"
          className="flex items-center gap-1.5"
        >
        <div className="flex h-7 items-center gap-1 rounded-md border border-white/[0.07] bg-[#0a0b0d] px-2">
          <Monitor className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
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
              <option key={d.id} value={d.id} className="bg-[#111317]">
                {d.label}
              </option>
            ))}
          </select>
          <button
            onClick={onRefreshDisplays}
            className="rounded p-0.5 text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200 transition"
            title="Refresh Connected Displays"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>

        {likelyDuplicateMode && (
          <button
            onClick={onExtendDisplays}
            className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/40 bg-amber-500/10 px-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition"
            title="2nd HDMI display detected in Windows Duplicate mode — click to switch to Extend Displays"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            <span>Extend</span>
          </button>
        )}

        <div className="mx-0.5 h-4 w-px bg-white/[0.08]" />

        {/* LED Mapping Button */}
        <button
          onClick={onOpenLedMapping}
          className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition ${
            outputConfig.mappingMode === 'custom'
              ? 'border-white/25 bg-white/[0.12] text-white'
              : 'border-white/[0.07] bg-[#191c22] text-zinc-300 hover:bg-[#22262e] hover:text-white'
          }`}
          title="Configure LED Wall Scaling & Custom Pixel Mapping"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
          <span>LED Map</span>
        </button>

        {/* Alignment Test Pattern Toggle */}
        <button
          onClick={toggleTestPattern}
          className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition ${
            outputConfig.showTestPattern
              ? 'border-white/30 bg-white/[0.14] text-white'
              : 'border-white/[0.07] bg-[#191c22] text-zinc-400 hover:bg-[#22262e] hover:text-zinc-100'
          }`}
          title="Toggle LED Wall Alignment Test Grid"
        >
          <Grid className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Grid</span>
        </button>

        {/* Windowed Test Output Button */}
        <button
          onClick={() => onToggleOutput(true)}
          className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition ${
            outputConfig.isLive && outputConfig.windowedTestMode
              ? 'border-white/30 bg-white/[0.14] text-white'
              : 'border-white/[0.07] bg-[#191c22] text-zinc-300 hover:bg-[#22262e] hover:text-white'
          }`}
          title="Open Program Output in a Movable Test Window on Laptop"
        >
          <AppWindow className="h-3.5 w-3.5 text-zinc-400" />
          <span>Test Win</span>
        </button>

        {/* Main GO LIVE Fullscreen Display 2 Button */}
        <button
          onClick={() => onToggleOutput(false)}
          className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold tracking-wide transition ${
            outputConfig.isLive && !outputConfig.windowedTestMode
              ? 'bg-red-600 text-white hover:bg-red-500'
              : 'bg-zinc-100 text-zinc-950 hover:bg-white'
          }`}
          title="Send Borderless Fullscreen Output Directly to Selected External Display"
        >
          {outputConfig.isLive && !outputConfig.windowedTestMode ? (
            <>
              <Square className="h-3 w-3 fill-current" />
              <span>LIVE</span>
            </>
          ) : (
            <>
              <MonitorPlay className="h-3.5 w-3.5" />
              <span>Go Live</span>
            </>
          )}
        </button>
        </div>
      </div>
    </header>
  );
};
