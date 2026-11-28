import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../auth/tokens.js';

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.header('authorization');
  const match = header?.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    res.status(401).json({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'A valid access token is required.', requestId: req.requestId } });
    return;
  }
  try {
    const identity = await verifyAccessToken(match[1]);
    req.auth = identity;
    next();
  } catch {
    res.status(401).json({ error: { code: 'INVALID_ACCESS_TOKEN', message: 'The access token is invalid or expired.', requestId: req.requestId } });
  }
}
