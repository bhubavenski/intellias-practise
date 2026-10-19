import bcrypt from 'bcrypt';
import { err, ok, safeTry } from 'neverthrow';
import type { UserService, WrongPassword } from '../user/index.ts';
import type { CreateUser } from '../user/user.schemas.ts';
import type { Credentials } from './auth.schema.ts';
import type { refreshTokenRepo } from './refresh-token.repo.js';
import {
  createAccessToken,
  createRefreshToken,
  verifyToken,
  type TokenInvalid,
} from './tokens.js';

export type RefreshTokenStore = Pick<typeof refreshTokenRepo, 'create' | 'exists' | 'delete'>;

export function createAuthService(
  userService: UserService,
  refreshTokenRepo: RefreshTokenStore,
  jwtSecret: string
) {
  async function issueTokens(userId: number) {
    const refreshToken = createRefreshToken(userId, jwtSecret);
    const saved = await refreshTokenRepo.create({
      id: refreshToken.id,
      userId,
      expiresAt: refreshToken.expiresAt,
    });
    if (saved.isErr()) {
      throw new Error('Refresh token references a missing user', { cause: saved.error.cause });
    }

    return {
      accessToken: createAccessToken(userId, jwtSecret),
      refreshToken: { token: refreshToken.token, expiresAt: refreshToken.expiresAt },
    };
  }

  return {
    async register(user: CreateUser) {
      return safeTry(async function* () {
        const created = yield* await userService.createUser(user);

        return ok({ user: created, ...(await issueTokens(created.id)) });
      });
    },

    async signin(credentials: Credentials) {
      return safeTry(async function* () {
        const found = yield* await userService.getUser(credentials.name);

        const matches = await bcrypt.compare(credentials.password, found.password);
        if (!matches)
          return err<never, WrongPassword>({ type: 'WRONG_PASSWORD' });

        return ok(await issueTokens(found.id));
      });
    },

    /** Issues only a new access token; the refresh token isn't rotated. A revoked one is `TOKEN_INVALID`. */
    async refresh(refreshToken: string) {
      return safeTry(async function* () {
        const payload = yield* verifyToken(refreshToken, 'refresh', jwtSecret);
        if (payload.jti === undefined) return err<never, TokenInvalid>({ type: 'TOKEN_INVALID' });

        const stored = yield* await refreshTokenRepo.exists(payload.jti);
        if (!stored) return err<never, TokenInvalid>({ type: 'TOKEN_INVALID' });

        return ok({ accessToken: createAccessToken(Number(payload.sub), jwtSecret) });
      });
    },

    /** An invalid or expired token has nothing to revoke, so it's ignored. */
    async signout(refreshToken: string) {
      const verified = verifyToken(refreshToken, 'refresh', jwtSecret);
      if (verified.isOk() && verified.value.jti !== undefined) {
        await refreshTokenRepo.delete(verified.value.jti);
      }
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
