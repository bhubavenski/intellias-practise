import { verifyToken } from '@library-community/service-lib';
import jwt from 'jsonwebtoken';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createAccessToken, createRefreshToken } from '../tokens.ts';

const SECRET = 'test-jwt-secret';
const MINUTE = 60_000;

afterEach(() => {
  vi.useRealTimers();
});

describe('createAccessToken', () => {
  test('issues an access token for the user that expires after 15 minutes', () => {
    vi.useFakeTimers();
    const token = createAccessToken(7, SECRET);

    expect(verifyToken(token, 'access', SECRET)._unsafeUnwrap()).toMatchObject({ sub: '7', type: 'access' });

    vi.advanceTimersByTime(16 * MINUTE);
    expect(verifyToken(token, 'access', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_EXPIRED' });
  });
});

describe('createRefreshToken', () => {
  test('issues a refresh token with its id as jti and its expiry', () => {
    const { token, id, expiresAt } = createRefreshToken(7, SECRET);

    const payload = verifyToken(token, 'refresh', SECRET)._unsafeUnwrap();
    expect(payload).toMatchObject({ sub: '7', type: 'refresh', jti: id });
    expect(expiresAt.getTime()).toBe(payload.exp! * 1000);
  });

  test('gives every token its own id', () => {
    expect(createRefreshToken(7, SECRET).id).not.toBe(createRefreshToken(7, SECRET).id);
  });

  test('lets the token expire after 7 days', () => {
    vi.useFakeTimers();
    const { token } = createRefreshToken(7, SECRET);

    vi.advanceTimersByTime(6 * 24 * 60 * MINUTE);
    expect(verifyToken(token, 'refresh', SECRET).isOk()).toBe(true);

    vi.advanceTimersByTime(2 * 24 * 60 * MINUTE);
    expect(verifyToken(token, 'refresh', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_EXPIRED' });
  });
});

describe('verifyToken', () => {
  test('rejects a refresh token used as an access token, and the other way round', () => {
    const accessToken = createAccessToken(7, SECRET);
    const { token: refreshToken } = createRefreshToken(7, SECRET);

    expect(verifyToken(refreshToken, 'access', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
    expect(verifyToken(accessToken, 'refresh', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });

  test('rejects a token signed with another secret', () => {
    const token = createAccessToken(7, 'another-secret');

    expect(verifyToken(token, 'access', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });

  test('rejects a token from another issuer', () => {
    const token = jwt.sign({ type: 'access' }, SECRET, { subject: '7', issuer: 'someone-else' });

    expect(verifyToken(token, 'access', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });

  test('rejects a token without a user', () => {
    const token = jwt.sign({ type: 'access' }, SECRET, { issuer: 'my-app' });

    expect(verifyToken(token, 'access', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });

  test('rejects something that is not a token', () => {
    expect(verifyToken('not-a-token', 'access', SECRET)._unsafeUnwrapErr()).toEqual({ type: 'TOKEN_INVALID' });
  });
});
