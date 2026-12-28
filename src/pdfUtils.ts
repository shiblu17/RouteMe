import type { AiAttachment } from './api';

interface PdfTextItem {
  str: string;
  transform: number[];
}

/**
 * Reconstructs table rows accurately from PDF text coordinates (Y descending, X ascending)
 * so LLM parsers see the real row/column alignment of weekly class routines.
 */
function extractStructuredPageText(items: unknown[]): string {
  const rows = new Map<number, { x: number; text: string }[]>();

  for (const raw of items) {
    const item = raw as Partial<PdfTextItem>;
    const text = typeof item.str === 'string' ? item.str.trim() : '';
    if (!text || !Array.isArray(item.transform)) continue;
    const x = Number(item.transform[4] || 0);
    const y = Number(item.transform[5] || 0);
    // Bucket items within ~6pt vertically onto the same table row
    const rowKey = Math.round(y / 6);
    const list = rows.get(rowKey) ?? [];
    list.push({ x, text });
    rows.set(rowKey, list);
  }

  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0]) // top-to-bottom
    .map(([, cells]) =>
      cells
        .sort((a, b) => a.x - b.x) // left-to-right
        .map((c) => c.text)
        .join(' | '),
    )
    .filter(Boolean)
    .join('\n');
}

/**
 * Converts a user-selected PDF file on-device into:
 * - Structured row/column text across up to 5 pages (when present)
 * - Crisp JPEG snapshot of page 1 (for scanned PDFs & visual table verification)
 *
 * Sending BOTH lets Gemini / OpenRouter Vision read the table visually AND gives
 * OpenRouter/Workers AI exact zero-typo text when Vision is busy or unavailable.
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

    // 1) Extract coordinate-aligned table text from up to 5 pages
    const pageCount = Math.min(pdf.numPages, 5);
    const textChunks: string[] = [];
    for (let i = 1; i <= pageCount; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = extractStructuredPageText(content.items);
      if (pageText) textChunks.push(`[Page ${i}]\n${pageText}`);
    }
    const structuredText = textChunks.join('\n\n').trim().slice(0, 6000);

    // For digital PDFs with rich text in 'auto' mode (AI Chat), send text directly (fast & exact)
    if (mode === 'auto' && structuredText.length >= 80) {
      return {
        kind: 'text',
        name: file.name,
        mimeType: 'text/plain',
        data: structuredText,
      };
    }

    // 2) For table mode (Class Routine) with rich text: send text directly WITH structured rows
    //    because OpenRouter Nemotron/Gemma parse exact row/col text far more accurately than JPEG OCR!
    if (mode === 'table' && structuredText.length >= 60) {
      return {
        kind: 'text',
        name: file.name,
        mimeType: 'text/plain',
        data: structuredText,
      };
    }

    // 3) Scanned/image-only PDF: render page 1 to a crisp JPEG image
    const page1 = await pdf.getPage(1);
    const baseViewport = page1.getViewport({ scale: 1 });
    const targetMaxWidth = 1400;
    const scale = Math.min(2.4, Math.max(1.3, targetMaxWidth / Math.max(baseViewport.width, 1)));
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

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64 = dataUrl.split(',')[1] || '';
    if (!base64) throw new Error('Failed to encode PDF page');

    return {
      kind: 'image',
      name: file.name,
      mimeType: 'image/jpeg',
      data: base64,
      fallbackText: structuredText || undefined,
    };
  } catch {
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
