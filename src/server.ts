import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pool } from './infrastructure/database/pool.js';
import { initializeDatabase } from './infrastructure/database/initialize-database.js';
import { PostgresInspectionRepository, PostgresUserRepository } from './infrastructure/database/postgres-repositories.js';
import { BcryptPasswordHasher, JwtTokenIssuer } from './infrastructure/security/adapters.js';
import { DiskPhotoStore, uploadRoot } from './infrastructure/storage/disk-photo-store.js';
import { InspectaService, AppError } from './application/inspecta-service.js';
import { createApiRouter } from './presentation/http/api-router.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const users = new PostgresUserRepository(pool);
const inspections = new PostgresInspectionRepository(pool);
const photos = new DiskPhotoStore();
const service = new InspectaService(users, inspections, new BcryptPasswordHasher(), new JwtTokenIssuer(), photos);

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(uploadRoot, { maxAge: '7d' }));
app.get('/health', async (_request, response) => {
  try { await pool.query('SELECT 1'); response.json({ status: 'ok', database: 'connected' }); }
  catch { response.status(503).json({ status: 'error', database: 'unavailable' }); }
});
app.use('/api', createApiRouter(service, photos));
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  if (error instanceof AppError) { response.status(error.status).json({ message: error.message }); return; }
  const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 500;
  if (status >= 400 && status < 500) { response.status(status).json({ message: error instanceof Error ? error.message : 'Solicitud inválida' }); return; }
  console.error(error);
  response.status(500).json({ message: 'Error interno del servidor' });
});

async function start(): Promise<void> {
  await initializeDatabase();
  app.listen(port, '0.0.0.0', () => console.log('Inspecta API listening on port ' + port));
}

start().catch(async error => {
  console.error('Startup failed', error);
  await pool.end();
  process.exitCode = 1;
});

