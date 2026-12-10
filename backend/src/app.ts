import Fastify from 'fastify';
import cors from '@fastify/cors';
import { corsOrigins } from './config/env.js';
import authPlugin from './plugins/auth.js';
import authRoutes from './modules/auth/routes.js';
import applicationRoutes from './modules/applications/routes.js';
import documentRoutes from './modules/documents/routes.js';
import workflowRoutes from './modules/workflow/routes.js';
import aiRoutes from './modules/ai/routes.js';
import historyRoutes from './modules/history/routes.js';
import dashboardRoutes from './modules/dashboard/routes.js';
import officerRoutes from './modules/officers/routes.js';

export async function buildApp() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: corsOrigins, credentials: true });
  await app.register(authPlugin);

  await app.register(authRoutes);
  await app.register(applicationRoutes);
  await app.register(documentRoutes);
  await app.register(workflowRoutes);
  await app.register(aiRoutes);
  await app.register(historyRoutes);
  await app.register(dashboardRoutes);
  await app.register(officerRoutes);

  app.get('/api/health', async () => ({ ok: true, service: 'smartseva-backend' }));

  return app;
}
