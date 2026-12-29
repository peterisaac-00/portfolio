import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./HeroActions.css";

const RESUME_URL = "/Peter_Isaac_CV.pdf";
const RESUME_FILENAME = "Peter_Isaac_CV.pdf";

export default function HeroActions() {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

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
                    <ExternalIcon />
                    Open in new tab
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
                {/* Native browser PDF viewer: zero JavaScript bundle, selectable
                    text, zoom/search, and a graceful fallback for browsers that
                    cannot embed PDFs. */}
                <iframe
                  className="resume-viewer__frame"
                  src={`${RESUME_URL}#view=FitH`}
                  title="Peter Isaac — Resume (PDF)"
                >
                  <p>
                    Your browser cannot display PDFs inline.{" "}
                    <a href={RESUME_URL} target="_blank" rel="noopener noreferrer">
                      Open the resume in a new tab
                    </a>
                    .
                  </p>
                </iframe>
                <div className="resume-viewer__fallback">
                  <p>
                    PDF preview isn't available in this browser. Open or
                    download the CV instead.
                  </p>
                  <div className="resume-viewer__fallback-actions">
                    <a
                      className="resume-download"
                      href={RESUME_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalIcon />
                      Open CV
                    </a>
                    <a
                      className="resume-download"
                      href={RESUME_URL}
                      download={RESUME_FILENAME}
                    >
                      <DownloadIcon />
                      Download
                    </a>
                  </div>
                </div>
              </div>
            </section>
          </div>,
          document.body
        )
        : null}
    </>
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

function ExternalIcon() {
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
      <path d="M9.5 2.5h4v4M13.5 2.5 7.5 8.5M12 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" />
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
