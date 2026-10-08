import bcrypt from 'bcrypt';
import { err, ok, safeTry } from 'neverthrow';
import type { UserService } from '../user/index.js';
import type { CreateUser } from '../user/user.schemas.ts';
import type { refreshTokenRepo } from './refresh-token.repo.js';
import {
  createAccessToken,
  createRefreshToken,
  verifyToken,
  type TokenInvalid,
} from './tokens.js';

export type WrongPassword = { type: 'WRONG_PASSWORD' };

export type RefreshTokenStore = Pick<typeof refreshTokenRepo, 'create' | 'exists' | 'delete'>;

export function createAuthService(
  users: UserService,
  refreshTokens: RefreshTokenStore,
  jwtSecret: string
) {
  return {
    async register(user: CreateUser) {
      return users.createUser(user);
    },

    async signin(user: CreateUser) {
      return safeTry(async function* () {
        const found = yield* await users.getUser(user.name);

        const matches = await bcrypt.compare(user.password, found.password);
        if (!matches)
          return err<never, WrongPassword>({ type: 'WRONG_PASSWORD' });

        const refreshToken = createRefreshToken(found.id, jwtSecret);
        const saved = await refreshTokens.create({
          id: refreshToken.id,
          userId: found.id,
          expiresAt: refreshToken.expiresAt,
        });
        if (saved.isErr()) {
          throw new Error('Refresh token references a missing user', { cause: saved.error.cause });
        }

        return ok({
          accessToken: createAccessToken(found.id, jwtSecret),
          refreshToken: { token: refreshToken.token, expiresAt: refreshToken.expiresAt },
        });
      });
    },

    /** Issues only a new access token; the refresh token isn't rotated. A revoked one is `TOKEN_INVALID`. */
    async refresh(refreshToken: string) {
      return safeTry(async function* () {
        const payload = yield* verifyToken(refreshToken, 'refresh', jwtSecret);

        const stored = yield* await refreshTokens.exists(payload.jti ?? '');
        if (!stored) return err<never, TokenInvalid>({ type: 'TOKEN_INVALID' });

        return ok({ accessToken: createAccessToken(Number(payload.sub), jwtSecret) });
      });
    },

    /** An invalid or expired token has nothing to revoke, so it's ignored. */
    async signout(refreshToken: string) {
      const verified = verifyToken(refreshToken, 'refresh', jwtSecret);
      if (verified.isOk() && verified.value.jti !== undefined) {
        await refreshTokens.delete(verified.value.jti);
      }
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
