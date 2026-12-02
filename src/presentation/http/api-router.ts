import { Router } from 'express';
import path from 'node:path';
import { z } from 'zod';
import type { InspectaService } from '../../application/inspecta-service.js';
import { AppError } from '../../application/inspecta-service.js';
import type { InspectionInput, SavedPhoto } from '../../application/ports.js';
import { photoUpload, DiskPhotoStore } from '../../infrastructure/storage/disk-photo-store.js';
import { requireAuth } from './auth-middleware.js';
import type { AuthRequest } from '../../types.js';

const loginSchema = z.object({ email: z.email(), password: z.string().min(6) });
const profileSchema = z.object({
  fullName: z.string().trim().min(3).max(140), phone: z.string().trim().min(5).max(40),
  role: z.string().trim().min(2).max(100), zone: z.string().trim().min(2).max(120),
});
const inspectionSchema = z.object({
  siteName: z.string().trim().min(5).max(60), typeId: z.coerce.number().int().positive(), inspectedAt: z.coerce.date(),
  status: z.enum(['Conforme', 'No conforme']),
  severity: z.preprocess(value => value === '' ? undefined : value, z.enum(['Baja', 'Media', 'Alta', 'Crítica']).nullable().optional()),
  observations: z.string().max(5000).nullable().optional(), followUpEnabled: z.coerce.boolean().optional().default(false),
  followUp: z.coerce.date().nullable().optional(),
});

const validationMessage = (error: z.ZodError) => error.issues.map(issue => issue.message).join('. ');
const userId = (request: AuthRequest): number => request.user!.id;
const uploadedFiles = (request: AuthRequest): Express.Multer.File[] => (request.files || []) as Express.Multer.File[];

export function createApiRouter(service: InspectaService, photoStore: DiskPhotoStore): Router {
  const router = Router();
  const publicBase = (process.env.PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

  router.post('/auth/login', async (request, response) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) throw new AppError('Correo o contraseña con formato inválido', 422);
    response.json(await service.login(parsed.data.email, parsed.data.password));
  });

  router.get('/perfil', requireAuth, async (request, response) => {
    response.json(await service.getProfile(userId(request as AuthRequest)));
  });

  router.put('/perfil', requireAuth, async (request, response) => {
    const parsed = profileSchema.safeParse(request.body);
    if (!parsed.success) throw new AppError(validationMessage(parsed.error), 422);
    response.json(await service.updateProfile(userId(request as AuthRequest), parsed.data));
  });

  router.get('/tipos-inspeccion', requireAuth, async (_request, response) => {
    response.json(await service.listTypes());
  });

  router.post('/inspecciones', requireAuth, photoUpload, async (request, response) => {
    const authRequest = request as AuthRequest;
    const files = uploadedFiles(authRequest);
    let data: unknown;
    try { data = JSON.parse(String(request.body.data || '')); }
    catch {
      await photoStore.remove(files.map(file => file.filename));
      throw new AppError('El campo data debe ser JSON válido', 422);
    }
    const parsed = inspectionSchema.safeParse(data);
    if (!parsed.success) {
      await photoStore.remove(files.map(file => file.filename));
      throw new AppError(validationMessage(parsed.error), 422);
    }
    const value = parsed.data;
    const input: InspectionInput = {
      siteName: value.siteName, typeId: value.typeId, inspectedAt: value.inspectedAt, status: value.status,
      severity: value.severity,
      observations: value.observations,
      followUpEnabled: value.followUpEnabled,
      followUp: value.followUpEnabled ? value.followUp : null,
    };
    const photos: SavedPhoto[] = files.map(file => ({
      storageName: file.filename,
      url: publicBase + '/uploads/' + path.basename(file.filename),
    }));
    response.status(201).json(await service.createInspection(userId(authRequest), input, photos));
  });

  router.get('/inspecciones', requireAuth, async (request, response) => {
    const status = String(request.query.estado || '');
    if (status && status !== 'Conforme' && status !== 'No conforme') throw new AppError('Filtro estado inválido', 422);
    response.json(await service.listInspections(userId(request as AuthRequest), status || undefined));
  });

  router.get('/inspecciones/:id', requireAuth, async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) throw new AppError('Identificador inválido', 422);
    response.json(await service.getInspection(userId(request as AuthRequest), id));
  });

  router.delete('/inspecciones/:id', requireAuth, async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) throw new AppError('Identificador inválido', 422);
    await service.deleteInspection(userId(request as AuthRequest), id);
    response.status(204).end();
  });

  return router;
}
