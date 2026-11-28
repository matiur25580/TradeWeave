# TradeWeave

**Enterprise Global Trade & Customs Intelligence Platform**

TradeWeave is a multi-tenant platform for coordinating international trade operations across supplier management, procurement, cross-border shipments, customs documentation, trade compliance, landed-cost analysis, and operational intelligence.

> **Current delivery stage:** Milestones 1–2 establish the MERN foundation and enterprise identity/tenant authorization. Milestone 3 adds the supplier directory on the stacked feature branch; it remains under CI/review until its PR is integrated.

## Architecture

| Layer | Technology |
| --- | --- |
| Web | React 19, TypeScript, Vite |
| API | Node.js 22, Express 5, TypeScript |
| Data | MongoDB 8, Mongoose |
| Validation | Zod |
| Quality | ESLint, Prettier, Vitest |
| Infrastructure | Docker, Docker Compose, GitHub Actions |

## Repository layout

```text
apps/
  api/                 Express API, configuration, middleware and tests
  web/                 React application
docker/                API and web container definitions
docs/                  Architecture notes and roadmap
.github/workflows/     CI pipeline
```

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- Docker Desktop / Docker Engine (recommended for MongoDB)

## Local development

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and adjust values if needed.
3. Start MongoDB locally, or run `docker compose up -d mongo`.
4. Start both applications: `npm run dev`

The web app runs at http://localhost:5173 and proxies API requests to http://localhost:4000. The API liveness endpoint is http://localhost:4000/api/v1/health.

Run a complete local quality pass:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run format:check
```

## Docker

Start the complete stack with:

```bash
docker compose up --build
```

The web app is exposed on port 8080, the API on port 4000, and MongoDB on port 27017.

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| NODE_ENV | Runtime mode | development |
| API_PORT | API listen port | 4000 |
| WEB_ORIGIN | Allowed browser origin | http://localhost:5173 |
| MONGODB_URI | MongoDB connection string | mongodb://localhost:27017/tradeweave |
| LOG_LEVEL | Application log verbosity | info |
| AUTH_ACCESS_TOKEN_SECRET | HS256 access-token signing secret (unique, high entropy in production) | development-only default |
| AUTH_ACCESS_TOKEN_TTL | Access-token lifetime | 15m |
| AUTH_REFRESH_TOKEN_DAYS | Refresh-session lifetime in days | 30 |

Never commit a real `.env` file or production secrets.

## Engineering principles

- Strict TypeScript and validated configuration.
- Versioned APIs and consistent error envelopes.
- Request correlation IDs for traceability.
- Security headers, explicit CORS, payload limits, and rate limiting.
- Separate liveness and readiness checks.
- Tenant isolation and authorization will be enforced server-side when identity and domain modules are introduced.

## Identity and organization access

Milestone 2 adds the following API surface:

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Public; creates the first organization and owner membership |
| POST | `/api/v1/auth/login` | Public |
| POST | `/api/v1/auth/refresh` | HttpOnly refresh cookie |
| POST | `/api/v1/auth/logout` | Revokes the current refresh session |
| GET | `/api/v1/auth/me` | Bearer access token |
| GET / POST | `/api/v1/organizations` | Bearer access token |
| GET | `/api/v1/organizations/current` | Bearer token + verified `X-Organization-Id` |
| GET / POST | `/api/v1/organizations/members` | Tenant membership + `members:read/manage` permission |
| PATCH / DELETE | `/api/v1/organizations/members/:membershipId` | Tenant membership + `members:manage` permission |

Organization member provisioning currently supports existing TradeWeave accounts; invitation emails and first-time invite acceptance are future work. See [identity and tenant security](docs/architecture/identity-and-tenancy.md) for the threat model and role boundaries.

## Supplier directory (Milestone 3)\n\nThe supplier API is rooted at `/api/v1/suppliers` and requires a bearer access token plus a verified `X-Organization-Id`. Reads require `trade:read`; writes require `trade:write`. Supplier codes are unique within an organization. Listing supports pagination, text search, and status/type/country filters. Supplier profile changes and lifecycle transitions are recorded in append-only audit events.\n\n| Method | Endpoint | Access |\n| --- | --- | --- |\n| GET | `/api/v1/suppliers` | `trade:read` |\n| POST | `/api/v1/suppliers` | `trade:write` |\n| GET | `/api/v1/suppliers/:supplierId` | `trade:read` |\n| PATCH | `/api/v1/suppliers/:supplierId` | `trade:write` |\n| POST | `/api/v1/suppliers/:supplierId/status` | `trade:write` |\n| GET | `/api/v1/suppliers/:supplierId/history` | `trade:read` |\n\nSupplier document storage, sanctions screening, external registry verification, and procurement workflows remain future milestones.\n\n## Project roadmap

See [docs/roadmap.md](docs/roadmap.md) and [architecture notes](docs/architecture/README.md).

## Security

Please do not disclose vulnerabilities publicly before coordinating a fix. Do not use real customer information or credentials in issues, tests, or example data.
