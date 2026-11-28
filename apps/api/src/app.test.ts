import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from './app.js';

let server: ReturnType<typeof app.listen> | undefined;
let baseUrl = '';

beforeAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, () => {
      const address = server?.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Test server did not bind a TCP port.'));
        return;
      }

      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });

    server.once('error', reject);
  });
});

afterAll(async () => {
  if (!server?.listening) return;

  await new Promise<void>((resolve, reject) => {
    server?.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
});

describe('API foundation', () => {
  it('returns API metadata', async () => {
    const response = await fetch(`${baseUrl}/api/v1`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ name: 'TradeWeave API', version: 'v1' });
  });

  it('exposes a liveness health check', async () => {
    const response = await fetch(`${baseUrl}/api/v1/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'ok', service: 'tradeweave-api' });
  });

  it('returns a structured 404 response', async () => {
    const response = await fetch(`${baseUrl}/missing`);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: 'ROUTE_NOT_FOUND' } });
  });
});
