import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { buildMediaUrl } from '../../shared/mapping';
import type { SlideInfo } from '../../shared/types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfRenderResult {
  success: boolean;
  slides: SlideInfo[];
  slideCount: number;
  cached?: boolean;
  error?: string;
}

export async function renderPdfToSlides(
  filePath: string,
  onProgress: (current: number, total: number) => void,
  force = false
): Promise<PdfRenderResult> {
  try {
    const cacheCheck = await window.stageDesk.checkPdfCache(filePath);
    if (cacheCheck.error) {
      return { success: false, slides: [], slideCount: 0, error: cacheCheck.error };
    }
    if (!force && cacheCheck.hit && cacheCheck.slides.length > 0) {
      return {
        success: true,
        slides: cacheCheck.slides,
        slideCount: cacheCheck.slides.length,
        cached: true,
      };
    }

    // Fetch raw PDF bytes via local media:// stream
    const response = await fetch(buildMediaUrl(filePath));
    if (!response.ok) {
      return { success: false, slides: [], slideCount: 0, error: `Could not read PDF (HTTP ${response.status})` };
    }
    const bytes = new Uint8Array(await response.arrayBuffer());

    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    const pdf = await loadingTask.promise;
    const total = pdf.numPages;

    if (total <= 0) {
      return { success: false, slides: [], slideCount: 0, error: 'PDF contains no pages.' };
    }

    onProgress(0, total);
    const slides: SlideInfo[] = [];

    for (let pageNum = 1; pageNum <= total; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      // Render crisp 1920px-wide Full HD slide PNG (clamped so portrait posters stay crisp too)
      const targetScale = Math.min(3.5, Math.max(1.2, 1920 / Math.max(baseViewport.width, 1)));
      const viewport = page.getViewport({ scale: targetScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize 2D canvas context for PDF rendering.');
      }

      // Fill clean white page background before rendering PDF page
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page PNG'))), 'image/png');
      });
      const pngBytes = new Uint8Array(await blob.arrayBuffer());
      const { imagePath } = await window.stageDesk.savePdfCachePage(cacheCheck.cacheDir, pageNum, pngBytes);

      slides.push({
        index: pageNum,
        imagePath,
        title: `Page ${pageNum}`,
        notes: '',
      });

      canvas.width = 0;
      canvas.height = 0;
      onProgress(pageNum, total);
    }

    await window.stageDesk.finalizePdfCache(cacheCheck.cacheDir, filePath, slides);
    return { success: true, slides, slideCount: slides.length, cached: false };
  } catch (err) {
    return {
      success: false,
      slides: [],
      slideCount: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
