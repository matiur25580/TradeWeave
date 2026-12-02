import type { NextFunction, Request, Response } from 'express';
import { hasPermission, type Permission } from '../auth/permissions.js';

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.membership || !hasPermission(req.membership.role, permission)) {
      res.status(403).json({ error: { code: 'PERMISSION_DENIED', message: 'Your organization role does not allow this action.', requestId: req.requestId } });
      return;
    }
    next();
  };
}
