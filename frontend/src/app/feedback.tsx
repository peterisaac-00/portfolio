import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles/global.css";
import FeedbackPage from "../features/feedback/FeedbackPage";

/* Dedicated entry for /feedback. Loading this page never downloads or renders
   the homepage; its HTML shell is served via the /feedback rewrite. */
const rootElement = document.getElementById("root")!;
createRoot(rootElement).render(
  <StrictMode>
    <FeedbackPage />
  </StrictMode>
);
