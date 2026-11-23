import bcrypt from 'bcrypt';
import { err, ok, safeTry } from 'neverthrow';
import type { UserService } from '../user/index.ts';
import { WRONG_PASSWORD } from '../user/user.errors.ts';
import type { CreateUser } from '../user/user.schemas.ts';
import { TOKEN_INVALID } from './auth.errors.ts';
import type { Credentials } from './auth.schema.ts';
import type { createRefreshTokenRepo } from './refresh-token.repo.ts';
import { createAccessToken, createRefreshToken, verifyToken } from './tokens.js';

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
        const found = yield* await userService.getUserWithPasswordHashBy(credentials.name);

        const matches = await bcrypt.compare(credentials.password, found.password);
        if (!matches) return err(WRONG_PASSWORD);

        return ok(await issueTokens(found.id));
      });
    },

    /** Issues only a new access token; the refresh token isn't rotated. A revoked one is `TOKEN_INVALID`. */
    async refresh(refreshToken: string) {
      return safeTry(async function* () {
        const payload = yield* verifyToken(refreshToken, 'refresh', jwtSecret);
        if (payload.jti === undefined) return err(TOKEN_INVALID);

        const stored = yield* await refreshTokenRepo.exists(payload.jti);
        if (!stored) return err(TOKEN_INVALID);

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

export type RefreshTokenStore = Pick<
  ReturnType<typeof createRefreshTokenRepo>,
  'create' | 'exists' | 'delete'
>;

export type AuthService = ReturnType<typeof createAuthService>;
