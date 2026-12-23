import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Loader2, RefreshCw, X } from 'lucide-react';
import { WebcamFeed } from '../../output/WebcamFeed';

interface WebcamPickerModalProps {
  open: boolean;
  initialDeviceId?: string;
  initialMirrored?: boolean;
  onClose: () => void;
  onSelect: (params: { name: string; deviceId: string; label: string; mirrored: boolean }) => void;
}

export const WebcamPickerModal: React.FC<WebcamPickerModalProps> = ({
  open,
  initialDeviceId,
  initialMirrored = false,
  onClose,
  onSelect,
}) => {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialDeviceId ?? '');
  const [mirrored, setMirrored] = useState<boolean>(initialMirrored);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCameras = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let list = await navigator.mediaDevices.enumerateDevices();
      let cams = list.filter((d) => d.kind === 'videoinput');

      // Request temporary camera permission if labels aren't populated yet
      if (cams.length > 0 && cams.every((c) => !c.label)) {
        const temp = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        temp.getTracks().forEach((t) => t.stop());
        list = await navigator.mediaDevices.enumerateDevices();
        cams = list.filter((d) => d.kind === 'videoinput');
      }

      setDevices(cams);
      if (cams.length > 0) {
        const preferred = cams.find((c) => c.deviceId === initialDeviceId) ?? cams[0];
        setSelectedId((prev) => (prev && cams.some((c) => c.deviceId === prev) ? prev : preferred.deviceId));
      } else {
        setSelectedId('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not enumerate camera devices.');
    } finally {
      setLoading(false);
    }
  }, [initialDeviceId]);

  useEffect(() => {
    if (open) {
      setMirrored(initialMirrored);
      void loadCameras();
    }
  }, [open, initialMirrored, loadCameras]);

  if (!open) return null;

  const chosen = devices.find((d) => d.deviceId === selectedId) ?? devices[0];
  const chosenLabel = chosen?.label || 'Stage Camera';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-xl border border-white/[0.12] bg-[#111317] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#13161b] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-zinc-300" />
            <div>
              <h3 className="text-sm font-semibold text-white">Webcam / Camera Input</h3>
              <p className="text-[11px] text-zinc-500">
                Connect a laptop webcam, USB camera, or HDMI capture card to cue live on stage.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void loadCameras()}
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

        <div className="space-y-3 p-4">
          {loading ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-300" />
              <span className="text-xs">Detecting cameras...</span>
            </div>
          ) : error || devices.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/[0.08] px-4 text-center text-zinc-500">
              <Camera className="h-7 w-7 opacity-35" />
              <p className="text-xs font-medium text-zinc-300">
                {error ? 'Camera permission or device error' : 'No cameras detected'}
              </p>
              <p className="text-[11px] text-zinc-500">
                {error || 'Plug in a USB webcam or HDMI capture card and click Refresh.'}
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">Camera Device</label>
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="w-full rounded-md border border-white/[0.1] bg-[#0a0b0d] px-2.5 py-1.5 text-xs text-white focus:border-white/30 focus:outline-none"
                >
                  {devices.map((cam, idx) => (
                    <option key={cam.deviceId || idx} value={cam.deviceId}>
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/[0.08] bg-black">
                <WebcamFeed deviceId={selectedId} mirrored={mirrored} scaleMode="contain" />
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mirrored}
                  onChange={(e) => setMirrored(e.target.checked)}
                  className="accent-zinc-200"
                />
                <span>Mirror camera horizontally (Flip Left/Right)</span>
              </label>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/[0.06] bg-[#13161b] px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-md border border-white/[0.08] bg-[#191c22] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            disabled={loading || devices.length === 0 || !chosen}
            onClick={() => {
              if (!chosen) return;
              onSelect({
                name: chosenLabel,
                deviceId: chosen.deviceId,
                label: chosenLabel,
                mirrored,
              });
              onClose();
            }}
            className="rounded-md bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-35"
          >
            Cue Camera Input
          </button>
        </div>
      </div>
    </div>
  );
};
