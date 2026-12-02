import jwt, { type SignOptions } from 'jsonwebtoken';

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters');
  return value;
}

export function issueJwt(user: { id: number; email: string }): string {
  return jwt.sign({ email: user.email }, secret(), {
    subject: String(user.id),
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
  });
}

export function verifyJwt(token: string): { id: number; email: string } {
  const payload = jwt.verify(token, secret());
  if (typeof payload === 'string' || !payload.sub) throw new Error('Invalid token');
  const id = Number(payload.sub);
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid token subject');
  return { id, email: String(payload.email || '') };
}
