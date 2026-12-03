import { TOKEN_ISSUER, verifyToken } from '@library-community/service-lib';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { err, ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { makeJwtKeys } from '../../../../test/jwt-keys.ts';
import type { UserService } from '../../user/index.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { createAuthService, type AuthService, type RefreshTokenStore } from '../auth.service.ts';
import { createAccessToken, createRefreshToken } from '../tokens.ts';

const credentials = { name: 'ivan', password: 'secret-1' };
const registration = { ...credentials, email: 'Ivan.Petrov@Example.com' };
const JWT_KEYS = makeJwtKeys();

let userService: Mocked<UserService>;
let refreshTokenRepo: Mocked<RefreshTokenStore>;
let authService: AuthService;

beforeEach(() => {
  userService = {
    getUserWithPasswordHashBy: vi.fn(),
    getUserBy: vi.fn(),
    getAccountBy: vi.fn(),
    createUser: vi.fn(),
    updateEmail: vi.fn(),
    deleteAccount: vi.fn(),
  };
  refreshTokenRepo = {
    create: vi.fn(async () => ok([])),
    exists: vi.fn(async () => ok(true)),
    delete: vi.fn(async () => ok([])),
  };
  authService = createAuthService(userService, refreshTokenRepo, JWT_KEYS);
});

async function makeFakeUser(plainPassword: string) {
  return { id: 1, name: 'ivan', password: await bcrypt.hash(plainPassword, 4) };
}

describe('signin', () => {
  test('returns an access token and a refresh token, and stores the refresh token', async () => {
    const user = await makeFakeUser('secret-1');
    userService.getUserWithPasswordHashBy.mockImplementation(async () => ok(user));
    refreshTokenRepo.create.mockImplementation(async () => ok([]));

    const result = await authService.signin(credentials);

    const { accessToken, refreshToken } = result._unsafeUnwrap();
    const accessPayload = verifyToken(accessToken, 'access', JWT_KEYS.publicKey)._unsafeUnwrap();
    expect(accessPayload.sub).toBe(String(user.id));
    const refreshPayload = verifyToken(
      refreshToken.token,
      'refresh',
      JWT_KEYS.publicKey
    )._unsafeUnwrap();
    expect(refreshPayload.sub).toBe(String(user.id));
    expect(refreshTokenRepo.create).toHaveBeenCalledExactlyOnceWith({
      id: refreshPayload.jti,
      userId: user.id,
      expiresAt: refreshToken.expiresAt,
    });
  });

  test('returns WRONG_PASSWORD for a wrong password, without storing a token', async () => {
    const user = await makeFakeUser('another-password');
    userService.getUserWithPasswordHashBy.mockImplementation(async () => ok(user));

    const result = await authService.signin(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'WRONG_PASSWORD' });
    expect(refreshTokenRepo.create).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when no user has the name', async () => {
    userService.getUserWithPasswordHashBy.mockImplementation(async () =>
      err({ type: 'USER_NOT_FOUND' })
    );

    const result = await authService.signin(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });

  test('returns USER_NOT_FOUND for a user deleted before the refresh token is stored', async () => {
    const user = await makeFakeUser('secret-1');
    userService.getUserWithPasswordHashBy.mockImplementation(async () => ok(user));
    refreshTokenRepo.create.mockImplementation(async () => err(USER_NOT_FOUND));

    const result = await authService.signin(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('register', () => {
  test('creates the user, and returns it with an access token and a stored refresh token', async () => {
    userService.createUser.mockImplementation(async () => ok({ id: 1, name: 'ivan' }));
    refreshTokenRepo.create.mockImplementation(async () => ok([]));

    const result = await authService.register(registration);

    expect(userService.createUser).toHaveBeenCalledWith(registration);
    const { user, accessToken, refreshToken } = result._unsafeUnwrap();
    expect(user).toEqual({ id: 1, name: 'ivan' });
    expect(verifyToken(accessToken, 'access', JWT_KEYS.publicKey)._unsafeUnwrap().sub).toBe('1');
    const refreshPayload = verifyToken(
      refreshToken.token,
      'refresh',
      JWT_KEYS.publicKey
    )._unsafeUnwrap();
    expect(refreshPayload.sub).toBe('1');
    expect(refreshTokenRepo.create).toHaveBeenCalledExactlyOnceWith({
      id: refreshPayload.jti,
      userId: 1,
      expiresAt: refreshToken.expiresAt,
    });
  });

  test("returns the user service's NAME_TAKEN, without storing a token", async () => {
    userService.createUser.mockImplementation(async () => err({ type: 'NAME_TAKEN' }));

    const result = await authService.register(registration);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NAME_TAKEN' });
    expect(refreshTokenRepo.create).not.toHaveBeenCalled();
  });

  test('throws for a new user deleted before the refresh token is stored', async () => {
    userService.createUser.mockImplementation(async () => ok({ id: 1, name: 'ivan' }));
    refreshTokenRepo.create.mockImplementation(async () => err(USER_NOT_FOUND));

    await expect(authService.register(registration)).rejects.toThrow(
      'User 1 is gone right after it was registered'
    );
  });
});

describe('refresh', () => {
  test('returns a new access token for a stored refresh token', async () => {
    const { token, id } = createRefreshToken(7, JWT_KEYS.privateKey);
    refreshTokenRepo.exists.mockImplementation(async () => ok(true));

    const result = await authService.refresh(token);

    const refreshed = result._unsafeUnwrap();
    const accessPayload = verifyToken(refreshed.accessToken, 'access', JWT_KEYS.publicKey);
    expect(accessPayload._unsafeUnwrap().sub).toBe('7');
    expect(refreshTokenRepo.exists).toHaveBeenCalledWith(id);
  });

  test('returns TOKEN_INVALID for a revoked refresh token', async () => {
    const { token } = createRefreshToken(7, JWT_KEYS.privateKey);
    refreshTokenRepo.exists.mockImplementation(async () => ok(false));

    const result = await authService.refresh(token);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });

  test('returns TOKEN_INVALID for a refresh token without an id, without querying the database', async () => {
    const token = jwt.sign({ type: 'refresh' }, JWT_KEYS.privateKey, {
      algorithm: 'RS256',
      subject: '7',
      issuer: TOKEN_ISSUER,
    });

    const result = await authService.refresh(token);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
    expect(refreshTokenRepo.exists).not.toHaveBeenCalled();
  });

  test('returns TOKEN_INVALID for an access token, without querying the database', async () => {
    const result = await authService.refresh(createAccessToken(7, JWT_KEYS.privateKey));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
    expect(refreshTokenRepo.exists).not.toHaveBeenCalled();
  });
});

describe('signout', () => {
  test('revokes the refresh token', async () => {
    const { token, id } = createRefreshToken(7, JWT_KEYS.privateKey);
    refreshTokenRepo.delete.mockImplementation(async () => ok([]));

    await authService.signout(token);

    expect(refreshTokenRepo.delete).toHaveBeenCalledExactlyOnceWith(id);
  });

  test('ignores a token that is not a valid refresh token', async () => {
    await authService.signout(createAccessToken(7, JWT_KEYS.privateKey));
    await authService.signout('not-a-token');

    expect(refreshTokenRepo.delete).not.toHaveBeenCalled();
  });
});
