import { Schema, model } from 'mongoose';

const refreshSessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  familyId: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  revokedAt: { type: Date, default: null },
  replacedByHash: { type: String, default: null },
  userAgent: { type: String, maxlength: 500 },
}, { timestamps: true, versionKey: false });

refreshSessionSchema.index({ familyId: 1, revokedAt: 1 });
export const RefreshSession = model('RefreshSession', refreshSessionSchema);
