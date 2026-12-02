import type { NextFunction, Request, Response } from 'express';
import { Membership } from '../models/membership.model.js';
import { Organization } from '../models/organization.model.js';
import type { OrganizationRole } from '../auth/permissions.js';

export async function requireOrganizationContext(req: Request, res: Response, next: NextFunction): Promise<void> {
  const organizationId = req.header('x-organization-id');
  if (!organizationId || !/^[a-f\d]{24}$/i.test(organizationId)) {
    res.status(400).json({ error: { code: 'ORGANIZATION_CONTEXT_REQUIRED', message: 'Provide a valid X-Organization-Id for this operation.', requestId: req.requestId } });
    return;
  }
  if (!req.auth?.userId) {
    res.status(401).json({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication is required.', requestId: req.requestId } });
    return;
  }
  const membership = await Membership.findOne({ organizationId, userId: req.auth.userId, status: 'active' }).lean();
  if (!membership) {
    res.status(403).json({ error: { code: 'ORGANIZATION_ACCESS_DENIED', message: 'You are not an active member of this organization.', requestId: req.requestId } });
    return;
  }
  const organization = await Organization.findOne({ _id: organizationId, status: 'active' }).lean();
  if (!organization) {
    res.status(404).json({ error: { code: 'ORGANIZATION_NOT_FOUND', message: 'The organization was not found or is unavailable.', requestId: req.requestId } });
    return;
  }
  req.organization = { id: organization._id.toString(), name: organization.name, slug: organization.slug };
  req.membership = { id: membership._id.toString(), role: membership.role as OrganizationRole };
  next();
}
