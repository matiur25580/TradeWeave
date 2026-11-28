import { Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireOrganizationContext } from '../middleware/organization-context.js';
import { requirePermission } from '../middleware/require-permission.js';
import { Supplier } from '../models/supplier.model.js';
import { SupplierAuditEvent } from '../models/supplier-audit-event.model.js';

export const supplierRouter = Router();
supplierRouter.use(authenticate, requireOrganizationContext);

const addressSchema = z.object({
  label: z.string().trim().max(40).optional(),
  line1: z.string().trim().min(1).max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(24).optional(),
  countryCode: z.string().trim().regex(/^[a-z]{2}$/i).transform((value) => value.toUpperCase()),
});
const contactSchema = z.object({
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().max(40).optional(),
});
const supplierInput = z.object({
  supplierCode: z.string().trim().regex(/^[a-z0-9][a-z0-9_-]{1,31}$/i).transform((value) => value.toUpperCase()),
  name: z.string().trim().min(2).max(160),
  legalName: z.string().trim().max(200).optional(),
  supplierType: z.enum(['manufacturer', 'distributor', 'service-provider', 'freight-forwarder', 'broker', 'other']),
  countryCode: z.string().trim().regex(/^[a-z]{2}$/i).transform((value) => value.toUpperCase()),
  website: z.string().trim().url().max(2048).optional(),
  taxIdentifier: z.string().trim().max(80).optional(),
  primaryContact: contactSchema.optional(),
  addresses: z.array(addressSchema).max(10).optional(),
  categories: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  notes: z.string().trim().max(2000).optional(),
});
const updateInput = supplierInput.omit({ supplierCode: true }).partial();
const transitions: Record<string, readonly string[]> = {
  draft: ['active', 'archived'],
  active: ['on_hold', 'blocked', 'archived'],
  on_hold: ['active', 'blocked', 'archived'],
  blocked: ['on_hold', 'archived'],
  archived: [],
};
type SupplierRecord = {
  _id: { toString(): string };
  supplierCode?: unknown; name?: unknown; legalName?: unknown; supplierType?: unknown;
  status?: unknown; countryCode?: unknown; website?: unknown; taxIdentifier?: unknown;
  primaryContact?: unknown; addresses?: unknown; categories?: unknown; notes?: unknown;
  createdAt?: unknown; updatedAt?: unknown;
};
const safeSupplier = (supplier: SupplierRecord) => ({
  id: supplier._id.toString(), supplierCode: supplier.supplierCode, name: supplier.name,
  legalName: supplier.legalName, supplierType: supplier.supplierType, status: supplier.status,
  countryCode: supplier.countryCode, website: supplier.website, taxIdentifier: supplier.taxIdentifier,
  primaryContact: supplier.primaryContact, addresses: supplier.addresses, categories: supplier.categories,
  notes: supplier.notes, createdAt: supplier.createdAt, updatedAt: supplier.updatedAt,
});

supplierRouter.get('/', requirePermission('trade:read'), async (req, res) => {
  const parsed = z.object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).optional(),
    status: z.enum(['draft', 'active', 'on_hold', 'blocked', 'archived']).optional(),
    supplierType: z.enum(['manufacturer', 'distributor', 'service-provider', 'freight-forwarder', 'broker', 'other']).optional(),
    countryCode: z.string().trim().regex(/^[a-z]{2}$/i).optional(),
  }).safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid supplier filters or pagination values.', requestId: req.requestId } });
    return;
  }
  const { page, limit, q, status, supplierType, countryCode } = parsed.data;
  const filter: Record<string, unknown> = { organizationId: req.organization?.id };
  if (status) filter.status = status;
  if (supplierType) filter.supplierType = supplierType;
  if (countryCode) filter.countryCode = countryCode.toUpperCase();
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { supplierCode: { $regex: escaped, $options: 'i' } }, { legalName: { $regex: escaped, $options: 'i' } }];
  }
  const [records, total] = await Promise.all([
    Supplier.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Supplier.countDocuments(filter),
  ]);
  res.json({ suppliers: records.map((record) => safeSupplier(record as unknown as SupplierRecord)), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

supplierRouter.post('/', requirePermission('trade:write'), async (req, res) => {
  const parsed = supplierInput.safeParse(req.body);
  if (!parsed.success || !req.organization || !req.auth) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide valid supplier details.', requestId: req.requestId } });
    return;
  }
  const supplier = await Supplier.create({ ...parsed.data, organizationId: req.organization.id, createdBy: req.auth.userId, updatedBy: req.auth.userId });
  await SupplierAuditEvent.create({ organizationId: req.organization.id, supplierId: supplier._id, actorId: req.auth.userId, action: 'supplier.created', changes: { supplierCode: supplier.supplierCode, name: supplier.name }, requestId: req.requestId });
  res.status(201).json({ supplier: safeSupplier(supplier.toObject() as unknown as SupplierRecord) });
});

supplierRouter.get('/:supplierId', requirePermission('trade:read'), async (req, res) => {
  if (!isValidObjectId(req.params.supplierId)) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found.', requestId: req.requestId } });
    return;
  }
  const supplier = await Supplier.findOne({ _id: req.params.supplierId, organizationId: req.organization?.id }).lean();
  if (!supplier) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found in this organization.', requestId: req.requestId } });
    return;
  }
  const history = await SupplierAuditEvent.find({ organizationId: req.organization?.id, supplierId: supplier._id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ supplier: safeSupplier(supplier as unknown as SupplierRecord), history: history.map((event) => ({ id: event._id.toString(), action: event.action, actorId: event.actorId.toString(), changes: event.changes, createdAt: event.createdAt, requestId: event.requestId })) });
});

supplierRouter.patch('/:supplierId', requirePermission('trade:write'), async (req, res) => {
  if (!isValidObjectId(req.params.supplierId)) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found.', requestId: req.requestId } });
    return;
  }
  const parsed = updateInput.safeParse(req.body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0 || !req.auth || !req.organization) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide at least one valid supplier field to update.', requestId: req.requestId } });
    return;
  }
  const supplier = await Supplier.findOne({ _id: req.params.supplierId, organizationId: req.organization.id });
  if (!supplier) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found in this organization.', requestId: req.requestId } });
    return;
  }
  if (supplier.status === 'archived') {
    res.status(409).json({ error: { code: 'SUPPLIER_ARCHIVED', message: 'Archived suppliers cannot be edited.', requestId: req.requestId } });
    return;
  }
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) {
      changes[key] = { from: supplier.get(key), to: value };
      supplier.set(key, value);
    }
  }
  supplier.updatedBy = new Types.ObjectId(req.auth.userId);
  await supplier.save();
  await SupplierAuditEvent.create({ organizationId: req.organization.id, supplierId: supplier._id, actorId: req.auth.userId, action: 'supplier.updated', changes, requestId: req.requestId });
  res.json({ supplier: safeSupplier(supplier.toObject()) });
});

supplierRouter.post('/:supplierId/status', requirePermission('trade:write'), async (req, res) => {
  if (!isValidObjectId(req.params.supplierId)) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found.', requestId: req.requestId } });
    return;
  }
  const parsed = z.object({ status: z.enum(['draft', 'active', 'on_hold', 'blocked', 'archived']) }).safeParse(req.body);
  if (!parsed.success || !req.auth || !req.organization) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a valid supplier status.', requestId: req.requestId } });
    return;
  }
  const supplier = await Supplier.findOne({ _id: req.params.supplierId, organizationId: req.organization.id });
  if (!supplier) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found in this organization.', requestId: req.requestId } });
    return;
  }
  const nextStatus = parsed.data.status;
  if (!transitions[supplier.status]?.includes(nextStatus)) {
    res.status(409).json({ error: { code: 'INVALID_STATUS_TRANSITION', message: `Cannot transition supplier from ${supplier.status} to ${nextStatus}.`, requestId: req.requestId } });
    return;
  }
  const previousStatus = supplier.status;
  supplier.status = nextStatus;
  supplier.updatedBy = new Types.ObjectId(req.auth.userId);
  await supplier.save();
  await SupplierAuditEvent.create({ organizationId: req.organization.id, supplierId: supplier._id, actorId: req.auth.userId, action: 'supplier.status_changed', changes: { status: { from: previousStatus, to: nextStatus } }, requestId: req.requestId });
  res.json({ supplier: safeSupplier(supplier.toObject()) });
});

supplierRouter.get('/:supplierId/history', requirePermission('trade:read'), async (req, res) => {
  if (!isValidObjectId(req.params.supplierId)) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found.', requestId: req.requestId } });
    return;
  }
  const exists = await Supplier.exists({ _id: req.params.supplierId, organizationId: req.organization?.id });
  if (!exists) {
    res.status(404).json({ error: { code: 'SUPPLIER_NOT_FOUND', message: 'Supplier not found in this organization.', requestId: req.requestId } });
    return;
  }
  const history = await SupplierAuditEvent.find({ organizationId: req.organization?.id, supplierId: req.params.supplierId }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ history: history.map((event) => ({ id: event._id.toString(), action: event.action, actorId: event.actorId.toString(), changes: event.changes, createdAt: event.createdAt, requestId: event.requestId })) });
});
