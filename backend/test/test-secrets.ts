import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const TEST_SECRETS = path.join(import.meta.dirname, 'secrets');
const DOCKER_SECRETS = path.join(import.meta.dirname, '../../docker/secrets');

/** The files that hold one secret, e.g. the tests' copy and the test container's. */
export type SecretFiles = string[];

export type TestSecretsResult = {
  /** The files written: the secret was missing in them. */
  created: string[];
  /** The secrets whose files hold different values, left as they are. */
  mismatched: SecretFiles[];
};

/**
 * Gives every file of each secret the same value: the one some of its files already hold, or a new
 * random one when none does. A file that is empty counts as missing.
 */
export function ensureTestSecrets(secrets: SecretFiles[]): TestSecretsResult {
  const result: TestSecretsResult = { created: [], mismatched: [] };

  for (const files of secrets) {
    const values = new Set(files.map(readValue).filter((value) => value !== undefined));
    if (values.size > 1) {
      result.mismatched.push(files);
      continue;
    }

    const value = [...values][0] ?? randomBytes(32).toString('hex');
    for (const file of files) {
      if (readValue(file) !== undefined) continue;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, value);
      result.created.push(file);
    }
  }

  return result;
}

function readValue(file: string): string | undefined {
  if (!fs.existsSync(file)) return undefined;
  const value = fs.readFileSync(file, 'utf8').trim();
  return value === '' ? undefined : value;
}

/**
 * The secrets that the tests and their containers read, created where they're missing: the tests'
 * copy and the test containers' copy of a secret hold the same value.
 */
export function createTestSecrets(): TestSecretsResult {
  return ensureTestSecrets([
    [path.join(TEST_SECRETS, 'db_password'), path.join(DOCKER_SECRETS, 'db-test-password.txt')],
    [
      path.join(TEST_SECRETS, 'storage_secret_key'),
      path.join(DOCKER_SECRETS, 'storage-test-secret-key.txt'),
    ],
    [path.join(TEST_SECRETS, 'jwt_secret')],
  ]);
}

/** What to tell about the secrets whose files hold different values. */
export function mismatchMessage(mismatched: SecretFiles[]): string {
  return mismatched
    .map((files) => {
      const names = files.map((file) => path.relative(process.cwd(), file)).join(' and ');
      return `${names} hold different values: give them the same one, or delete both.`;
    })
    .join('\n');
}
