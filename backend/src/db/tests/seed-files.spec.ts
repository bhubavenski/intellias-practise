import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';

const run = promisify(execFile);

const SEED_DIRECTORIES = ['src/db/seeds', 'src/db/demo-seeds'];

async function seedFiles(): Promise<string[]> {
  const files = await Promise.all(
    SEED_DIRECTORIES.map(async (directory) =>
      (await fs.readdir(directory))
        .filter((name) => name.endsWith('.ts'))
        .map((name) => `./${directory}/${name}`)
    )
  );
  return files.flat();
}

// The seed runner loads the seeds with Node's own TypeScript support, which can't load the app's
// modules that need compiling, such as the repos. Vitest compiles every file, so only Node shows
// the error.
test('loads every seed file in Node without compiling it, as the seed runner does', async () => {
  const files = await seedFiles();

  const { stdout } = await run('node', [
    '--input-type=module',
    '-e',
    `for (const file of ${JSON.stringify(files)}) await import(file); console.log('loaded');`,
  ]);

  expect(stdout.trim()).toBe('loaded');
});
