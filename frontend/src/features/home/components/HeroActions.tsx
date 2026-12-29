import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type {
  PDFDocumentProxy,
  PDFDocumentLoadingTask,
  PDFPageProxy,
  RenderTask,
} from "pdfjs-dist";
import pdfRendererWorkerUrl from "pdfjs-dist/build/pdf.renderer.min.mjs?url";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "./HeroActions.css";

const RESUME_URL = "/Peter_Isaac_CV.pdf";
const RESUME_FILENAME = "Peter_Isaac_CV.pdf";
const DARK_PAPER_RGB = [241, 242, 240] as const;

type PdfStatus = "checking" | "ready" | "error";

export default function HeroActions() {
  const [isOpen, setIsOpen] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>("checking");
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const closeResume = useCallback(() => setIsOpen(false), []);

  const openResume = useCallback(() => {
    setPdfStatus("checking");
    setPdfDocument(null);
    setIsOpen(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    const appRoot = document.getElementById("root");
    const previousInert = appRoot?.inert ?? false;
    document.body.style.overflow = "hidden";
    if (appRoot) appRoot.inert = true;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeResume();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], iframe, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);

      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (appRoot) appRoot.inert = previousInert;
      previousFocusRef.current?.focus();
    };
  }, [closeResume, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | undefined;

    const loadPdf = async () => {
      const pdfjs = await import("pdfjs-dist");
      if (cancelled) return;
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      pdfjs.GlobalWorkerOptions.rendererSrc = pdfRendererWorkerUrl;
      loadingTask = pdfjs.getDocument({ url: RESUME_URL });
      const document = await loadingTask.promise;
      if (!cancelled) {
        setPdfDocument(document);
        setPdfStatus("ready");
      }
    };

    void loadPdf().catch(() => {
      if (!cancelled) setPdfStatus("error");
    });

    return () => {
      cancelled = true;
      if (loadingTask) void loadingTask.destroy();
    };
  }, [isOpen]);

  const reportPdfError = useCallback(() => setPdfStatus("error"), []);

  return (
    <>
      <div className="hero-actions">
        <a
          href="#projects"
          className="hero-actions__link hero-actions__link--work px-6 py-3 rounded-full bg-green-700 dark:bg-green-700 text-white text-sm font-semibold hover:bg-green-800 dark:hover:bg-green-600 transition-colors duration-300"
        >
          <span>View My Work</span>
        </a>
        <button
          type="button"
          className="resume-orb border border-green-200 dark:border-green-900 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors duration-300"
          onClick={openResume}
          aria-label="View my resume"
        >
          <span className="resume-orb__letters" aria-hidden="true">
            Resume
          </span>
        </button>
        <a
          href="#contact"
          className="hero-actions__link hero-actions__link--contact px-6 py-3 rounded-full border border-green-200 dark:border-green-900 text-green-700 dark:text-green-400 text-sm font-semibold hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors duration-300"
        >
          <span>Get In Touch</span>
        </a>
      </div>

      {createPortal(
        isOpen ? (
          <div
            className="resume-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeResume();
            }}
          >
            <section
              className="resume-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Resume viewer"
              tabIndex={-1}
              ref={dialogRef}
            >
              <header className="resume-toolbar">
                <div className="resume-toolbar__controls">
                  <a
                    className="resume-download"
                    href={RESUME_URL}
                    download={RESUME_FILENAME}
                  >
                    <DownloadIcon />
                    Download
                  </a>
                  <button
                    className="resume-close"
                    type="button"
                    aria-label="Close resume viewer"
                    onClick={closeResume}
                    ref={closeButtonRef}
                  >
                    <CloseIcon />
                  </button>
                </div>
              </header>

              <div className="resume-viewer">
                {pdfStatus === "ready" && pdfDocument ? (
                  <ResumePdfDocument
                    document={pdfDocument}
                    onError={reportPdfError}
                  />
                ) : (
                  <div className="resume-viewer__message" role="status">
                    <p className="resume-viewer__message-title">
                      {pdfStatus === "checking"
                        ? "Preparing the document..."
                        : "Unable to display the CV"}
                    </p>
                    <p>
                      {pdfStatus === "checking"
                        ? "Loading the PDF."
                        : "Use the Download button to view the PDF."}
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : null,
        document.body
      )}
    </>
  );
}

function ResumePdfDocument({
  document,
  onError,
}: {
  document: PDFDocumentProxy;
  onError: () => void;
}) {
  const pagesRef = useRef<HTMLDivElement>(null);
  const [pageWidth, setPageWidth] = useState(0);

  useEffect(() => {
    const element = pagesRef.current;
    if (!element) return;

    const observer = new ResizeObserver(() => setPageWidth(element.clientWidth));
    observer.observe(element);
    setPageWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="resume-viewer__pages" ref={pagesRef}>
      {pageWidth > 0 &&
        Array.from({ length: document.numPages }, (_, index) => (
          <ResumePdfPage
            key={index + 1}
            document={document}
            pageNumber={index + 1}
            pageWidth={pageWidth}
            onError={onError}
          />
        ))}
    </div>
  );
}

function ResumePdfPage({
  document,
  pageNumber,
  pageWidth,
  onError,
}: {
  document: PDFDocumentProxy;
  pageNumber: number;
  pageWidth: number;
  onError: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: RenderTask | undefined;

    const renderPage = async () => {
      const page: PDFPageProxy = await document.getPage(pageNumber);
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: pageWidth / baseViewport.width,
      });
      const pixelRatio = window.devicePixelRatio || 1;

      canvas.width = Math.ceil(viewport.width * pixelRatio);
      canvas.height = Math.ceil(viewport.height * pixelRatio);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;

      renderTask = page.render({
        canvas,
        viewport,
        transform: [pixelRatio, 0, 0, pixelRatio, 0, 0],
        background: getComputedStyle(canvas).backgroundColor,
      });
      await renderTask.promise;

      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Unable to access the rendered CV.");

        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = image.data;
        for (let index = 0; index < pixels.length; index += 4) {
          if (
            pixels[index] === 255 &&
            pixels[index + 1] === 255 &&
            pixels[index + 2] === 255
          ) {
            pixels[index] = DARK_PAPER_RGB[0];
            pixels[index + 1] = DARK_PAPER_RGB[1];
            pixels[index + 2] = DARK_PAPER_RGB[2];
          }
        }
        context.putImageData(image, 0, 0);
      }
    };

    void renderPage().catch(() => {
      if (!cancelled) onError();
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [document, onError, pageNumber, pageWidth]);

  return (
    <canvas
      className="resume-viewer__page"
      ref={canvasRef}
      role="img"
      aria-label={`Resume page ${pageNumber} of ${document.numPages}. Download the PDF for selectable text.`}
    />
  );
}

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7M3 11v2h10v-2" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}
