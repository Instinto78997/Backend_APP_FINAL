import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import type { PhotoStore } from '../../application/ports.js';

export const uploadRoot = path.resolve(process.env.UPLOAD_DIR || './uploads');
await fs.mkdir(uploadRoot, { recursive: true });

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => callback(null, uploadRoot),
  filename: (_request, file, callback) => callback(null, randomUUID() + path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '')),
});

export const photoUpload = multer({
  storage,
  limits: { files: 3, fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => file.mimetype.startsWith('image/')
    ? callback(null, true)
    : callback(Object.assign(new Error('Solo se permiten fotografías'), { status: 422 })),
}).array('photos', 3);

export class DiskPhotoStore implements PhotoStore {
  async remove(storageNames: string[]): Promise<void> {
    await Promise.all(storageNames.map(name => fs.unlink(path.join(uploadRoot, name)).catch(() => undefined)));
  }
}
