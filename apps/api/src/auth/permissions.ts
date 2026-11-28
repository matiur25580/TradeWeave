export const permissions = [
  'organization:read',
  'organization:manage',
  'members:read',
  'members:manage',
  'trade:read',
  'trade:write',
] as const;

export type Permission = typeof permissions[number];
export type OrganizationRole = 'owner' | 'admin' | 'member' | 'viewer';

const rolePermissions: Record<OrganizationRole, readonly Permission[]> = {
  owner: permissions,
  admin: ['organization:read', 'organization:manage', 'members:read', 'members:manage', 'trade:read', 'trade:write'],
  member: ['organization:read', 'members:read', 'trade:read', 'trade:write'],
  viewer: ['organization:read', 'members:read', 'trade:read'],
};

export function hasPermission(role: OrganizationRole, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}
