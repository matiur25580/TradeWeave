import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`Received ${signal}; shutting down.`);
  await disconnectDatabase();
  process.exit(0);
}
async function start(): Promise<void> {
  await connectDatabase();
  const server = app.listen(env.API_PORT, () => console.info(`TradeWeave API listening on port ${env.API_PORT}`));
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  server.on('error', (error) => { console.error('HTTP server error:', error); process.exitCode = 1; });
}
start().catch((error: unknown) => { console.error('Failed to start TradeWeave API:', error); process.exit(1); });
