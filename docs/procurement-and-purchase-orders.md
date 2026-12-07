# Procurement and purchase orders (Milestone 4)

## Scope and boundaries

Milestone 4 introduces a tenant-scoped purchase-order lifecycle linked to the existing supplier directory. It does not introduce requisitions/RFQs, supplier email delivery, carrier booking, payments, customs filing, electronic signatures, or external ERP integration.

## API

All endpoints require a valid bearer access token and an `X-Organization-Id` selecting an active organization membership. The organization ID is a selector only; the server verifies membership and derives the scope for every database query.

- `GET /api/v1/purchase-orders?page=1&limit=20&status=draft&q=TW-PO` — paginated list, optionally filtered by status and purchase-order reference.
- `POST /api/v1/purchase-orders` — create a draft linked to an active supplier in the selected organization.
- `GET /api/v1/purchase-orders/:purchaseOrderId` — detail and up to 50 recent audit events.
- `PATCH /api/v1/purchase-orders/:purchaseOrderId` — edit a draft only.
- `POST /api/v1/purchase-orders/:purchaseOrderId/transitions` — execute one supported lifecycle action.

Creation payload requires `supplierId`, three-letter currency code, and 1–100 lines. Each line has a description, positive quantity, optional product code and non-negative unit price. The API calculates each line total and subtotal using two-decimal rounding; client-supplied totals are ignored. A generated organization-unique reference is assigned at creation. Optional expected delivery date is stored as a UTC timestamp.

## Lifecycle and permissions

```text
draft -> submitted -> approved -> issued -> acknowledged -> closed
  |          |           |          |
  +----------+-----------+----------+-> cancelled
```

- Members with `trade:write` may create/edit drafts, submit them, and acknowledge issued orders.
- Only organization owners/admins may approve, issue, close, or cancel an order.
- Only drafts can be edited. Closed and cancelled records are terminal.
- Invalid or backwards transitions return `409 INVALID_PURCHASE_ORDER_TRANSITION`.
- A supplier must be active and belong to the same organization when a draft is created. Supplier identity cannot be changed after creation.

## Data governance

Purchase orders and audit events include the server-resolved organization ID. Indexes support organization-local reference uniqueness, status/date listing, and supplier history. Audit events are append-only through the application API and record actor, action, state change summary and request ID. This is application-level auditability, not external tamper-proof or legal certification.

The dashboard is a read/write operational interface. No external party is notified and no payment or shipment is initiated by a lifecycle action.
