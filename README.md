# TradeWeave

**Enterprise Global Trade & Customs Intelligence Platform**

TradeWeave is a TypeScript MERN platform direction for coordinating international trade operations across supplier relationships, procurement, cross-border shipments, customs documentation, trade compliance, landed-cost analysis, and operational intelligence.

Its long-term goal is to provide enterprises with a governed workspace for trade data and operational workflows while preserving organization boundaries, traceability, and human review.

> **Repository status (November 29, 2026):** Milestone 1 — the enterprise MERN foundation — is integrated into `main`. Milestone 2 identity/tenant authorization and Milestone 3 supplier directory are being delivered together in open draft PR #4. PR #4 is not merged. The current `main` branch therefore does not yet include authentication, organization administration, or supplier-management APIs. This README distinguishes implemented foundation from proposed work and roadmap concepts.

## Product vision

Global trade involves multiple organizations, suppliers, purchase orders, logistics providers, transport legs, documents, jurisdictions, and financial components. TradeWeave aims to make these relationships easier to coordinate and review without claiming to replace customs authorities, legal advisors, banks, carriers, or regulated trade systems.

**Intended users**
- Import/export operations teams coordinating orders and cross-border movement
- Procurement and supplier-management teams maintaining commercial relationships
- Trade-compliance professionals organizing evidence and review workflows
- Logistics teams monitoring shipment milestones and exceptions
- Finance teams analyzing landed-cost components and invoice readiness
- Enterprise administrators managing organization access and auditability

These are target personas for the product direction, not a statement that all role-specific workspaces are implemented.

## Dashboard concept gallery

The 12 original SVGs below are **illustrative design mockups**, not screenshots of a deployed application. All example values, supplier names, order IDs, countries, statuses, charts, and percentages are synthetic. Most domain screens describe future roadmap capabilities; they are not currently available in `main`. No live shipment, customs, banking, supplier-screening, or regulatory data is represented.

### 01. Global Trade Command Center

Portfolio-level concept for reviewing trade lanes, supplier readiness, shipment milestones, and operational exceptions.

<img src="docs/readme-dashboard/01-global-trade-command-center.svg" alt="Illustrative TradeWeave global trade command center" width="100%" />

### 02. Supplier Network Directory

Supplier master-data workspace. A tenant-scoped supplier registry is included in open PR #4, not yet in main.

<img src="docs/readme-dashboard/02-supplier-network-directory.svg" alt="Illustrative TradeWeave supplier network directory" width="100%" />

### 03. Sourcing & Procurement Hub

Roadmap concept for requisitions, RFQs, quote comparison, and purchase-order governance.

<img src="docs/readme-dashboard/03-sourcing-and-procurement-hub.svg" alt="Illustrative TradeWeave sourcing and procurement hub" width="100%" />

### 04. Purchase Order Lifecycle

Illustrative purchase-order lifecycle, approvals, supplier confirmation, and amendment history.

<img src="docs/readme-dashboard/04-purchase-order-lifecycle.svg" alt="Illustrative TradeWeave purchase order lifecycle" width="100%" />

### 05. Shipment Orchestration Timeline

Future shipment planning and milestone visibility concept. There is no carrier or live tracking integration in the current main branch.

<img src="docs/readme-dashboard/05-shipment-orchestration-timeline.svg" alt="Illustrative TradeWeave shipment orchestration timeline" width="100%" />

### 06. Customs Document Workbench

Proposed document checklist and evidence workspace for cross-border declarations.

<img src="docs/readme-dashboard/06-customs-document-workbench.svg" alt="Illustrative TradeWeave customs document workbench" width="100%" />

### 07. Trade Compliance Screening

Roadmap concept for human-reviewed trade compliance checks and case evidence. It does not perform regulated screening or legal determinations.

<img src="docs/readme-dashboard/07-trade-compliance-screening.svg" alt="Illustrative TradeWeave trade compliance screening" width="100%" />

### 08. Landed-Cost Intelligence

Future cost model concept covering freight, duties, insurance, fees, and allocation assumptions.

<img src="docs/readme-dashboard/08-landed-cost-intelligence.svg" alt="Illustrative TradeWeave landed cost intelligence" width="100%" />

### 09. Trade Finance & Payables

Proposed financial coordination view. It does not initiate payments, connect to banks, or execute foreign-exchange transactions.

<img src="docs/readme-dashboard/09-trade-finance-and-payables.svg" alt="Illustrative TradeWeave trade finance and payables" width="100%" />

### 10. Origin & Product Classification

Illustrative concept for product classification, country-of-origin records, and supporting evidence.

<img src="docs/readme-dashboard/10-origin-and-product-classification.svg" alt="Illustrative TradeWeave origin and product classification" width="100%" />

### 11. Trade Risk & Exception Desk

Future exception management view with explicit ownership, evidence review, and human decision checkpoints.

<img src="docs/readme-dashboard/11-trade-risk-and-exceptions.svg" alt="Illustrative TradeWeave trade risk and exception desk" width="100%" />

### 12. Tenant Governance & Audit

Proposed enterprise access governance and traceable administration for trade operations.

<img src="docs/readme-dashboard/12-tenant-governance-and-audit.svg" alt="Illustrative TradeWeave tenant governance and audit" width="100%" />

## Current implementation on `main`

Milestone 1 provides the enterprise application foundation:

- npm workspaces separating `apps/api` and `apps/web`
- React 19, TypeScript, and Vite browser application
- Node.js 22, Express 5, and TypeScript API
- MongoDB 8 connectivity through Mongoose
- Zod-based environment validation
- Versioned API base path and health/readiness endpoints
- Centralized request IDs, safe error handling, and not-found handling
- Helmet security headers, explicit CORS origin, compression, JSON body-size limit, and API rate limiting
- Dockerfiles and Docker Compose for local web, API, and MongoDB services
- ESLint, Prettier, Vitest, TypeScript checks, and GitHub Actions CI

The current web page is a foundation preview that checks API liveness. Its supplier, shipment, and compliance tiles are product direction, not connected operational features.

### API endpoints on main

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/v1` | API name and version |
| GET | `/api/v1/health` | Process liveness |
| GET | `/api/v1/health/ready` | Readiness including MongoDB connectivity |

Authentication, tenant context, supplier CRUD, shipment workflows, customs documents, and trade-compliance endpoints are not present in main.

## Milestone delivery status

| Milestone | Scope | Repository status |
| --- | --- | --- |
| M1 — Enterprise foundation | MERN workspaces, API/web, MongoDB, local containers, security baseline, tests and CI | Integrated into `main` via PR #1 |
| M2 — Identity & tenant authorization | Password hashing, JWT access tokens, rotating refresh sessions, organizations, memberships, roles, tenant middleware | Included in open draft PR #4; not merged |
| M3 — Supplier directory | Tenant-scoped supplier records, organization-local supplier codes, search/filter/pagination, status lifecycle, audit events and UI | Included in open draft PR #4; not merged |
| M4 — Procurement & purchase orders | Requisitions, sourcing, purchase-order lifecycle | Roadmap |
| M5 — Shipment orchestration | Shipment records, carrier milestones, event timeline | Roadmap |
| M6 — Customs & trade compliance | Customs document packs, evidence, compliance review | Roadmap |
| M7 — Landed-cost intelligence | Duties, freight, insurance, allocation and reconciliation | Roadmap |
| M8 — Operational intelligence | Dashboards, auditability and hardening | Roadmap |

PR #2 (identity) and PR #3 (supplier directory) were merged into their parent feature branches, not into `main`. PR #4 is the integration PR that publishes M2 and M3 together on top of M1. Preserve this dependency chain when adding later milestones.

### Proposed M2 — Identity and tenant authorization

The open PR #4 proposes:
- bcrypt password hashing and short-lived HS256 JWT access tokens
- opaque refresh tokens stored as SHA-256 hashes, with rotation and reuse detection
- HttpOnly refresh cookies and session revocation
- Organization creation and active memberships
- Server-side organization context resolution using a client organization selector
- Role-based permissions for owner, admin, member, and viewer
- Authenticated web session and organization/member management APIs

The proposal does not include email verification, password reset, MFA, SSO, SCIM, or a production identity-provider integration. Do not treat M2 as part of main until PR #4 is merged.

### Proposed M3 — Tenant-scoped supplier directory

The same open PR #4 proposes:
- Supplier records scoped to the resolved organization
- Organization-local supplier codes and uniqueness constraints
- Supplier identity, legal name, type, contact and address metadata
- Draft, active, on-hold, blocked, and archived lifecycle states
- Bounded pagination and search/filter by relevant supplier fields
- Update/archive workflows with organization-scoped audit events
- Supplier management API and initial UI

Supplier evidence/document storage, external registry verification, sanctions screening, and procurement workflows are explicitly deferred in the PR notes. The current default branch does not yet include this supplier module.

## Product roadmap

After identity, tenancy, and supplier directory are integrated and validated, the intended domain roadmap is:

1. Procurement requisitions, RFQs, sourcing events, and purchase orders
2. Shipment records, route legs, carrier milestones, and exception timelines
3. Customs documentation checklists and evidence references
4. Trade-compliance review workflows with human decisions
5. Product classification and origin evidence management
6. Landed-cost scenarios with explicit assumptions and currency inputs
7. Invoice matching and reconciliation support
8. Organization-scoped operational dashboards and audit reporting
9. Carefully governed external integrations and workflow automation

Live customs filing, carrier booking, bank payment initiation, sanctions adjudication, legal advice, and automated regulatory decisions are not delivered capabilities.

## Technology stack

The following stack is verified from the current `main` manifests:

| Layer | Technology |
| --- | --- |
| Language | TypeScript 5.9 |
| Frontend | React 19, Vite 7 |
| Backend | Node.js 22, Express 5 |
| Database | MongoDB 8, Mongoose 8 |
| Validation | Zod 4 |
| Quality | ESLint 9, Prettier 3, Vitest 5 |
| Infrastructure | Docker, Docker Compose |
| CI | GitHub Actions |

Authentication libraries and supplier-domain dependencies are introduced in the open M2/M3 PR stack, not in main.

## Local development

### Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- Docker Desktop / Docker Engine, or a local MongoDB 8 instance

### Install and configure

```bash
git clone https://github.com/matiur25580/TradeWeave.git
cd TradeWeave
npm install
cp .env.example .env
```

The default `.env.example` contains:

| Variable | Purpose | Default |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode | `development` |
| `API_PORT` | API listen port | `4000` |
| `WEB_ORIGIN` | Allowed browser origin | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection | `mongodb://localhost:27017/tradeweave` |
| `LOG_LEVEL` | Application log verbosity | `info` |

Never commit real credentials or production secrets.

### Run locally

Start MongoDB, then:

```bash
npm run dev
```

- Web development server: `http://localhost:5173`
- API: `http://localhost:4000`
- API liveness: `http://localhost:4000/api/v1/health`
- API readiness: `http://localhost:4000/api/v1/health/ready`

### Run with Docker

```bash
docker compose up --build
```

The Compose stack exposes the web application on port `8080`, API on `4000`, and MongoDB on `27017`.

## Quality checks

Run the repository checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run format:check
```

The GitHub Actions CI workflow runs TypeScript checks, lint, tests, and production builds on supported pushes and pull requests. The dependency audit is reported as a non-blocking diagnostic in the workflow; do not interpret that step alone as proof that the dependency tree has no advisories. Check the live Actions run for the exact commit before relying on a CI result.

## Security and operational boundaries

- Keep tenant resolution and authorization server-side; a client-supplied organization ID is only a context selector, never proof of access.
- Scope every organization-owned record and query by the verified organization context.
- Keep supplier, shipment, and customs evidence access auditable.
- Validate uploaded evidence metadata and content boundaries before adding any file-storage integration.
- Treat classification, origin, sanctions, customs, and landed-cost outputs as review support requiring accountable human oversight.
- Do not expose credentials, customer documents, or sensitive shipment details in logs or public test fixtures.
- TradeWeave is a portfolio software project, not a customs authority, licensed legal service, bank, carrier, or certified trade-compliance system.

## Contributing

Milestones are developed through pull requests. Preserve the dependency order: M1 is on `main`; M2 and M3 are integrated in open PR #4; procurement and later trade-domain milestones should build on the integrated foundation. Keep implementation claims aligned with merged code and verified CI.

## License

No license is currently declared in the repository. Until a license is added, do not assume permission for unrestricted reuse or redistribution.
