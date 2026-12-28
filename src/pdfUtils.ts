import type { AiAttachment } from './api';

/**
 * Converts a user-selected PDF file on-device into either:
 * - a crisp JPEG image (preserving table layout for class routines), or
 * - extracted plain text (fast & clean for general routine/document PDFs).
 *
 * This completely bypasses Gemini's raw-PDF 503 overload by letting
 * OpenRouter Vision (Nemotron 3.5 Super VL / Gemma 4 31B) and Cloudflare
 * Workers AI handle every PDF reliably.
 */
export async function convertPdfForAi(
  file: File,
  mode: 'table' | 'auto' = 'auto',
): Promise<AiAttachment> {
  const arrayBuffer = await file.arrayBuffer();

  try {
    const [pdfjsLib, workerUrlMod] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;

    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;

    if (mode === 'auto') {
      const pageCount = Math.min(pdf.numPages, 3);
      const chunks: string[] = [];
      for (let i = 1; i <= pageCount; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (pageText) chunks.push(`[Page ${i}]\n${pageText}`);
      }
      const combined = chunks.join('\n\n').trim();
      if (combined.length >= 100) {
        return {
          kind: 'text',
          name: file.name,
          mimeType: 'text/plain',
          data: combined.slice(0, 4500),
        };
      }
    }

    // Render page 1 to a crisp JPEG image (preserves table columns for routines & scanned PDFs!)
    const page1 = await pdf.getPage(1);
    const baseViewport = page1.getViewport({ scale: 1 });
    const targetMaxWidth = 1400;
    const scale = Math.min(2.2, Math.max(1.2, targetMaxWidth / Math.max(baseViewport.width, 1)));
    const viewport = page1.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page1.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1] || '';
    if (!base64) throw new Error('Failed to encode PDF page');

    return {
      kind: 'image',
      name: file.name,
      mimeType: 'image/jpeg',
      data: base64,
    };
  } catch {
    // Fallback to raw PDF bytes if client-side rendering fails
    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return {
      kind: 'pdf',
      name: file.name,
      mimeType: 'application/pdf',
      data: btoa(binary),
    };
  }
}
