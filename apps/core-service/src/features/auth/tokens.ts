import { TOKEN_ISSUER } from '@library-community/service-lib';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '7d';

/** Signed with core-service's private key in PEM, so that any service with the public key can check it. */
export function createAccessToken(userId: number, privateKey: string): string {
  return jwt.sign({ type: 'access' }, privateKey, {
    algorithm: 'RS256',
    subject: String(userId),
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: TOKEN_ISSUER,
  });
}

/** `id` is the token's `jti`, by which it's stored and revoked. */
export function createRefreshToken(userId: number, privateKey: string): RefreshToken {
  const id = randomUUID();
  const token = jwt.sign({ type: 'refresh' }, privateKey, {
    algorithm: 'RS256',
    subject: String(userId),
    expiresIn: REFRESH_TOKEN_TTL,
    issuer: TOKEN_ISSUER,
    jwtid: id,
  });
  const { exp } = jwt.decode(token, { json: true })!;
  return { token, id, expiresAt: new Date(exp! * 1000) };
}

/** core-service's RSA key pair, in PEM: the private key signs the tokens, the public key checks them. */
export type JwtKeys = { privateKey: string; publicKey: string };

export type RefreshToken = { token: string; id: string; expiresAt: Date };
