# Project Architecture

The repository is organized by responsibility so a contributor can find a feature without scanning a flat source tree.

## Top-level folders

- `frontend/` — the Vite/React application. The browser entry point is `frontend/src/app/main.tsx`.
- `backend/` — server-side code and API handlers. Vercel endpoint handlers live in `backend/api/`; shared authentication, validation, and database access live in `backend/server/`.
- `database/` — database schema and migration-oriented SQL files.
- `config/` — development/tool configuration and environment examples.
- `docs/` — product, design, and architecture documentation.

## Frontend layout

- `frontend/src/app/` — application bootstrap and route selection.
- `frontend/src/features/` — page-level features: `home`, `admin`, and `feedback`.
- `frontend/src/components/` — reusable UI shared across features.
- `frontend/src/hooks/` — reusable React hooks.
- `frontend/src/services/` — browser-side API clients.
- `frontend/src/styles/` — global CSS and theme tokens.

## Root files

The repository root intentionally keeps only package/deployment manifests required by standard tooling: `package.json`, `package-lock.json`, `vercel.json`, and `.gitignore`. Moving those manifests into application folders would require changing the hosting project's root-directory setup.
