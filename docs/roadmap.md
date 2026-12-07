# TradeWeave delivery roadmap

- [x] Milestone 1 — Enterprise MERN foundation (merged into `main`, PR #1)
- [x] Milestone 2 — Enterprise identity, organization membership, and tenant-aware authorization (merged into `main`, PR #4)
- [x] Milestone 3 — Tenant-scoped supplier directory with lifecycle, filters, indexes, audit history and UI (merged into `main`, PR #4)
- [ ] Milestone 4 — Procurement and purchase-order lifecycle (feature branch implementation; pending CI verification and merge)
- [ ] Milestone 5 — Shipment orchestration and event timeline
- [ ] Milestone 6 — Customs documentation and trade-compliance workflows
- [ ] Milestone 7 — Landed-cost intelligence and financial reconciliation
- [ ] Milestone 8 — Operational dashboards, auditability, and hardening

## Milestone 4 scope

- Tenant-scoped purchase-order records linked only to active suppliers in the same organization
- Organization-unique human-readable purchase-order references
- Server-calculated line totals and order subtotal; 1–100 lines per order
- Draft editing, submit, owner/admin approval, issue, supplier acknowledgement, closeout and controlled cancellation
- Immutable-through-API purchase-order audit history with actor and request correlation
- Paginated, status-filtered list and detail APIs
- Authenticated procurement workspace with supplier selection, draft creation and lifecycle actions

A milestone is marked complete only after implementation, exact-head CI verification and merge. This milestone does not include supplier transmission, carrier integration, payments, customs filing, or legally binding electronic signatures.
