import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';

const { membershipFindOne, organizationFindOne } = vi.hoisted(() => ({ membershipFindOne: vi.fn(), organizationFindOne: vi.fn() }));
vi.mock('../models/membership.model.js', () => ({ Membership: { findOne: membershipFindOne } }));
vi.mock('../models/organization.model.js', () => ({ Organization: { findOne: organizationFindOne } }));

import { requireOrganizationContext } from './organization-context.js';

function makeResponse() {
  const response = {
    statusCode: 200,
    payload: undefined as unknown,
    status(code: number) { this.statusCode = code; return this; },
    json(payload: unknown) { this.payload = payload; return this; },
  };
  return response;
}
function makeRequest(organizationId?: string) {
  return {
    auth: { userId: '507f1f77bcf86cd799439011', email: 'member@example.com' },
    requestId: 'request-test',
    header: (name: string) => name.toLowerCase() === 'x-organization-id' ? organizationId : undefined,
  } as unknown as Request;
}

describe('organization context isolation', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('requires an explicit valid organization context', async () => {
    const response = makeResponse();
    const next = vi.fn() as NextFunction;
    await requireOrganizationContext(makeRequest(), response as unknown as Response, next);
    expect(response.statusCode).toBe(400);
    expect(membershipFindOne).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it('denies a user without an active membership even with a valid organization ID', async () => {
    membershipFindOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });
    const response = makeResponse();
    const next = vi.fn() as NextFunction;
    await requireOrganizationContext(makeRequest('507f1f77bcf86cd799439012'), response as unknown as Response, next);
    expect(response.statusCode).toBe(403);
    expect(membershipFindOne).toHaveBeenCalledWith({
      organizationId: '507f1f77bcf86cd799439012',
      userId: '507f1f77bcf86cd799439011',
      status: 'active',
    });
    expect(organizationFindOne).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it('sets tenant context only after membership and organization are verified', async () => {
    membershipFindOne.mockReturnValue({ lean: vi.fn().mockResolvedValue({ _id: { toString: () => 'membership-1' }, role: 'viewer' }) });
    organizationFindOne.mockReturnValue({ lean: vi.fn().mockResolvedValue({ _id: { toString: () => '507f1f77bcf86cd799439012' }, name: 'Northstar', slug: 'northstar' }) });
    const request = makeRequest('507f1f77bcf86cd799439012');
    const response = makeResponse();
    const next = vi.fn() as NextFunction;
    await requireOrganizationContext(request, response as unknown as Response, next);
    expect(request.organization).toEqual({ id: '507f1f77bcf86cd799439012', name: 'Northstar', slug: 'northstar' });
    expect(request.membership).toEqual({ id: 'membership-1', role: 'viewer' });
    expect(next).toHaveBeenCalledOnce();
  });
});
