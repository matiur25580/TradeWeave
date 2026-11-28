import { Schema, model } from 'mongoose';

const addressSchema = new Schema({
  label: { type: String, trim: true, maxlength: 40, default: 'Primary' },
  line1: { type: String, trim: true, maxlength: 160, required: true },
  line2: { type: String, trim: true, maxlength: 160 },
  city: { type: String, trim: true, maxlength: 100, required: true },
  region: { type: String, trim: true, maxlength: 100 },
  postalCode: { type: String, trim: true, maxlength: 24 },
  countryCode: { type: String, uppercase: true, trim: true, minlength: 2, maxlength: 2, required: true },
}, { _id: false });

const supplierSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  supplierCode: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 32 },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  legalName: { type: String, trim: true, maxlength: 200 },
  supplierType: { type: String, enum: ['manufacturer', 'distributor', 'service-provider', 'freight-forwarder', 'broker', 'other'], required: true },
  status: { type: String, enum: ['draft', 'active', 'on_hold', 'blocked', 'archived'], default: 'draft', index: true },
  countryCode: { type: String, uppercase: true, trim: true, minlength: 2, maxlength: 2, required: true, index: true },
  website: { type: String, trim: true, maxlength: 2048 },
  taxIdentifier: { type: String, trim: true, maxlength: 80 },
  primaryContact: {
    name: { type: String, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
  },
  addresses: { type: [addressSchema], default: [] },
  categories: { type: [String], default: [], validate: { validator: (values: string[]) => values.length <= 20, message: 'A supplier may have at most 20 categories.' } },
  notes: { type: String, trim: true, maxlength: 2000 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, versionKey: false });

supplierSchema.index({ organizationId: 1, supplierCode: 1 }, { unique: true });
supplierSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
supplierSchema.index({ organizationId: 1, countryCode: 1, supplierType: 1 });
supplierSchema.index({ organizationId: 1, name: 1 });

export const Supplier = model('Supplier', supplierSchema);
