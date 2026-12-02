import { TOKEN_INVALID, verifyToken } from '@library-community/service-lib';
import bcrypt from 'bcrypt';
import { err, ok, safeTry } from 'neverthrow';
import type { UserService } from '../user/index.ts';
import { WRONG_PASSWORD } from '../user/user.errors.ts';
import type { CreateUser } from '../user/user.schemas.ts';
import type { Credentials } from './auth.schema.ts';
import type { createRefreshTokenRepo } from './refresh-token.repo.ts';
import { createAccessToken, createRefreshToken, type JwtKeys } from './tokens.ts';

export function createAuthService(
  userService: UserService,
  refreshTokenRepo: RefreshTokenStore,
  jwtKeys: JwtKeys
) {
  async function issueTokens(userId: number) {
    const refreshToken = createRefreshToken(userId, jwtKeys.privateKey);
    const saved = await refreshTokenRepo.create({
      id: refreshToken.id,
      userId,
      expiresAt: refreshToken.expiresAt,
    });
    return saved.map(() => ({
      accessToken: createAccessToken(userId, jwtKeys.privateKey),
      refreshToken: { token: refreshToken.token, expiresAt: refreshToken.expiresAt },
    }));
  }

  return {
    async register(user: CreateUser) {
      return safeTry(async function* () {
        const created = yield* await userService.createUser(user);

        const tokens = await issueTokens(created.id);
        if (tokens.isErr()) {
          throw new Error(`User ${created.id} is gone right after it was registered`, {
            cause: tokens.error,
          });
        }

        return ok({ user: created, ...tokens.value });
      });
    },

    async signin(credentials: Credentials) {
      return safeTry(async function* () {
        const found = yield* await userService.getUserWithPasswordHashBy(credentials.name);

        const matches = await bcrypt.compare(credentials.password, found.password);
        if (!matches) return err(WRONG_PASSWORD);

        const tokens = yield* await issueTokens(found.id);
        return ok(tokens);
      });
    },

    /** Issues only a new access token; the refresh token isn't rotated. A revoked one is `TOKEN_INVALID`. */
    async refresh(refreshToken: string) {
      return safeTry(async function* () {
        const payload = yield* verifyToken(refreshToken, 'refresh', jwtKeys.publicKey);
        if (payload.jti === undefined) return err(TOKEN_INVALID);

        const stored = yield* await refreshTokenRepo.exists(payload.jti);
        if (!stored) return err(TOKEN_INVALID);

        return ok({ accessToken: createAccessToken(Number(payload.sub), jwtKeys.privateKey) });
      });
    },

    /** An invalid or expired token has nothing to revoke, so it's ignored. */
    async signout(refreshToken: string) {
      const verified = verifyToken(refreshToken, 'refresh', jwtKeys.publicKey);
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
