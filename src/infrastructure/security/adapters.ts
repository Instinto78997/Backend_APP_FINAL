import bcrypt from 'bcryptjs';
import type { PasswordHasher, TokenIssuer } from '../../application/ports.js';
import { issueJwt } from './jwt-token.js';

export class BcryptPasswordHasher implements PasswordHasher {
  compare(plain: string, hash: string): Promise<boolean> { return bcrypt.compare(plain, hash); }
}

export class JwtTokenIssuer implements TokenIssuer {
  issue(user: { id: number; email: string }): string { return issueJwt(user); }
}
