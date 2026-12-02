import type { NextFunction, Request, Response } from 'express';
import { verifyJwt } from '../../infrastructure/security/jwt-token.js';
import type { AuthRequest } from '../../types.js';

export function requireAuth(request: Request, response: Response, next: NextFunction): void {
  const header = request.header('authorization');
  if (!header?.startsWith('Bearer ')) {
    response.status(401).json({ message: 'Token requerido' });
    return;
  }
  try { (request as AuthRequest).user = verifyJwt(header.slice(7)); next(); }
  catch { response.status(401).json({ message: 'Token inválido o vencido' }); }
}
