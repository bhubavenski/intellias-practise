/**
 * Creates the secrets that the tests and their containers need and don't have yet. Run by
 * `npm run test:db` before it starts the containers, which read them at startup.
 */

import path from 'node:path';
import { createTestSecrets, mismatchMessage } from './test-secrets.ts';

const { created, mismatched } = createTestSecrets();

for (const file of created) console.log(`Created ${path.relative(process.cwd(), file)}`);

if (mismatched.length > 0) {
  console.error(mismatchMessage(mismatched));
  process.exit(1);
}
