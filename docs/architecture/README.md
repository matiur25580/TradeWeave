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

Helmet supplies secure HTTP headers. CORS is restricted to WEB_ORIGIN. JSON payloads are size-limited, requests receive correlation IDs, and a basic rate limit is applied. Authentication uses verified bearer tokens; organization context is resolved from an active membership and organization record. Permission middleware enforces the role matrix. Supplier and purchase-order domains scope every query by the server-resolved organization. Supplier and purchase-order changes append domain audit events with actor and request correlation IDs.

## Data layer

Mongoose is configured centrally. Mongoose domain schemas use organization-scoped unique and query indexes. Purchase-order records reference active suppliers in the same organization, calculate line totals server-side, and enforce a one-way lifecycle.

## Supplier domain

Supplier records are organization-scoped. Every read and write resolves the authenticated user's active membership before querying by the server-derived organization ID. Supplier codes are unique within an organization, not globally. The supplier lifecycle is explicit (draft, active, on hold, blocked, archived); archived records are immutable through the API. Supplier changes append audit events containing the actor, action, change summary, and request correlation ID.

The API exposes paginated supplier listing with name/code/legal-name search and status, type, and country filters. Supplier evidence/document storage, external registry verification, sanctions screening, and procurement workflows are intentionally deferred.
