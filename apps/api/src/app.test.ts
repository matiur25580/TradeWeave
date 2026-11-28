import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from './app.js';

const server = app.listen(0);
let baseUrl = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(() => {
  server.close();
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
