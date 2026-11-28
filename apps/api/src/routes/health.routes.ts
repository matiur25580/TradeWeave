import { Router } from 'express';
import { isDatabaseConnected } from '../config/database.js';

export const healthRouter = Router();
healthRouter.get('/', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'tradeweave-api', timestamp: new Date().toISOString() });
});
healthRouter.get('/ready', (_req, res) => {
  const database = isDatabaseConnected() ? 'connected' : 'disconnected';
  const ready = database === 'connected';
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not_ready', checks: { database }, timestamp: new Date().toISOString() });
});
