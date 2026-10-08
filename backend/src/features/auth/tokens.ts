import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { err, ok, type Result } from 'neverthrow';

const ISSUER = 'my-app';
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '7d';

export type TokenType = 'access' | 'refresh';

export type RefreshToken = { token: string; id: string; expiresAt: Date };

export type TokenPayload = jwt.JwtPayload & { type: TokenType; sub: string };

export type TokenExpired = { type: 'TOKEN_EXPIRED' };

export type TokenInvalid = { type: 'TOKEN_INVALID' };

export function createAccessToken(userId: number, secret: string): string {
  return jwt.sign({ type: 'access' }, secret, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: ISSUER,
  });
}

/** `id` is the token's `jti`, by which it's stored and revoked. */
export function createRefreshToken(userId: number, secret: string): RefreshToken {
  const id = randomUUID();
  const token = jwt.sign({ type: 'refresh' }, secret, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: REFRESH_TOKEN_TTL,
    issuer: ISSUER,
    jwtid: id,
  });
  const { exp } = jwt.decode(token, { json: true })!;
  return { token, id, expiresAt: new Date(exp! * 1000) };
}

/** A token of the other type is `TOKEN_INVALID`, so a refresh token can't be used as an access token. */
export function verifyToken(
  token: string,
  type: TokenType,
  secret: string
): Result<TokenPayload, TokenExpired | TokenInvalid> {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER });
  } catch (error) {
    return error instanceof jwt.TokenExpiredError
      ? err({ type: 'TOKEN_EXPIRED' })
      : err({ type: 'TOKEN_INVALID' });
  }

  if (typeof payload === 'string' || payload.type !== type || payload.sub === undefined) {
    return err({ type: 'TOKEN_INVALID' });
  }
  return ok({ ...payload, type, sub: payload.sub });
}
