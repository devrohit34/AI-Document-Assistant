'use client';

import * as React from 'react';

interface PdfViewerProps {
  url: string;
  highlightText?: string;
}

export function PdfViewer({ url, highlightText }: PdfViewerProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!url) return;
    let cancelled = false;

    (async () => {
      const pdfjs: any = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.worker.min.mjs`;
      if (cancelled || !containerRef.current) return;

      const loadingTask = pdfjs.getDocument(url);
      const pdf = await loadingTask.promise;
      const container = containerRef.current;
      container.innerHTML = '';

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.className = 'mb-4 shadow-sm';
        canvas.dataset.pageNumber = String(i);
        container.appendChild(canvas);
        await page.render({ canvasContext: ctx, viewport }).promise;

        if (highlightText) {
          const textContent = await page.getTextContent();
          const matches: any[] = [];
          for (const item of textContent.items) {
            if ('str' in item && item.str.toLowerCase().includes(highlightText.toLowerCase())) {
              matches.push(item);
            }
          }
          const overlay = document.createElement('div');
          overlay.className = 'pointer-events-none absolute';
          overlay.style.left = '0';
          overlay.style.top = '0';
          for (const m of matches) {
            const tx = pdfjs.Util.transform(viewport.transform, m.transform);
            const div = document.createElement('div');
            div.className = 'absolute rounded bg-yellow-300/50';
            div.style.left = `${tx[4]}px`;
            div.style.top = `${tx[5] - (m.height * viewport.scale * 0.8)}px`;
            div.style.width = `${m.width * viewport.scale}px`;
            div.style.height = `${m.height * viewport.scale}px`;
            overlay.appendChild(div);
          }
          const wrapper = canvas.parentElement;
          if (wrapper) {
            wrapper.style.position = 'relative';
            wrapper.appendChild(overlay);
          }
        }
      }
    })();

    return () => { cancelled = true; };
  }, [url, highlightText]);

  return <div ref={containerRef} className="flex flex-col items-center" />;
}
