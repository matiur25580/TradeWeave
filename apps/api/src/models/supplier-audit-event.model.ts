import { Schema, model } from 'mongoose';

const supplierAuditEventSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ['supplier.created', 'supplier.updated', 'supplier.status_changed'], required: true },
  changes: { type: Schema.Types.Mixed, default: {} },
  requestId: { type: String, maxlength: 100 },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

supplierAuditEventSchema.index({ organizationId: 1, supplierId: 1, createdAt: -1 });

export const SupplierAuditEvent = model('SupplierAuditEvent', supplierAuditEventSchema);
