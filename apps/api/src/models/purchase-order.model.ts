import { Schema, model } from 'mongoose';

const lineSchema = new Schema({
  productCode: { type: String, trim: true, maxlength: 64 },
  description: { type: String, trim: true, required: true, minlength: 2, maxlength: 240 },
  quantity: { type: Number, required: true, min: 0.0001, max: 1000000 },
  unitPrice: { type: Number, required: true, min: 0, max: 1000000000 },
  lineTotal: { type: Number, required: true, min: 0 },
}, { _id: false });

const purchaseOrderSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
  purchaseOrderNumber: { type: String, required: true, trim: true, maxlength: 40 },
  status: { type: String, enum: ['draft', 'submitted', 'approved', 'issued', 'acknowledged', 'closed', 'cancelled'], default: 'draft', required: true },
  currency: { type: String, uppercase: true, trim: true, required: true, minlength: 3, maxlength: 3 },
  lines: { type: [lineSchema], required: true, validate: { validator: (items: unknown[]) => items.length >= 1 && items.length <= 100, message: 'A purchase order must contain 1–100 lines.' } },
  subtotal: { type: Number, required: true, min: 0 },
  notes: { type: String, trim: true, maxlength: 2000 },
  expectedDeliveryDate: { type: Date },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  submittedAt: { type: Date },
  approvedAt: { type: Date },
  issuedAt: { type: Date },
  acknowledgedAt: { type: Date },
  closedAt: { type: Date },
  cancelledAt: { type: Date },
}, { timestamps: true, versionKey: false });

purchaseOrderSchema.index({ organizationId: 1, purchaseOrderNumber: 1 }, { unique: true });
purchaseOrderSchema.index({ organizationId: 1, status: 1, createdAt: -1, _id: -1 });
purchaseOrderSchema.index({ organizationId: 1, supplierId: 1, createdAt: -1 });

export const PurchaseOrder = model('PurchaseOrder', purchaseOrderSchema);
