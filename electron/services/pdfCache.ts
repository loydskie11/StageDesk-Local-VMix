import { app } from 'electron';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PdfCacheCheckResult, SlideInfo } from '../../src/shared/types';

export function checkPdfCache(filePath: string): PdfCacheCheckResult {
  if (!existsSync(filePath)) {
    return { hit: false, cacheDir: '', slides: [], error: `PDF file not found: ${filePath}` };
  }

  const stat = statSync(filePath);
  const sig = `${filePath}|${stat.size}|${Math.floor(stat.mtimeMs)}`;
  const hash = createHash('sha1').update(sig).digest('hex').slice(0, 16);
  const cacheRoot = join(app.getPath('userData'), 'pdf-cache');
  const cacheDir = join(cacheRoot, hash);
  mkdirSync(cacheDir, { recursive: true });

  const manifestPath = join(cacheDir, 'manifest.json');
  if (existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as { slides?: SlideInfo[] };
      if (
        Array.isArray(parsed.slides) &&
        parsed.slides.length > 0 &&
        parsed.slides.every((s) => existsSync(s.imagePath))
      ) {
        return { hit: true, cacheDir, slides: parsed.slides };
      }
    } catch {
      // Corrupt manifest — fall through to re-render
    }
  }

  return { hit: false, cacheDir, slides: [] };
}

export function savePdfCachePage(
  cacheDir: string,
  pageIndex: number,
  pngBytes: Uint8Array
): { imagePath: string } {
  mkdirSync(cacheDir, { recursive: true });
  const fileName = `page_${String(pageIndex).padStart(3, '0')}.png`;
  const imagePath = join(cacheDir, fileName);
  writeFileSync(imagePath, Buffer.from(pngBytes));
  return { imagePath };
}

export function finalizePdfCache(cacheDir: string, filePath: string, slides: SlideInfo[]): { ok: boolean } {
  mkdirSync(cacheDir, { recursive: true });
  const manifestPath = join(cacheDir, 'manifest.json');
  writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        sourcePath: filePath,
        pageCount: slides.length,
        cachedAt: new Date().toISOString(),
        slides,
      },
      null,
      2
    ),
    'utf8'
  );
  return { ok: true };
}
