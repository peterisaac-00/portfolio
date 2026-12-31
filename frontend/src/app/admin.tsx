import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles/global.css";
import AdminPage from "../features/admin/AdminPage";

/* Dedicated entry for /admin. Loading this page never downloads or renders
   the homepage; its HTML shell is served via the /admin rewrite. */
const rootElement = document.getElementById("root")!;
createRoot(rootElement).render(
  <StrictMode>
    <AdminPage />
  </StrictMode>
);
