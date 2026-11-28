import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';

const { supplierFind, supplierCount, supplierCreate, auditCreate } = vi.hoisted(() => ({
  supplierFind: vi.fn(), supplierCount: vi.fn(), supplierCreate: vi.fn(), auditCreate: vi.fn(),
}));
vi.mock('../middleware/authenticate.js', () => ({ authenticate: (_req: unknown, _res: unknown, next: () => void) => next() }));
vi.mock('../middleware/organization-context.js', () => ({ requireOrganizationContext: (req: Request, _res: Response, next: NextFunction) => { req.organization = { id: '507f1f77bcf86cd799439011', name: 'Northstar', slug: 'northstar' }; req.auth = { userId: '507f1f77bcf86cd799439012', email: 'viewer@example.test' }; req.membership = { id: 'membership-1', role: 'viewer' }; next(); } }));
vi.mock('../middleware/require-permission.js', () => ({ requirePermission: (permission: string) => (req: Request, res: Response, next: NextFunction) => { if (permission === 'trade:write' && req.membership?.role === 'viewer') { res.status(403).json({ error: { code: 'PERMISSION_DENIED' } }); return; } next(); } }));
vi.mock('../models/supplier.model.js', () => ({ Supplier: { find: supplierFind, countDocuments: supplierCount, create: supplierCreate } }));
vi.mock('../models/supplier-audit-event.model.js', () => ({ SupplierAuditEvent: { create: auditCreate, find: vi.fn() } }));

import express from 'express';
import { supplierRouter } from './supplier.routes.js';

const app = express();
app.use(express.json());
app.use('/suppliers', supplierRouter);

describe('supplier tenant boundary and permissions', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it('always scopes list queries to the resolved organization', async () => {
    supplierFind.mockReturnValue({ sort: () => ({ skip: () => ({ limit: () => ({ lean: async () => [] }) }) }) });
    supplierCount.mockResolvedValue(0);
    const server = app.listen(0);
    try {
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('No test server address');
      const response = await fetch(`http://127.0.0.1:${address.port}/suppliers`);
      expect(response.status).toBe(200);
      expect(supplierFind).toHaveBeenCalledWith({ organizationId: '507f1f77bcf86cd799439011' });
    } finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
  });
  it('denies supplier creation to viewer roles', async () => {
    const server = app.listen(0);
    try {
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('No test server address');
      const response = await fetch(`http://127.0.0.1:${address.port}/suppliers`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ supplierCode: 'SUP-1', name: 'Acme', supplierType: 'manufacturer', countryCode: 'US' }) });
      expect(response.status).toBe(403);
      expect(supplierCreate).not.toHaveBeenCalled();
    } finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
  });
});
