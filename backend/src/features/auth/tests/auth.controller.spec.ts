import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { createApp } from '../../../create-app.js';
import type { DuplicateKey } from '../../../lib/repo/index.js';
import type { UserNotFound } from '../../user/index.js';
import type { AuthService, WrongPassword } from '../auth.service.js';

let authService: Mocked<AuthService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  authService = {
    register: vi.fn(),
    signin: vi.fn(),
  };
  app = createApp({ authService }).callback();
});

const body = { name: 'ivan', password: 'secret-1' };
const cause = new DatabaseError('test error', 0, 'error');

describe('POST /register', () => {
  test('returns 201 with the created user, without its password', async () => {
    authService.register.mockImplementation(async (user) => ok({ ...user, id: 1 }));

    const response = await request(app).post('/register').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ user: { id: 1, name: body.name } });
  });

  test("drops the body fields the schema doesn't define", async () => {
    authService.register.mockImplementation(async (user) => ok({ ...user, id: 1 }));

    await request(app).post('/register').send({ ...body, role: 'admin' });

    expect(authService.register).toHaveBeenCalledExactlyOnceWith(body);
  });

  test.each([
    ['an empty body', {}],
    ['no name', { password: 'secret-1' }],
    ['no password', { name: 'ivan' }],
    ['an empty name', { name: '', password: 'secret-1' }],
    ['an empty password', { name: 'ivan', password: '' }],
    ['a name that is not a string', { name: 42, password: 'secret-1' }],
  ])('returns 400 for %s, without registering', async (_, invalidBody) => {
    const response = await request(app).post('/register').send(invalidBody);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: expect.arrayContaining([expect.anything()]) });
    expect(authService.register).not.toHaveBeenCalled();
  });

  test.each([
    ['name' as const, 'User with this name already exists'],
    [undefined, 'User already exists'],
  ])('returns 409 when a unique key is taken (key: %s)', async (key, errorMessage) => {
    const duplicate: DuplicateKey<'name'> = { type: 'DUPLICATE_KEY', entity: 'user', key, cause };
    authService.register.mockImplementation(async () => err(duplicate));

    const response = await request(app).post('/register').send(body);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ errorMessage });
  });

  test('returns 400 for a body that is not valid JSON, without registering', async () => {
    const response = await request(app)
      .post('/register')
      .set('Content-Type', 'application/json')
      .send('{"name": "ivan",');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ errorMessage: 'Bad Request' });
    expect(authService.register).not.toHaveBeenCalled();
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    authService.register.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await request(app).post('/register').send(body);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ errorMessage: 'Internal server error' });
  });
});

describe('POST /signin', () => {
  test('returns 200 with the success message for the right credentials', async () => {
    authService.signin.mockImplementation(async () => ok({ message: 'Signed in successfully' }));

    const response = await request(app).post('/signin').send(body);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: 'Signed in successfully' });
    expect(authService.signin).toHaveBeenCalledExactlyOnceWith(body);
  });

  test('answers 400 for an invalid body, without signing in', async () => {
    const response = await request(app).post('/signin');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: expect.arrayContaining([expect.anything()]) });
    expect(authService.signin).not.toHaveBeenCalled();
  });

  test.each<UserNotFound | WrongPassword>([
    { type: 'USER_NOT_FOUND' },
    { type: 'WRONG_PASSWORD' },
  ])('returns the same 401 for $type', async (error) => {
    authService.signin.mockImplementation(async () => err(error));

    const response = await request(app).post('/signin').send(body);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ errorMessage: 'Wrong name or password' });
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    authService.signin.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await request(app).post('/signin').send(body);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ errorMessage: 'Internal server error' });
  });
});
