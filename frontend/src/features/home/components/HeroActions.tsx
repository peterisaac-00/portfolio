import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import "./HeroActions.css";

const RESUME_URL = "/Peter_Isaac_CV.pdf";
const RESUME_FILENAME = "Peter_Isaac_CV.pdf";
const TERMINAL_MESSAGES = [
  "Initializing resume...",
  `Loading ${RESUME_FILENAME}`,
  "File ready.",
];

type ModalStage = "closed" | "loading" | "viewer";
type PdfStatus = "checking" | "ready" | "error";

export default function HeroActions() {
  const reduceMotion = useReducedMotion();
  const [modalStage, setModalStage] = useState<ModalStage>("closed");
  const [completedMessages, setCompletedMessages] = useState<string[]>([]);
  const [activeMessage, setActiveMessage] = useState("");
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>("checking");
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isOpen = modalStage !== "closed";

  const closeResume = useCallback(() => setModalStage("closed"), []);

  const openResume = useCallback(() => {
    setCompletedMessages([]);
    setActiveMessage("");
    setPdfStatus("checking");
    setModalStage("loading");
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
    if (modalStage !== "loading") return;

    let cancelled = false;
    let timeoutId: number | undefined;
    const wait = (milliseconds: number) =>
      new Promise<void>((resolve) => {
        timeoutId = window.setTimeout(resolve, milliseconds);
      });

    const playLoadingSequence = async () => {
      if (reduceMotion) {
        setCompletedMessages(TERMINAL_MESSAGES);
        await wait(300);
      } else {
        for (const message of TERMINAL_MESSAGES) {
          let length = 0;
          while (length < message.length) {
            await wait(8);
            if (cancelled) return;
            length += 1;
            setActiveMessage(message.slice(0, length));
          }

          setCompletedMessages((current) => [...current, message]);
          setActiveMessage("");
          if (message !== TERMINAL_MESSAGES[TERMINAL_MESSAGES.length - 1]) {
            await wait(140);
            if (cancelled) return;
          }
        }
        await wait(248);
      }

      if (!cancelled) setModalStage("viewer");
    };

    void playLoadingSequence();
    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [modalStage, reduceMotion]);

  useEffect(() => {
    if (modalStage !== "viewer") return;

    const controller = new AbortController();

    fetch(RESUME_URL, { method: "HEAD", signal: controller.signal })
      .then((response) => {
        const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
        if (
          !response.ok ||
          (!contentType.includes("application/pdf") &&
            !contentType.includes("application/octet-stream"))
        ) {
          throw new Error("Resume PDF is unavailable.");
        }
        setPdfStatus("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setPdfStatus("error");
      });

    return () => controller.abort();
  }, [modalStage]);

  return (
    <>
      <div className="hero-actions">
        <a
          href="#skills"
          className="hero-actions__link hero-actions__link--work px-6 py-3 rounded-full bg-green-700 dark:bg-green-700 text-white text-sm font-semibold hover:bg-green-800 dark:hover:bg-green-600 transition-colors duration-300"
        >
          <span>Explore Skills</span>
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
        <AnimatePresence>
          {isOpen && (
            <motion.div
              className="resume-backdrop"
              key="resume-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeResume();
              }}
            >
              <motion.section
                className="resume-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="resume-dialog-title"
                tabIndex={-1}
                ref={dialogRef}
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.99 }}
                transition={{ duration: reduceMotion ? 0 : 0.22 }}
              >
                <header className="resume-toolbar">
                  <h2 className="resume-toolbar__title" id="resume-dialog-title">
                    <span className="resume-toolbar__indicator" aria-hidden="true" />
                    <span title={RESUME_FILENAME}>{RESUME_FILENAME}</span>
                  </h2>
                  <div className="resume-toolbar__controls">
                    {pdfStatus === "ready" ? (
                      <a
                        className="resume-download"
                        href={RESUME_URL}
                        download={RESUME_FILENAME}
                      >
                        <DownloadIcon />
                        Download
                      </a>
                    ) : (
                      <button className="resume-download" type="button" disabled>
                        <DownloadIcon />
                        Download
                      </button>
                    )}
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

                {modalStage === "loading" ? (
                  <div className="resume-terminal">
                    <div className="resume-terminal__messages" aria-live="polite">
                      {completedMessages.map((message, index) => (
                        <p key={`${index}-${message}`}>
                          <span className="resume-terminal__prompt">&gt;</span> {message}
                        </p>
                      ))}
                      {activeMessage && (
                        <p>
                          <span className="resume-terminal__prompt">&gt;</span> {activeMessage}
                          <span className="resume-terminal__cursor" aria-hidden="true" />
                        </p>
                      )}
                      {!activeMessage && completedMessages.length === 0 && (
                        <p>
                          <span className="resume-terminal__prompt">&gt;</span>
                          <span className="resume-terminal__cursor" aria-hidden="true" />
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="resume-viewer">
                    {pdfStatus === "ready" ? (
                      <iframe
                        className="resume-viewer__frame"
                        title={RESUME_FILENAME}
                        src={`${RESUME_URL}#toolbar=0&navpanes=0`}
                      />
                    ) : (
                      <div className="resume-viewer__message" role="status">
                        <p className="resume-viewer__message-title">
                          {pdfStatus === "checking"
                            ? "Preparing the document..."
                            : "Resume PDF not found"}
                        </p>
                        <p>
                          {pdfStatus === "checking"
                            ? "Checking that the PDF is available."
                            : `The resume has not been uploaded yet.`}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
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
