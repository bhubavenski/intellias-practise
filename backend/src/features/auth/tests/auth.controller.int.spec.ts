import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { resetDb } from '../../../../test/reset-db.js';
import { createApp } from '../../../create-app.js';
import { db } from '../../../db/db.js';
import type { CreateUser } from '../../user/user.schemas.js';

beforeEach(resetDb);

afterAll(async () => {
  await db.destroy();
});

const app = createApp().callback();
const data: CreateUser = { name: 'ivan', password: 'secret-1' };

describe('POST /register', () => {
  test('saves the new user with its password hashed', async () => {
    const response = await request(app).post('/register').send(data);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ user: { id: expect.any(Number), name: data.name } });

    const saved = await db
      .selectFrom('user')
      .selectAll()
      .where('id', '=', response.body.user.id)
      .executeTakeFirstOrThrow();
    expect(saved.password).not.toBe(data.password);
    expect(await bcrypt.compare(data.password, saved.password)).toBe(true);
  });

  test('answers 409 for a name that is already taken', async () => {
    await request(app).post('/register').send(data);

    const response = await request(app).post('/register').send(data);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ errorMessage: 'User with this name already exists' });
  });
});
