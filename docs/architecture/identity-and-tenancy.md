# Identity and tenant security
## Identity lifecycle
- Passwords are hashed with bcryptjs (cost factor 12); plaintext passwords are never persisted or logged.
- Access tokens are HS256 JWTs with issuer, audience, subject, issued-at, and short expiry claims.
- Refresh tokens are opaque random values stored only as SHA-256 hashes. They rotate on every refresh, expire, and are revoked on logout.
- Reuse of a rotated refresh token revokes the remaining token family.
- Refresh credentials use an HttpOnly, SameSite=Lax cookie scoped to /api/v1/auth. Production adds Secure; deploy behind HTTPS and keep the frontend/API same-site.

## Tenant boundary
- A client-supplied organization ID selects context only; it never grants access.
- Every organization-scoped request resolves an active membership for the authenticated user and requested organization.
- Authorization is evaluated server-side from the membership role and permission matrix.
- Tenant data queries include the resolved organization ID.
- Never trust userId, role, or tenant ownership supplied in request payloads.

## Roles
- owner: all organization, member, and trade permissions.
- admin: organization/member administration and trade permissions; cannot alter/remove owners.
- member: trade read/write and member-directory read.
- viewer: read-only trade and member-directory access.

## Production readiness work still required
Set a unique high-entropy AUTH_ACCESS_TOKEN_SECRET (at least 32 characters), enforce HTTPS, configure exact WEB_ORIGIN, secure MongoDB networking/backups, and add email verification, password reset, MFA, invitation delivery, rate-limit tuning, and security monitoring before exposing real customer accounts.
