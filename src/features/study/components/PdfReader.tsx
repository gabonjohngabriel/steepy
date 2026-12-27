/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { loadModuleBlob } from '@/shared/utils/moduleStorage';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export interface PdfReaderProps {
  moduleId: string;
}

/** In-app PDF reader backed by pdfjs-dist; the file comes from IndexedDB. */
export default function PdfReader({ moduleId }: PdfReaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjs.PDFDocumentLoadingTask | null = null;
    setDoc(null);
    setPage(1);
    setError(null);
    (async () => {
      try {
        const blob = await loadModuleBlob(moduleId);
        if (!blob) throw new Error('This module file is missing from local storage.');
        const data = new Uint8Array(await blob.arrayBuffer());
        loadingTask = pdfjs.getDocument({ data });
        const loaded = await loadingTask.promise;
        if (cancelled) return;
        setDoc(loaded);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not open this PDF.');
      }
    })();
    return () => {
      cancelled = true;
      void loadingTask?.destroy();
    };
  }, [moduleId]);

  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let cancelled = false;
    let task: pdfjs.RenderTask | null = null;
    (async () => {
      try {
        const pdfPage = await doc.getPage(page);
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const viewport = pdfPage.getViewport({ scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const canvasContext = canvas.getContext('2d');
        if (!canvasContext) return;
        task = pdfPage.render({ canvas, canvasContext, viewport });
        await task.promise;
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (!cancelled && name !== 'RenderingCancelledException') {
          setError('Could not render this page.');
        }
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page, scale]);

  if (error) {
    return <p className="p-4 text-sm font-bold text-[#7B2838]">{error}</p>;
  }

  const pageCount = doc?.numPages ?? 0;
  const btn =
    'cafe-pill-btn flex h-8 w-8 cursor-pointer items-center justify-center bg-[#FBF6EC] text-[#241C18] disabled:opacity-40';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-center gap-2 border-b-2 border-[#241C18]/20 bg-[#FBF6EC] px-3 py-1.5">
        <button type="button" className={btn} aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-20 text-center text-xs font-extrabold">
          {doc ? `Page ${page} / ${pageCount}` : 'Opening…'}
        </span>
        <button type="button" className={btn} aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>
          <ChevronRight className="h-4 w-4" />
        </button>
        <button type="button" className={btn} aria-label="Zoom out" onClick={() => setScale((s) => Math.max(0.6, s - 0.2))}>
          <ZoomOut className="h-4 w-4" />
        </button>
        <button type="button" className={btn} aria-label="Zoom in" onClick={() => setScale((s) => Math.min(2.4, s + 0.2))}>
          <ZoomIn className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-[#E2D7C5] p-3">
        <canvas ref={canvasRef} className="mx-auto block bg-white shadow-md" />
      </div>
    </div>
  );
}
