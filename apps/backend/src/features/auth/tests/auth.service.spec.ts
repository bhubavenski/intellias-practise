import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { InvalidRef } from '../../../lib/repo/index.js';
import type { UserService } from '../../user/index.js';
import { createAuthService, type AuthService, type RefreshTokenStore } from '../auth.service.js';
import { createAccessToken, createRefreshToken, verifyToken } from '../tokens.js';

const credentials = { name: 'ivan', password: 'secret-1' };
const registration = { ...credentials, email: 'Ivan.Petrov@Example.com' };
const SECRET = 'test-jwt-secret';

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
  authService = createAuthService(userService, refreshTokenRepo, SECRET);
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
    expect(verifyToken(accessToken, 'access', SECRET)._unsafeUnwrap().sub).toBe(String(user.id));
    const refreshPayload = verifyToken(refreshToken.token, 'refresh', SECRET)._unsafeUnwrap();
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

  test('throws when the refresh token cannot be stored', async () => {
    const user = await makeFakeUser('secret-1');
    userService.getUserWithPasswordHashBy.mockImplementation(async () => ok(user));
    const missingUser: InvalidRef<'userId'> = {
      type: 'INVALID_REF',
      entity: 'refresh_token',
      key: 'userId',
      cause: new DatabaseError('test error', 0, 'error'),
    };
    refreshTokenRepo.create.mockImplementation(async () => err(missingUser));

    await expect(authService.signin(credentials)).rejects.toThrow(
      'Refresh token references a missing user'
    );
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
    expect(verifyToken(accessToken, 'access', SECRET)._unsafeUnwrap().sub).toBe('1');
    const refreshPayload = verifyToken(refreshToken.token, 'refresh', SECRET)._unsafeUnwrap();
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
});

describe('refresh', () => {
  test('returns a new access token for a stored refresh token', async () => {
    const { token, id } = createRefreshToken(7, SECRET);
    refreshTokenRepo.exists.mockImplementation(async () => ok(true));

    const result = await authService.refresh(token);

    expect(verifyToken(result._unsafeUnwrap().accessToken, 'access', SECRET)._unsafeUnwrap().sub).toBe('7');
    expect(refreshTokenRepo.exists).toHaveBeenCalledWith(id);
  });

  test('returns TOKEN_INVALID for a revoked refresh token', async () => {
    const { token } = createRefreshToken(7, SECRET);
    refreshTokenRepo.exists.mockImplementation(async () => ok(false));

    const result = await authService.refresh(token);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });

  test('returns TOKEN_INVALID for a refresh token without an id, without querying the database', async () => {
    const token = jwt.sign({ type: 'refresh' }, SECRET, { subject: '7', issuer: 'my-app' });

    const result = await authService.refresh(token);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
    expect(refreshTokenRepo.exists).not.toHaveBeenCalled();
  });

  test('returns TOKEN_INVALID for an access token, without querying the database', async () => {
    const result = await authService.refresh(createAccessToken(7, SECRET));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
    expect(refreshTokenRepo.exists).not.toHaveBeenCalled();
  });
});

describe('signout', () => {
  test('revokes the refresh token', async () => {
    const { token, id } = createRefreshToken(7, SECRET);
    refreshTokenRepo.delete.mockImplementation(async () => ok([]));

    await authService.signout(token);

    expect(refreshTokenRepo.delete).toHaveBeenCalledExactlyOnceWith(id);
  });

  test('ignores a token that is not a valid refresh token', async () => {
    await authService.signout(createAccessToken(7, SECRET));
    await authService.signout('not-a-token');

    expect(refreshTokenRepo.delete).not.toHaveBeenCalled();
  });
});
