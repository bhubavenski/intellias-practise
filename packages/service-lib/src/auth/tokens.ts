import jwt from 'jsonwebtoken';
import { err, ok, type Result } from 'neverthrow';
import {
  TOKEN_EXPIRED,
  TOKEN_INVALID,
  type TokenExpired,
  type TokenInvalid,
} from './auth.errors.ts';

/** The `iss` of every token: a token that another issuer signed is `TOKEN_INVALID`. */
export const TOKEN_ISSUER = 'my-app';

/**
 * Checks a token that core-service signed with RS256 against its public key in PEM, so that a
 * service can check a token without being able to issue one. A token of the other type is
 * `TOKEN_INVALID`, so a refresh token can't be used as an access token.
 */
export function verifyToken(
  token: string,
  type: TokenType,
  publicKey: string
): Result<TokenPayload, TokenExpired | TokenInvalid> {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, publicKey, { algorithms: ['RS256'], issuer: TOKEN_ISSUER });
  } catch (error) {
    return error instanceof jwt.TokenExpiredError
      ? err(TOKEN_EXPIRED)
      : err(TOKEN_INVALID);
  }

  if (typeof payload === 'string' || payload.type !== type || payload.sub === undefined) {
    return err(TOKEN_INVALID);
  }
  return ok({ ...payload, type, sub: payload.sub });
}

export type TokenType = 'access' | 'refresh';

export type TokenPayload = jwt.JwtPayload & { type: TokenType; sub: string };
