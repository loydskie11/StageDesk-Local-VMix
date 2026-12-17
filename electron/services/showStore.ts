import { dialog, type BrowserWindow } from 'electron';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { ShowFileData } from '../../src/shared/types';

export async function saveShowFileDialog(
  parent: BrowserWindow | null,
  data: ShowFileData,
  existingPath?: string | null
): Promise<{ canceled: boolean; filePath?: string; error?: string }> {
  try {
    let targetPath = existingPath ?? undefined;
    if (!targetPath) {
      const res = await dialog.showSaveDialog(parent ?? undefined!, {
        title: 'Save StageDesk Show File',
        defaultPath: `${data.name || 'School-Event'}.stagedesk.json`,
        filters: [{ name: 'StageDesk Show File', extensions: ['stagedesk.json', 'json'] }],
      });
      if (res.canceled || !res.filePath) {
        return { canceled: true };
      }
      targetPath = res.filePath;
    }

    writeFileSync(targetPath, JSON.stringify(data, null, 2), 'utf8');
    return { canceled: false, filePath: targetPath };
  } catch (err) {
    return { canceled: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function openShowFileDialog(
  parent: BrowserWindow | null
): Promise<{ canceled: boolean; filePath?: string; data?: ShowFileData; error?: string }> {
  try {
    const res = await dialog.showOpenDialog(parent ?? undefined!, {
      title: 'Open StageDesk Show File',
      properties: ['openFile'],
      filters: [{ name: 'StageDesk Show File', extensions: ['json'] }],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = res.filePaths[0];
    const raw = readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as ShowFileData;
    if (
      !parsed ||
      (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) ||
      !Array.isArray(parsed.mediaBin) ||
      !Array.isArray(parsed.rundown)
    ) {
      return { canceled: false, error: 'Invalid or unsupported StageDesk show file format.' };
    }

    // Mark any moved/missing disk files (skip virtual sources like slideshow, window-capture, web-url)
    const checkedMedia = parsed.mediaBin.map((item) => ({
      ...item,
      missing:
        item.type === 'slideshow' || item.type === 'window-capture' || item.type === 'web-url'
          ? false
          : !existsSync(item.filePath),
    }));

    const checkedBgm = parsed.bgm
      ? {
          ...parsed.bgm,
          tracks: (parsed.bgm.tracks ?? []).map((t) => ({
            ...t,
            missing: !existsSync(t.filePath),
          })),
        }
      : undefined;

    return {
      canceled: false,
      filePath,
      data: {
        ...parsed,
        mediaBin: checkedMedia,
        bgm: checkedBgm,
      },
    };
  } catch (err) {
    return { canceled: false, error: err instanceof Error ? err.message : String(err) };
  }
}
