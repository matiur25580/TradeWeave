import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../auth/tokens.js';
import { User } from '../models/user.model.js';

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.header('authorization');
  const match = header?.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    res.status(401).json({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'A valid access token is required.', requestId: req.requestId } });
    return;
  }
  try {
    const identity = await verifyAccessToken(match[1]);
    const activeUser = await User.exists({ _id: identity.userId, status: 'active' });
    if (!activeUser) {
      res.status(401).json({ error: { code: 'ACCOUNT_UNAVAILABLE', message: 'The account is unavailable.', requestId: req.requestId } });
      return;
    }
    req.auth = identity;
    next();
  } catch {
    res.status(401).json({ error: { code: 'INVALID_ACCESS_TOKEN', message: 'The access token is invalid or expired.', requestId: req.requestId } });
  }
}
