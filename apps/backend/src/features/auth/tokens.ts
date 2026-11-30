import { TOKEN_ISSUER } from '@library-community/service-lib';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '7d';

export function createAccessToken(userId: number, secret: string): string {
  return jwt.sign({ type: 'access' }, secret, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: TOKEN_ISSUER,
  });
}

/** `id` is the token's `jti`, by which it's stored and revoked. */
export function createRefreshToken(userId: number, secret: string): RefreshToken {
  const id = randomUUID();
  const token = jwt.sign({ type: 'refresh' }, secret, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: REFRESH_TOKEN_TTL,
    issuer: TOKEN_ISSUER,
    jwtid: id,
  });
  const { exp } = jwt.decode(token, { json: true })!;
  return { token, id, expiresAt: new Date(exp! * 1000) };
}

export type RefreshToken = { token: string; id: string; expiresAt: Date };
