import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { createAccessToken, createRefreshToken, hashRefreshToken } from '../auth/tokens.js';
import { User } from '../models/user.model.js';
import { Organization } from '../models/organization.model.js';
import { Membership } from '../models/membership.model.js';
import { RefreshSession } from '../models/refresh-session.model.js';
import { authenticate } from '../middleware/authenticate.js';

export const authRouter = Router();
const signInLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false });
const credentialsSchema = z.object({ email: z.string().email().max(254).transform((value) => value.toLowerCase()), password: z.string().min(12).max(128) });
const registerSchema = credentialsSchema.extend({ name: z.string().trim().min(2).max(100), organizationName: z.string().trim().min(2).max(120) });
const refreshCookie = 'tw_refresh';

function cookieOptions(): string {
  return `Path=/api/v1/auth; HttpOnly; SameSite=Lax; Max-Age=${env.AUTH_REFRESH_TOKEN_DAYS * 86400}${env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}
function setRefreshCookie(res: Response, token: string): void {
  res.setHeader('Set-Cookie', `${refreshCookie}=${token}; ${cookieOptions()}`);
}
function clearRefreshCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${refreshCookie}=; Path=/api/v1/auth; HttpOnly; SameSite=Lax; Max-Age=0${env.NODE_ENV === 'production' ? '; Secure' : ''}`);
}
function readRefreshCookie(header: string | undefined): string | undefined {
  return header?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${refreshCookie}=`))?.slice(refreshCookie.length + 1);
}
async function issueSession(user: { id: string; email: string }, req: Request, res: Response, familyId = randomUUID()) {
  const refreshToken = createRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  await RefreshSession.create({
    userId: user.id,
    tokenHash,
    familyId,
    expiresAt: new Date(Date.now() + env.AUTH_REFRESH_TOKEN_DAYS * 86400_000),
    userAgent: req.get('user-agent')?.slice(0, 500),
  });
  setRefreshCookie(res, refreshToken);
  return { accessToken: await createAccessToken(user), tokenType: 'Bearer' as const, expiresIn: env.AUTH_ACCESS_TOKEN_TTL };
}

authRouter.post('/register', signInLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a valid name, email, password (12–128 characters), and organization name.', requestId: req.requestId } });
    return;
  }
  const { name, email, password, organizationName } = parsed.data;
  if (await User.exists({ email })) {
    res.status(409).json({ error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'An account with this email already exists.', requestId: req.requestId } });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  let userId: string | undefined;
  let organizationId: string | undefined;
  try {
    const user = await User.create({ name, email, passwordHash });
    userId = user.id;
    const baseSlug = organizationName.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'organization';
    const organization = await Organization.create({ name: organizationName, slug: `${baseSlug}-${randomUUID().slice(0, 8)}`, createdBy: user._id });
    organizationId = organization.id;
    await Membership.create({ organizationId: organization._id, userId: user._id, role: 'owner', status: 'active' });
    const session = await issueSession({ id: user.id, email: user.email }, req, res);
    res.status(201).json({ ...session, user: { id: user.id, name: user.name, email: user.email }, organization: { id: organization.id, name: organization.name, slug: organization.slug, role: 'owner' } });
  } catch (error) {
    if (organizationId) {
      await Membership.deleteMany({ organizationId });
      await Organization.deleteOne({ _id: organizationId });
    }
    if (userId) {
      await RefreshSession.deleteMany({ userId });
      await User.deleteOne({ _id: userId });
    }
    throw error;
  }
});

authRouter.post('/login', signInLimiter, async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a valid email and password.', requestId: req.requestId } });
    return;
  }
  const user = await User.findOne({ email: parsed.data.email }).select('+passwordHash');
  if (!user || user.status !== 'active' || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.', requestId: req.requestId } });
    return;
  }
  const session = await issueSession({ id: user.id, email: user.email }, req, res);
  const memberships = await Membership.find({ userId: user._id, status: 'active' }).populate('organizationId', 'name slug status').lean();
  const organizations = memberships.flatMap((membership) => {
    const organization = membership.organizationId as unknown as { _id: { toString(): string }; name: string; slug: string; status: string } | null;
    return organization?.status === 'active' ? [{ id: organization._id.toString(), name: organization.name, slug: organization.slug, role: membership.role }] : [];
  });
  res.json({ ...session, user: { id: user.id, name: user.name, email: user.email }, organizations });
});

authRouter.post('/refresh', async (req, res) => {
  const token = readRefreshCookie(req.header('cookie'));
  if (!token) {
    res.status(401).json({ error: { code: 'REFRESH_TOKEN_REQUIRED', message: 'A refresh session is required.', requestId: req.requestId } });
    return;
  }
  const tokenHash = hashRefreshToken(token);
  const existing = await RefreshSession.findOne({ tokenHash });
  if (!existing) {
    clearRefreshCookie(res);
    res.status(401).json({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'The refresh session is invalid or expired.', requestId: req.requestId } });
    return;
  }
  if (existing.revokedAt || existing.expiresAt <= new Date()) {
    if (existing.revokedAt) await RefreshSession.updateMany({ familyId: existing.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    clearRefreshCookie(res);
    res.status(401).json({ error: { code: 'REFRESH_TOKEN_REUSE_DETECTED', message: 'This refresh session cannot be reused. Please sign in again.', requestId: req.requestId } });
    return;
  }
  const user = await User.findOne({ _id: existing.userId, status: 'active' });
  if (!user) {
    await RefreshSession.updateMany({ familyId: existing.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    clearRefreshCookie(res);
    res.status(401).json({ error: { code: 'SESSION_USER_UNAVAILABLE', message: 'The account is unavailable.', requestId: req.requestId } });
    return;
  }
  const nextToken = createRefreshToken();
  const nextHash = hashRefreshToken(nextToken);
  const claimed = await RefreshSession.findOneAndUpdate(
    { _id: existing._id, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date(), replacedByHash: nextHash } },
    { new: true },
  );
  if (!claimed) {
    await RefreshSession.updateMany({ familyId: existing.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    clearRefreshCookie(res);
    res.status(401).json({ error: { code: 'REFRESH_TOKEN_REUSE_DETECTED', message: 'This refresh session was already used. Please sign in again.', requestId: req.requestId } });
    return;
  }
  await RefreshSession.create({ userId: user.id, tokenHash: nextHash, familyId: existing.familyId, expiresAt: new Date(Date.now() + env.AUTH_REFRESH_TOKEN_DAYS * 86400_000), userAgent: req.get('user-agent')?.slice(0, 500) });
  setRefreshCookie(res, nextToken);
  res.json({ accessToken: await createAccessToken({ id: user.id, email: user.email }), tokenType: 'Bearer', expiresIn: env.AUTH_ACCESS_TOKEN_TTL });
});

authRouter.post('/logout', async (req, res) => {
  const token = readRefreshCookie(req.header('cookie'));
  if (token) await RefreshSession.updateOne({ tokenHash: hashRefreshToken(token), revokedAt: null }, { $set: { revokedAt: new Date() } });
  clearRefreshCookie(res);
  res.status(204).send();
});

authRouter.get('/me', authenticate, async (req, res) => {
  const user = await User.findOne({ _id: req.auth?.userId, status: 'active' }).select('name email');
  if (!user) {
    res.status(401).json({ error: { code: 'ACCOUNT_UNAVAILABLE', message: 'The account is unavailable.', requestId: req.requestId } });
    return;
  }
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
});
