import { describe, expect, it } from 'vitest';
import { hasPermission } from './permissions.js';

describe('organization role permissions', () => {
  it('grants owners the complete permission set', () => {
    expect(hasPermission('owner', 'members:manage')).toBe(true);
    expect(hasPermission('owner', 'organization:manage')).toBe(true);
  });
  it('allows admins to manage members but not owner-only membership changes at route level', () => {
    expect(hasPermission('admin', 'members:manage')).toBe(true);
  });
  it('limits members to trade operations and read-only member directory access', () => {
    expect(hasPermission('member', 'trade:write')).toBe(true);
    expect(hasPermission('member', 'members:read')).toBe(true);
    expect(hasPermission('member', 'members:manage')).toBe(false);
    expect(hasPermission('member', 'organization:manage')).toBe(false);
  });
  it('keeps viewers read-only', () => {
    expect(hasPermission('viewer', 'trade:read')).toBe(true);
    expect(hasPermission('viewer', 'trade:write')).toBe(false);
    expect(hasPermission('viewer', 'members:manage')).toBe(false);
  });
});
