import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ErrorInfo, ReactNode } from "react";
import { createPortal } from "react-dom";
import "./HeroActions.css";

const RESUME_URL = "/Peter_Isaac_CV.pdf";
const RESUME_FILENAME = "Peter_Isaac_CV.pdf";
const loadResumePdfViewer = () => import("./ResumePdfViewer");
const ResumePdfViewer = lazy(loadResumePdfViewer);

export default function HeroActions() {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const idleWindow = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number }
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let cancelled = false;
    let idleCallbackId: number | undefined;
    let timeoutId: number | undefined;

    const warmResumeViewer = () => {
      if (cancelled) return;
      void loadResumePdfViewer()
        .then((viewer) => viewer.preloadResumePdfWorker())
        .catch(() => {
          // The modal's normal lazy load reports failures when the viewer opens.
        });
    };

    if (idleWindow.requestIdleCallback) {
      idleCallbackId = idleWindow.requestIdleCallback(warmResumeViewer, {
        timeout: 3000,
      });
    } else {
      timeoutId = window.setTimeout(warmResumeViewer, 1800);
    }

    return () => {
      cancelled = true;
      if (idleCallbackId !== undefined && idleWindow.cancelIdleCallback) {
        idleWindow.cancelIdleCallback(idleCallbackId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  const closeResume = useCallback(() => setIsOpen(false), []);
  const openResume = useCallback(() => setIsOpen(true), []);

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
          aria-haspopup="dialog"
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

      {isOpen && typeof document !== "undefined"
        ? createPortal(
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
              aria-labelledby="resume-dialog-title"
              tabIndex={-1}
              ref={dialogRef}
            >
              <h2 id="resume-dialog-title" className="sr-only">
                Peter Isaac — Resume
              </h2>
              <header className="resume-toolbar">
                <div className="resume-toolbar__controls">
                  <a
                    className="resume-download"
                    href={RESUME_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open full CV
                  </a>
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
                <ResumePdfErrorBoundary fallback={<ResumePdfFallback />}>
                  <Suspense
                    fallback={
                      <div className="resume-viewer__loading" role="status">
                        Loading CV preview…
                      </div>
                    }
                  >
                    <ResumePdfViewer file={RESUME_URL} />
                  </Suspense>
                </ResumePdfErrorBoundary>
              </div>
            </section>
          </div>,
          document.body
        )
        : null}
    </>
  );
}

function ResumePdfFallback() {
  return (
    <div className="resume-viewer__fallback" role="alert">
      <p>
        PDF preview isn't available in this browser. Download the CV instead.
      </p>
    </div>
  );
}

type ResumePdfErrorBoundaryProps = {
  children: ReactNode;
  fallback: ReactNode;
};

type ResumePdfErrorBoundaryState = {
  hasError: boolean;
};

class ResumePdfErrorBoundary extends Component<
  ResumePdfErrorBoundaryProps,
  ResumePdfErrorBoundaryState
> {
  state: ResumePdfErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ResumePdfErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Failed to render CV preview.", error, errorInfo.componentStack);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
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
