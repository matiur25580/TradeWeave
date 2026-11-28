# Architecture baseline

## Workspace boundaries

- apps/web: browser application (React + TypeScript + Vite).
- apps/api: HTTP API (Express + TypeScript).
- packages: reserved for shared, framework-agnostic contracts and utilities.

## API conventions

- Versioned routes are rooted at /api/v1.
- Responses use JSON.
- Errors expose a stable code, safe message, and requestId.
- Liveness and readiness are separate: /health checks process availability; /health/ready includes MongoDB connectivity.

## Security baseline

Helmet supplies secure HTTP headers. CORS is restricted to WEB_ORIGIN. JSON payloads are size-limited, requests receive correlation IDs, and a basic rate limit is applied. Authentication, tenant resolution, authorization, audit events, and domain-specific validation are intentionally deferred to later milestones rather than represented as implemented.

## Data layer

Mongoose is configured centrally. Domain schemas and tenant-scoped indexes will be added with the relevant domain milestones.
