import { afterAll, beforeEach } from 'vitest';
import { db } from '../src/db/db.js';
import { resetDb } from './reset-db.js';

beforeEach(resetDb);

afterAll(async () => {
  await db.destroy();
});
