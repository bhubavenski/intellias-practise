import {
  CONSTRAINT_CATALOG_QUERY,
  renderConstraintCatalog,
  type ConstraintRow,
} from '@library-community/service-lib';
import fs from 'node:fs';
import { afterAll, expect, test } from 'vitest';
import { createTestKnex } from '../../../test/knex.ts';
import { CONFIG } from '../../config.ts';

const knex = createTestKnex(CONFIG);

afterAll(async () => {
  await knex.destroy();
});

test('the committed constraint catalog matches the migrated database', async () => {
  const { rows } = await knex.raw<{ rows: ConstraintRow[] }>(CONSTRAINT_CATALOG_QUERY);
  const committed = fs.readFileSync(
    new URL('../generated/constraints.generated.ts', import.meta.url),
    'utf8'
  );

  expect(committed, 'Run `pnpm run db:types` after a migration').toBe(
    renderConstraintCatalog(rows)
  );
});
