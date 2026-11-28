import { describe, expect, it } from 'vitest';
import { createAccessToken, createRefreshToken, hashRefreshToken, verifyAccessToken } from './tokens.js';
describe('token primitives', () => {
  it('issues and verifies a scoped access token', async () => {
    const token = await createAccessToken({ id: '507f1f77bcf86cd799439011', email: 'user@example.com' });
    await expect(verifyAccessToken(token)).resolves.toEqual({ userId: '507f1f77bcf86cd799439011', email: 'user@example.com' });
  });
  it('rejects malformed access tokens', async () => {
    await expect(verifyAccessToken('not-a-jwt')).rejects.toThrow();
  });
  it('creates opaque refresh tokens and deterministic one-way hashes', () => {
    const token = createRefreshToken();
    expect(token.length).toBeGreaterThan(40);
    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).not.toBe(token);
    expect(createRefreshToken()).not.toBe(token);
  });
});
