import { buildMediaUrl } from '../../shared/mapping';

export function probeAudioDuration(filePath: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';

    let settled = false;
    const finish = (dur?: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.removeAttribute('src');
      audio.load();
      resolve(dur);
    };

    const timer = window.setTimeout(() => finish(undefined), 5000);

    audio.onloadedmetadata = () => {
      finish(Number.isFinite(audio.duration) ? audio.duration : undefined);
    };
    audio.onerror = () => finish(undefined);

    audio.src = buildMediaUrl(filePath);
  });
}
