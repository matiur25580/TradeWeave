import type { OrganizationRole } from '../auth/permissions.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      auth?: { userId: string; email: string };
      organization?: { id: string; name: string; slug: string };
      membership?: { id: string; role: OrganizationRole };
    }
  }
}
export {};
