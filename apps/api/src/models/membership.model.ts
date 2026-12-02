import { Schema, model } from 'mongoose';

const membershipSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['owner', 'admin', 'member', 'viewer'], required: true, default: 'member' },
  status: { type: String, enum: ['active', 'revoked'], required: true, default: 'active', index: true },
  invitedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  joinedAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false });

membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
export const Membership = model('Membership', membershipSchema);
