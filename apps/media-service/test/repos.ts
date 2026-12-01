import { db } from '../src/db/db.ts';
import { createImageRepo } from '../src/features/image/image.repo.ts';

// The repos on the test database, which the integration tests write their rows with and check.
export const imageRepo = createImageRepo(db);
