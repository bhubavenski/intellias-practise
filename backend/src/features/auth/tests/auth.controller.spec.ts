import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import request from 'supertest';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../../../create-app.js';
import type { DuplicateKey } from '../../../lib/repo/index.js';
import type { AuthService } from '../auth.service.js';

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Use to test a route without the database.
 * @param service the fakes of the auth service functions the test needs
 */
function createAppWith(service: Partial<AuthService>) {
  const authService: AuthService = {
    register: vi.fn(),
    ...service,
  };
  return createApp({ authService }).callback();
}

const body = { name: 'ivan', password: 'secret-1' };
const cause = new DatabaseError('test error', 0, 'error');

describe('POST /register', () => {
  test('returns 201 with the created user, without its password', async () => {
    const register = vi.fn<AuthService['register']>(async (user) => ok({ ...user, id: 1 }));

    const response = await request(createAppWith({ register })).post('/register').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ user: { id: 1, name: body.name } });
  });

  test('registers only the name and password from the body', async () => {
    const register = vi.fn<AuthService['register']>(async (user) => ok({ ...user, id: 1 }));

    await request(createAppWith({ register }))
      .post('/register')
      .send({ ...body, role: 'admin' });

    expect(register).toHaveBeenCalledExactlyOnceWith(body);
  });

  test.each([
    ['an empty body', {}],
    ['no name', { password: 'secret-1' }],
    ['no password', { name: 'ivan' }],
    ['an empty name', { name: '', password: 'secret-1' }],
    ['an empty password', { name: 'ivan', password: '' }],
    ['a name that is not a string', { name: 42, password: 'secret-1' }],
  ])('returns 400 for %s, without registering', async (_, invalidBody) => {
    const register = vi.fn<AuthService['register']>();

    const response = await request(createAppWith({ register })).post('/register').send(invalidBody);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: expect.arrayContaining([expect.anything()]) });
    expect(register).not.toHaveBeenCalled();
  });

  test.each([
    ['name' as const, 'User with this name already exists'],
    [undefined, 'User already exists'],
  ])('returns 409 when a unique key is taken (key: %s)', async (key, errorMessage) => {
    const duplicate: DuplicateKey<'name'> = { type: 'DUPLICATE_KEY', entity: 'user', key, cause };
    const register = vi.fn<AuthService['register']>(async () => err(duplicate));

    const response = await request(createAppWith({ register })).post('/register').send(body);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ errorMessage });
  });

  test('returns 400 for a body that is not valid JSON, without registering', async () => {
    const register = vi.fn<AuthService['register']>();

    const response = await request(createAppWith({ register }))
      .post('/register')
      .set('Content-Type', 'application/json')
      .send('{"name": "ivan",');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ errorMessage: 'Bad Request' });
    expect(register).not.toHaveBeenCalled();
  });

  test('answers a generic 500 when the service throws, e.g. when hashing fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const register = vi.fn<AuthService['register']>(async () => {
      throw new Error('connection lost');
    });

    const response = await request(createAppWith({ register })).post('/register').send(body);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ errorMessage: 'Internal server error' });
  });
});
