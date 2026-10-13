import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { DuplicateKey, InvalidRef } from '../../../lib/repo/index.js';
import type { UserService } from '../../user/index.js';
import { createAuthService, type AuthService, type RefreshTokenStore } from '../auth.service.js';
import { createAccessToken, createRefreshToken, verifyToken } from '../tokens.js';

const credentials = { name: 'ivan', password: 'secret-1' };
const SECRET = 'test-jwt-secret';

let users: Mocked<UserService>;
let refreshTokens: Mocked<RefreshTokenStore>;
let service: AuthService;

beforeEach(() => {
  users = { getUser: vi.fn(), getUserById: vi.fn(), createUser: vi.fn(), deleteAccount: vi.fn() };
  refreshTokens = {
    create: vi.fn(async () => ok([])),
    exists: vi.fn(async () => ok(true)),
    delete: vi.fn(async () => ok([])),
  };
  service = createAuthService(users, refreshTokens, SECRET);
});

async function makeFakeUser(plainPassword: string) {
  return { id: 1, name: 'ivan', password: await bcrypt.hash(plainPassword, 4) };
}

describe('signin', () => {
  test('returns an access token and a refresh token, and stores the refresh token', async () => {
    const user = await makeFakeUser('secret-1');
    users.getUser.mockImplementation(async () => ok(user));
    refreshTokens.create.mockImplementation(async () => ok([]));

    const result = await service.signin(credentials);

    const { accessToken, refreshToken } = result._unsafeUnwrap();
    expect(verifyToken(accessToken, 'access', SECRET)._unsafeUnwrap().sub).toBe(String(user.id));
    const refreshPayload = verifyToken(refreshToken.token, 'refresh', SECRET)._unsafeUnwrap();
    expect(refreshPayload.sub).toBe(String(user.id));
    expect(refreshTokens.create).toHaveBeenCalledExactlyOnceWith({
      id: refreshPayload.jti,
      userId: user.id,
      expiresAt: refreshToken.expiresAt,
    });
  });

  test('returns WRONG_PASSWORD for a wrong password, without storing a token', async () => {
    const user = await makeFakeUser('another-password');
    users.getUser.mockImplementation(async () => ok(user));

    const result = await service.signin(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'WRONG_PASSWORD' });
    expect(refreshTokens.create).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when no user has the name', async () => {
    users.getUser.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await service.signin(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });

  test('throws when the refresh token cannot be stored', async () => {
    const user = await makeFakeUser('secret-1');
    users.getUser.mockImplementation(async () => ok(user));
    const missingUser: InvalidRef<'userId'> = {
      type: 'INVALID_REF',
      entity: 'refresh_token',
      key: 'userId',
      cause: new DatabaseError('test error', 0, 'error'),
    };
    refreshTokens.create.mockImplementation(async () => err(missingUser));

    await expect(service.signin(credentials)).rejects.toThrow(
      'Refresh token references a missing user'
    );
  });
});

describe('register', () => {
  test('creates the user, and returns it with an access token and a stored refresh token', async () => {
    users.createUser.mockImplementation(async () => ok({ ...credentials, id: 1 }));
    refreshTokens.create.mockImplementation(async () => ok([]));

    const result = await service.register(credentials);

    expect(users.createUser).toHaveBeenCalledWith(credentials);
    const { user, accessToken, refreshToken } = result._unsafeUnwrap();
    expect(user).toEqual({ ...credentials, id: 1 });
    expect(verifyToken(accessToken, 'access', SECRET)._unsafeUnwrap().sub).toBe('1');
    const refreshPayload = verifyToken(refreshToken.token, 'refresh', SECRET)._unsafeUnwrap();
    expect(refreshPayload.sub).toBe('1');
    expect(refreshTokens.create).toHaveBeenCalledExactlyOnceWith({
      id: refreshPayload.jti,
      userId: 1,
      expiresAt: refreshToken.expiresAt,
    });
  });

  test('returns DUPLICATE_KEY for a taken name, without storing a token', async () => {
    const duplicate: DuplicateKey<'name'> = {
      type: 'DUPLICATE_KEY',
      entity: 'user',
      key: 'name',
      cause: new DatabaseError('test error', 0, 'error'),
    };
    users.createUser.mockImplementation(async () => err(duplicate));

    const result = await service.register(credentials);

    expect(result._unsafeUnwrapErr()).toBe(duplicate);
    expect(refreshTokens.create).not.toHaveBeenCalled();
  });
});

describe('refresh', () => {
  test('returns a new access token for a stored refresh token', async () => {
    const { token, id } = createRefreshToken(7, SECRET);
    refreshTokens.exists.mockImplementation(async () => ok(true));

    const result = await service.refresh(token);

    expect(verifyToken(result._unsafeUnwrap().accessToken, 'access', SECRET)._unsafeUnwrap().sub).toBe('7');
    expect(refreshTokens.exists).toHaveBeenCalledWith(id);
  });

  test('returns TOKEN_INVALID for a revoked refresh token', async () => {
    const { token } = createRefreshToken(7, SECRET);
    refreshTokens.exists.mockImplementation(async () => ok(false));

    const result = await service.refresh(token);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });

  test('returns TOKEN_INVALID for a refresh token without an id, without querying the database', async () => {
    const token = jwt.sign({ type: 'refresh' }, SECRET, { subject: '7', issuer: 'my-app' });

    const result = await service.refresh(token);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
    expect(refreshTokens.exists).not.toHaveBeenCalled();
  });

  test('returns TOKEN_INVALID for an access token, without querying the database', async () => {
    const result = await service.refresh(createAccessToken(7, SECRET));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
    expect(refreshTokens.exists).not.toHaveBeenCalled();
  });
});

describe('signout', () => {
  test('revokes the refresh token', async () => {
    const { token, id } = createRefreshToken(7, SECRET);
    refreshTokens.delete.mockImplementation(async () => ok([]));

    await service.signout(token);

    expect(refreshTokens.delete).toHaveBeenCalledExactlyOnceWith(id);
  });

  test('ignores a token that is not a valid refresh token', async () => {
    await service.signout(createAccessToken(7, SECRET));
    await service.signout('not-a-token');

    expect(refreshTokens.delete).not.toHaveBeenCalled();
  });
});
