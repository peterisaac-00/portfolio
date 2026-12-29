import { useCallback, useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

const workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();
pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

export function preloadResumePdfWorker() {
  if (pdfjs.GlobalWorkerOptions.workerPort) return;

  try {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(workerSrc, {
      type: "module",
    });
  } catch {
    // PDF.js will create its normal worker when the CV is opened.
  }
}

type Viewport = {
  width: number;
  devicePixelRatio: number;
};

export default function ResumePdfViewer({ file }: { file: string }) {
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>({
    width: 0,
    devicePixelRatio: 1,
  });
  const [pageCount, setPageCount] = useState(0);
  const [renderedPageCount, setRenderedPageCount] = useState(0);
  const [hasError, setHasError] = useState(false);

  const handleDocumentLoad = useCallback(
    ({ numPages }: { numPages: number }) => setPageCount(numPages),
    []
  );
  const handleError = useCallback((error: Error) => {
    console.error("Failed to render CV preview.", error);
    setHasError(true);
  }, []);
  const handlePageRender = useCallback(() => {
    setRenderedPageCount((count) => count + 1);
  }, []);

  useEffect(() => {
    const pageContainer = pageContainerRef.current;
    if (!pageContainer) return;

    const updateViewport = () => {
      const width = Math.floor(pageContainer.clientWidth);
      const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      setViewport((current) =>
        current.width === width && current.devicePixelRatio === devicePixelRatio
          ? current
          : { width, devicePixelRatio }
      );
    };

    updateViewport();
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(updateViewport);
    resizeObserver?.observe(pageContainer);
    window.addEventListener("resize", updateViewport);
    window.addEventListener("orientationchange", updateViewport);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("orientationchange", updateViewport);
    };
  }, []);

  return (
    <div className="resume-pdf-viewer">
      <div className="resume-pdf-viewer__content">
        {hasError ? (
          <div className="resume-viewer__fallback" role="alert">
            <p>
              PDF preview isn't available in this browser. Download the CV
              instead.
            </p>
          </div>
        ) : (
          <Document
            file={file}
            onLoadSuccess={handleDocumentLoad}
            onLoadError={handleError}
          >
            <div
              className="resume-pdf-viewer__pages"
              ref={pageContainerRef}
            >
              {pageCount > 0 && viewport.width > 0
                ? Array.from({ length: pageCount }, (_, index) => {
                    const pageNumber = index + 1;
                    return (
                      <Page
                        key={`resume-page-${pageNumber}`}
                        pageNumber={pageNumber}
                        width={viewport.width}
                        devicePixelRatio={viewport.devicePixelRatio}
                        renderAnnotationLayer
                        renderTextLayer
                        onRenderSuccess={handlePageRender}
                        onRenderError={handleError}
                      />
                    );
                  })
                : null}
              {renderedPageCount === 0 && (
                <div className="resume-viewer__loading" role="status">
                  Loading CV preview…
                </div>
              )}
            </div>
          </Document>
        )}
      </div>
    </div>
  );
}
