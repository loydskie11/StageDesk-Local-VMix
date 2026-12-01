import { buildMediaUrl } from '../../shared/mapping';

export interface VideoProbeResult {
  playable: boolean;
  duration?: number;
  width?: number;
  height?: number;
  warning?: string;
}

export function probeVideoFile(filePath: string): Promise<VideoProbeResult> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;

    let done = false;
    const finish = (res: VideoProbeResult) => {
      if (done) return;
      done = true;
      window.clearTimeout(timeout);
      video.removeAttribute('src');
      video.load();
      resolve(res);
    };

    const timeout = window.setTimeout(() => {
      finish({
        playable: false,
        warning: 'Timed out inspecting video metadata. Convert to MP4 (H.264/AAC) if playback fails.',
      });
    }, 6000);

    video.onloadedmetadata = () => {
      const hasVideo = video.videoWidth > 0 && video.videoHeight > 0;
      finish({
        playable: true,
        duration: Number.isFinite(video.duration) ? video.duration : undefined,
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
        warning: hasVideo
          ? undefined
          : 'No decodable video track detected (audio-only or unsupported codec — convert to MP4 H.264).',
      });
    };

    video.onerror = () => {
      finish({
        playable: false,
        warning: 'Unsupported video codec. Please convert this file to MP4 (H.264 / AAC).',
      });
    };

    video.src = buildMediaUrl(filePath);
  });
}
