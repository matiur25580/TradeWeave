import { Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireOrganizationContext } from '../middleware/organization-context.js';
import { requirePermission } from '../middleware/require-permission.js';
import { PurchaseOrder } from '../models/purchase-order.model.js';
import { PurchaseOrderAuditEvent } from '../models/purchase-order-audit-event.model.js';
import { Supplier } from '../models/supplier.model.js';

export const purchaseOrderRouter = Router();
purchaseOrderRouter.use(authenticate, requireOrganizationContext);

const lineSchema = z.object({
  productCode: z.string().trim().max(64).optional(),
  description: z.string().trim().min(2).max(240),
  quantity: z.number().finite().positive().max(1000000),
  unitPrice: z.number().finite().min(0).max(1000000000),
});
const orderInput = z.object({
  supplierId: z.string().regex(/^[a-f\d]{24}$/i),
  currency: z.string().trim().regex(/^[a-z]{3}$/i).transform((value) => value.toUpperCase()),
  lines: z.array(lineSchema).min(1).max(100),
  notes: z.string().trim().max(2000).optional(),
  expectedDeliveryDate: z.string().datetime().optional(),
});
const updateInput = orderInput.omit({ supplierId: true }).partial();
const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function calculatePurchaseOrderTotals(lines: Array<{ quantity: number; unitPrice: number }>) {
  const normalizedLines = lines.map((line) => ({ ...line, lineTotal: roundMoney(line.quantity * line.unitPrice) }));
  return { lines: normalizedLines, subtotal: roundMoney(normalizedLines.reduce((sum, line) => sum + line.lineTotal, 0)) };
}

export type PurchaseOrderStatus = 'draft' | 'submitted' | 'approved' | 'issued' | 'acknowledged' | 'closed' | 'cancelled';
export type PurchaseOrderAction = 'submit' | 'approve' | 'issue' | 'acknowledge' | 'close' | 'cancel';
export function nextPurchaseOrderStatus(current: PurchaseOrderStatus, action: PurchaseOrderAction): PurchaseOrderStatus | null {
  const transitions: Record<PurchaseOrderAction, Partial<Record<PurchaseOrderStatus, PurchaseOrderStatus>>> = {
    submit: { draft: 'submitted' },
    approve: { submitted: 'approved' },
    issue: { approved: 'issued' },
    acknowledge: { issued: 'acknowledged' },
    close: { acknowledged: 'closed' },
    cancel: { draft: 'cancelled', submitted: 'cancelled', approved: 'cancelled', issued: 'cancelled' },
  };
  return transitions[action][current] ?? null;
}

type PurchaseOrderRecord = {
  _id: { toString(): string };
  supplierId: { toString(): string; _id?: { toString(): string }; name?: string; supplierCode?: string };
  purchaseOrderNumber: string; status: string; currency: string;
  lines: Array<{ description: string; quantity: number; unitPrice: number; lineTotal: number }>;
  subtotal: number; notes?: string | null; expectedDeliveryDate?: Date | null;
  submittedAt?: Date | null; approvedAt?: Date | null; issuedAt?: Date | null; acknowledgedAt?: Date | null;
  closedAt?: Date | null; cancelledAt?: Date | null; createdAt?: Date | null; updatedAt?: Date | null;
};
const safeOrder = (order: PurchaseOrderRecord) => ({
  id: order._id.toString(), purchaseOrderNumber: order.purchaseOrderNumber, supplierId: typeof order.supplierId === 'object' && order.supplierId._id ? order.supplierId._id.toString() : order.supplierId.toString(),
  supplier: order.supplierId && typeof order.supplierId === 'object' && 'name' in order.supplierId && order.supplierId._id ? { id: order.supplierId._id.toString(), name: order.supplierId.name, supplierCode: order.supplierId.supplierCode } : undefined,
  status: order.status, currency: order.currency, lines: order.lines, subtotal: order.subtotal, notes: order.notes,
  expectedDeliveryDate: order.expectedDeliveryDate, submittedAt: order.submittedAt, approvedAt: order.approvedAt,
  issuedAt: order.issuedAt, acknowledgedAt: order.acknowledgedAt, closedAt: order.closedAt,
  cancelledAt: order.cancelledAt, createdAt: order.createdAt, updatedAt: order.updatedAt,
});

purchaseOrderRouter.get('/', requirePermission('trade:read'), async (req, res) => {
  const parsed = z.object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(80).optional(),
    status: z.enum(['draft', 'submitted', 'approved', 'issued', 'acknowledged', 'closed', 'cancelled']).optional(),
    supplierId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  }).safeParse(req.query);
  if (!parsed.success || !req.organization) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid purchase order filters or pagination values.', requestId: req.requestId } });
    return;
  }
  const { page, limit, q, status, supplierId } = parsed.data;
  const filter: Record<string, unknown> = { organizationId: req.organization.id };
  if (status) filter.status = status;
  if (supplierId) filter.supplierId = supplierId;
if (q) filter.purchaseOrderNumber = { $regex: `^${q.replace(/[^a-zA-Z0-9-]/g, '')}`, $options: 'i' };
  const [records, total] = await Promise.all([
    PurchaseOrder.find(filter).populate('supplierId', 'name supplierCode').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    PurchaseOrder.countDocuments(filter),
  ]);
  res.json({ purchaseOrders: records.map((record) => safeOrder(record as unknown as PurchaseOrderRecord)), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

purchaseOrderRouter.post('/', requirePermission('trade:write'), async (req, res) => {
  const parsed = orderInput.safeParse(req.body);
  if (!parsed.success || !req.organization || !req.auth) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a valid supplier, currency and 1–100 purchase order lines.', requestId: req.requestId } });
    return;
  }
  const supplier = await Supplier.findOne({ _id: parsed.data.supplierId, organizationId: req.organization.id, status: 'active' }).select('_id name supplierCode').lean();
  if (!supplier) {
    res.status(422).json({ error: { code: 'SUPPLIER_NOT_AVAILABLE', message: 'Select an active supplier in this organization.', requestId: req.requestId } });
    return;
  }
  const totals = calculatePurchaseOrderTotals(parsed.data.lines);
  const orderId = new Types.ObjectId();
  const year = new Date().getUTCFullYear();
  const purchaseOrderNumber = `TW-PO-${year}-${orderId.toString().slice(-8).toUpperCase()}`;
  const order = await PurchaseOrder.create({
    _id: orderId, organizationId: req.organization.id, supplierId: supplier._id, purchaseOrderNumber,
    currency: parsed.data.currency, lines: totals.lines, subtotal: totals.subtotal, notes: parsed.data.notes,
    expectedDeliveryDate: parsed.data.expectedDeliveryDate ? new Date(parsed.data.expectedDeliveryDate) : undefined,
    createdBy: req.auth.userId, updatedBy: req.auth.userId,
  });
  await PurchaseOrderAuditEvent.create({ organizationId: req.organization.id, purchaseOrderId: order._id, actorId: req.auth.userId, action: 'purchase_order.created', changes: { purchaseOrderNumber, supplierId: supplier._id.toString(), subtotal: totals.subtotal, currency: order.currency }, requestId: req.requestId });
  res.status(201).json({ purchaseOrder: safeOrder({ ...order.toObject(), supplierId: supplier }) });
});

purchaseOrderRouter.get('/:purchaseOrderId', requirePermission('trade:read'), async (req, res) => {
  if (!isValidObjectId(req.params.purchaseOrderId) || !req.organization) {
    res.status(404).json({ error: { code: 'PURCHASE_ORDER_NOT_FOUND', message: 'Purchase order not found.', requestId: req.requestId } });
    return;
  }
  const order = await PurchaseOrder.findOne({ _id: req.params.purchaseOrderId, organizationId: req.organization.id }).populate('supplierId', 'name supplierCode').lean();
  if (!order) {
    res.status(404).json({ error: { code: 'PURCHASE_ORDER_NOT_FOUND', message: 'Purchase order not found in this organization.', requestId: req.requestId } });
    return;
  }
  const history = await PurchaseOrderAuditEvent.find({ organizationId: req.organization.id, purchaseOrderId: order._id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ purchaseOrder: safeOrder(order as unknown as PurchaseOrderRecord), history: history.map((event) => ({ id: event._id.toString(), action: event.action, actorId: event.actorId.toString(), changes: event.changes, createdAt: event.createdAt, requestId: event.requestId })) });
});

purchaseOrderRouter.patch('/:purchaseOrderId', requirePermission('trade:write'), async (req, res) => {
  if (!isValidObjectId(req.params.purchaseOrderId) || !req.organization || !req.auth) {
    res.status(404).json({ error: { code: 'PURCHASE_ORDER_NOT_FOUND', message: 'Purchase order not found.', requestId: req.requestId } });
    return;
  }
  const parsed = updateInput.safeParse(req.body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide valid draft purchase order fields.', requestId: req.requestId } });
    return;
  }
  const order = await PurchaseOrder.findOne({ _id: req.params.purchaseOrderId, organizationId: req.organization.id });
  if (!order) {
    res.status(404).json({ error: { code: 'PURCHASE_ORDER_NOT_FOUND', message: 'Purchase order not found in this organization.', requestId: req.requestId } });
    return;
  }
  if (order.status !== 'draft') {
    res.status(409).json({ error: { code: 'PURCHASE_ORDER_LOCKED', message: 'Only draft purchase orders can be edited.', requestId: req.requestId } });
    return;
  }
  if (parsed.data.lines) {
    const totals = calculatePurchaseOrderTotals(parsed.data.lines);
    order.lines = totals.lines as typeof order.lines;
    order.subtotal = totals.subtotal;
  }
  if (parsed.data.currency) order.currency = parsed.data.currency;
  if (parsed.data.notes !== undefined) order.notes = parsed.data.notes;
  if (parsed.data.expectedDeliveryDate !== undefined) order.expectedDeliveryDate = new Date(parsed.data.expectedDeliveryDate);
  order.updatedBy = new Types.ObjectId(req.auth.userId);
  await order.save();
  await PurchaseOrderAuditEvent.create({ organizationId: req.organization.id, purchaseOrderId: order._id, actorId: req.auth.userId, action: 'purchase_order.updated', changes: { fields: Object.keys(parsed.data) }, requestId: req.requestId });
  res.json({ purchaseOrder: safeOrder(order.toObject() as unknown as PurchaseOrderRecord) });
});

purchaseOrderRouter.post('/:purchaseOrderId/transitions', requirePermission('trade:write'), async (req, res) => {
  if (!isValidObjectId(req.params.purchaseOrderId) || !req.organization || !req.auth || !req.membership) {
    res.status(404).json({ error: { code: 'PURCHASE_ORDER_NOT_FOUND', message: 'Purchase order not found.', requestId: req.requestId } });
    return;
  }
  const parsed = z.object({ action: z.enum(['submit', 'approve', 'issue', 'acknowledge', 'close', 'cancel']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a supported purchase order action.', requestId: req.requestId } });
    return;
  }
  const order = await PurchaseOrder.findOne({ _id: req.params.purchaseOrderId, organizationId: req.organization.id });
  if (!order) {
    res.status(404).json({ error: { code: 'PURCHASE_ORDER_NOT_FOUND', message: 'Purchase order not found in this organization.', requestId: req.requestId } });
    return;
  }
  const action = parsed.data.action;
  if (['approve', 'issue', 'close', 'cancel'].includes(action) && !['owner', 'admin'].includes(req.membership.role)) {
    res.status(403).json({ error: { code: 'PROCUREMENT_APPROVAL_REQUIRED', message: 'An organization owner or admin must perform this action.', requestId: req.requestId } });
    return;
  }
  const nextStatus = nextPurchaseOrderStatus(order.status as PurchaseOrderStatus, action);
  if (!nextStatus) {
    res.status(409).json({ error: { code: 'INVALID_PURCHASE_ORDER_TRANSITION', message: `Cannot ${action} a purchase order in ${order.status} status.`, requestId: req.requestId } });
    return;
  }
  const timestampField: Partial<Record<PurchaseOrderAction, string>> = { submit: 'submittedAt', approve: 'approvedAt', issue: 'issuedAt', acknowledge: 'acknowledgedAt', close: 'closedAt', cancel: 'cancelledAt' };
  const previousStatus = order.status;
  const timestamp = timestampField[action];
  const updated = await PurchaseOrder.findOneAndUpdate(
    { _id: order._id, organizationId: req.organization.id, status: previousStatus },
    { $set: { status: nextStatus, updatedBy: new Types.ObjectId(req.auth.userId), ...(timestamp ? { [timestamp]: new Date() } : {}) } },
    { new: true },
  );
  if (!updated) {
    res.status(409).json({ error: { code: 'PURCHASE_ORDER_STATE_CHANGED', message: 'The purchase order changed concurrently. Refresh and retry the action.', requestId: req.requestId } });
    return;
  }
  await PurchaseOrderAuditEvent.create({ organizationId: req.organization.id, purchaseOrderId: order._id, actorId: req.auth.userId, action: `purchase_order.${action === 'submit' ? 'submitted' : action === 'approve' ? 'approved' : action === 'issue' ? 'issued' : action === 'acknowledge' ? 'acknowledged' : action === 'close' ? 'closed' : 'cancelled'}`, changes: { status: { from: previousStatus, to: nextStatus } }, requestId: req.requestId });
  res.json({ purchaseOrder: safeOrder(updated.toObject() as unknown as PurchaseOrderRecord) });
});
