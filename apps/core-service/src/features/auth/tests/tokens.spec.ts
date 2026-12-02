import { TOKEN_ISSUER, verifyToken } from '@library-community/service-lib';
import jwt from 'jsonwebtoken';
import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { makeJwtKeys } from '../../../../test/jwt-keys.ts';
import { createAccessToken, createRefreshToken } from '../tokens.ts';

const JWT_KEYS = makeJwtKeys();
const MINUTE = 60_000;

/**
 * A token that names HS256 and is signed with `secret`. jsonwebtoken refuses to make one with a
 * key in PEM, so the test builds it by hand.
 */
function signWithHs256(payload: object, secret: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createAccessToken', () => {
  test('issues an access token for the user that expires after 15 minutes', () => {
    vi.useFakeTimers();
    const token = createAccessToken(7, JWT_KEYS.privateKey);

    expect(verifyToken(token, 'access', JWT_KEYS.publicKey)._unsafeUnwrap()).toMatchObject({
      sub: '7',
      type: 'access',
    });

    vi.advanceTimersByTime(16 * MINUTE);
    expect(verifyToken(token, 'access', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_EXPIRED',
    });
  });
});

describe('createRefreshToken', () => {
  test('issues a refresh token with its id as jti and its expiry', () => {
    const { token, id, expiresAt } = createRefreshToken(7, JWT_KEYS.privateKey);

    const payload = verifyToken(token, 'refresh', JWT_KEYS.publicKey)._unsafeUnwrap();
    expect(payload).toMatchObject({ sub: '7', type: 'refresh', jti: id });
    expect(expiresAt.getTime()).toBe(payload.exp! * 1000);
  });

  test('gives every token its own id', () => {
    const first = createRefreshToken(7, JWT_KEYS.privateKey);
    const second = createRefreshToken(7, JWT_KEYS.privateKey);

    expect(first.id).not.toBe(second.id);
  });

  test('lets the token expire after 7 days', () => {
    vi.useFakeTimers();
    const { token } = createRefreshToken(7, JWT_KEYS.privateKey);

    vi.advanceTimersByTime(6 * 24 * 60 * MINUTE);
    expect(verifyToken(token, 'refresh', JWT_KEYS.publicKey).isOk()).toBe(true);

    vi.advanceTimersByTime(2 * 24 * 60 * MINUTE);
    expect(verifyToken(token, 'refresh', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_EXPIRED',
    });
  });
});

describe('verifyToken', () => {
  test('rejects a refresh token used as an access token, and the other way round', () => {
    const accessToken = createAccessToken(7, JWT_KEYS.privateKey);
    const { token: refreshToken } = createRefreshToken(7, JWT_KEYS.privateKey);

    expect(verifyToken(refreshToken, 'access', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_INVALID',
    });
    expect(verifyToken(accessToken, 'refresh', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_INVALID',
    });
  });

  test("rejects a token signed with another key pair's private key", () => {
    const token = createAccessToken(7, makeJwtKeys().privateKey);

    expect(verifyToken(token, 'access', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_INVALID',
    });
  });

  test('rejects a token from another issuer', () => {
    const token = jwt.sign({ type: 'access' }, JWT_KEYS.privateKey, {
      algorithm: 'RS256',
      subject: '7',
      issuer: 'someone-else',
    });

    expect(verifyToken(token, 'access', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_INVALID',
    });
  });

  test('rejects a token without a user', () => {
    const token = jwt.sign({ type: 'access' }, JWT_KEYS.privateKey, {
      algorithm: 'RS256',
      issuer: TOKEN_ISSUER,
    });

    expect(verifyToken(token, 'access', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_INVALID',
    });
  });

  test('rejects a token signed with HS256 and the public key as its secret', () => {
    const token = signWithHs256(
      { type: 'access', sub: '7', iss: TOKEN_ISSUER, exp: Math.floor(Date.now() / 1000) + 60 },
      JWT_KEYS.publicKey
    );

    expect(verifyToken(token, 'access', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_INVALID',
    });
  });

  test('rejects something that is not a token', () => {
    expect(verifyToken('not-a-token', 'access', JWT_KEYS.publicKey)._unsafeUnwrapErr()).toEqual({
      type: 'TOKEN_INVALID',
    });
  });
});
