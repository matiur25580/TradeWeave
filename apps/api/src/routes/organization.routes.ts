import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireOrganizationContext } from '../middleware/organization-context.js';
import { requirePermission } from '../middleware/require-permission.js';
import { Organization } from '../models/organization.model.js';
import { Membership } from '../models/membership.model.js';
import { User } from '../models/user.model.js';

export const organizationRouter = Router();
organizationRouter.use(authenticate);

organizationRouter.get('/', async (req, res) => {
  const memberships = await Membership.find({ userId: req.auth?.userId, status: 'active' }).populate('organizationId', 'name slug status').lean();
  const organizations = memberships.flatMap((membership) => {
    const organization = membership.organizationId as unknown as { _id: { toString(): string }; name: string; slug: string; status: string } | null;
    return organization?.status === 'active' ? [{ id: organization._id.toString(), name: organization.name, slug: organization.slug, role: membership.role }] : [];
  });
  res.json({ organizations });
});

organizationRouter.post('/', async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2).max(120) }).safeParse(req.body);
  if (!parsed.success || !req.auth) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'A valid organization name is required.', requestId: req.requestId } });
    return;
  }
  const slugBase = parsed.data.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'organization';
  const organization = await Organization.create({ name: parsed.data.name, slug: `${slugBase}-${randomUUID().slice(0, 8)}`, createdBy: req.auth.userId });
  try {
    await Membership.create({ organizationId: organization._id, userId: req.auth.userId, role: 'owner', status: 'active' });
  } catch (error) {
    await Organization.deleteOne({ _id: organization._id });
    throw error;
  }
  res.status(201).json({ organization: { id: organization.id, name: organization.name, slug: organization.slug, role: 'owner' } });
});

organizationRouter.get('/current', requireOrganizationContext, requirePermission('organization:read'), async (req, res) => {
  res.json({ organization: req.organization, membership: req.membership });
});

organizationRouter.get('/members', requireOrganizationContext, requirePermission('members:read'), async (req, res) => {
  const memberships = await Membership.find({ organizationId: req.organization?.id, status: 'active' }).populate('userId', 'name email').lean();
  const members = memberships.map((membership) => {
    const user = membership.userId as unknown as { _id: { toString(): string }; name: string; email: string } | null;
    return user ? { membershipId: membership._id.toString(), userId: user._id.toString(), name: user.name, email: user.email, role: membership.role, joinedAt: membership.joinedAt } : null;
  }).filter((member) => member !== null);
  res.json({ members });
});

organizationRouter.post('/members', requireOrganizationContext, requirePermission('members:manage'), async (req, res) => {
  const parsed = z.object({ email: z.string().email().max(254).transform((value) => value.toLowerCase()), role: z.enum(['admin', 'member', 'viewer']).default('member') }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a valid registered user email and role.', requestId: req.requestId } });
    return;
  }
  const user = await User.findOne({ email: parsed.data.email, status: 'active' }).select('name email');
  if (!user) {
    res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'The user must create a TradeWeave account before being added to an organization.', requestId: req.requestId } });
    return;
  }
  const existing = await Membership.findOne({ organizationId: req.organization?.id, userId: user._id });
  if (existing?.status === 'active') {
    res.status(409).json({ error: { code: 'MEMBERSHIP_ALREADY_EXISTS', message: 'This user is already an active organization member.', requestId: req.requestId } });
    return;
  }
  if (existing) {
    existing.role = parsed.data.role;
    existing.status = 'active';
    existing.set('invitedBy', req.auth?.userId);
    existing.joinedAt = new Date();
    await existing.save();
    res.status(200).json({ membership: { id: existing.id, userId: user.id, name: user.name, email: user.email, role: existing.role } });
    return;
  }
  const membership = await Membership.create({ organizationId: req.organization?.id, userId: user._id, role: parsed.data.role, status: 'active', invitedBy: req.auth?.userId });
  res.status(201).json({ membership: { id: membership.id, userId: user.id, name: user.name, email: user.email, role: membership.role } });
});

organizationRouter.patch('/members/:membershipId/role', requireOrganizationContext, requirePermission('members:manage'), async (req, res) => {
  const parsed = z.object({ role: z.enum(['admin', 'member', 'viewer']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Role must be admin, member, or viewer.', requestId: req.requestId } });
    return;
  }
  const target = await Membership.findOne({ _id: req.params.membershipId, organizationId: req.organization?.id, status: 'active' });
  if (!target) {
    res.status(404).json({ error: { code: 'MEMBERSHIP_NOT_FOUND', message: 'The active membership was not found in this organization.', requestId: req.requestId } });
    return;
  }
  if (target.role === 'owner' && req.membership?.role !== 'owner') {
    res.status(403).json({ error: { code: 'OWNER_ROLE_PROTECTED', message: 'Only an owner can change an owner membership.', requestId: req.requestId } });
    return;
  }
  if (target.role === 'owner') {
    const ownerCount = await Membership.countDocuments({ organizationId: req.organization?.id, role: 'owner', status: 'active' });
    if (ownerCount <= 1) {
      res.status(409).json({ error: { code: 'LAST_OWNER_REQUIRED', message: 'Promote another owner before changing the last owner role.', requestId: req.requestId } });
      return;
    }
  }
  target.role = parsed.data.role;
  await target.save();
  res.json({ membership: { id: target.id, role: target.role } });
});

organizationRouter.delete('/members/:membershipId', requireOrganizationContext, requirePermission('members:manage'), async (req, res) => {
  const target = await Membership.findOne({ _id: req.params.membershipId, organizationId: req.organization?.id, status: 'active' });
  if (!target) {
    res.status(404).json({ error: { code: 'MEMBERSHIP_NOT_FOUND', message: 'The active membership was not found in this organization.', requestId: req.requestId } });
    return;
  }
  if (target.role === 'owner' && req.membership?.role !== 'owner') {
    res.status(403).json({ error: { code: 'OWNER_ROLE_PROTECTED', message: 'Only an owner can remove an owner membership.', requestId: req.requestId } });
    return;
  }
  if (target.role === 'owner') {
    const ownerCount = await Membership.countDocuments({ organizationId: req.organization?.id, role: 'owner', status: 'active' });
    if (ownerCount <= 1) {
      res.status(409).json({ error: { code: 'LAST_OWNER_REQUIRED', message: 'An organization must retain at least one active owner.', requestId: req.requestId } });
      return;
    }
  }
  target.status = 'revoked';
  await target.save();
  res.status(204).send();
});
