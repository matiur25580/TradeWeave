import { Schema, model } from 'mongoose';

const purchaseOrderAuditEventSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  purchaseOrderId: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true, index: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ['purchase_order.created', 'purchase_order.updated', 'purchase_order.submitted', 'purchase_order.approved', 'purchase_order.issued', 'purchase_order.acknowledged', 'purchase_order.closed', 'purchase_order.cancelled'], required: true },
  changes: { type: Schema.Types.Mixed, default: {} },
  requestId: { type: String, maxlength: 100 },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

purchaseOrderAuditEventSchema.index({ organizationId: 1, purchaseOrderId: 1, createdAt: -1 });

export const PurchaseOrderAuditEvent = model('PurchaseOrderAuditEvent', purchaseOrderAuditEventSchema);
