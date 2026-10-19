import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ensureTestSecrets } from '../../test/test-secrets.ts';

let rootDir: string;
let testCopy: string;
let containerCopy: string;

beforeEach(() => {
  rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-secrets-'));
  testCopy = path.join(rootDir, 'backend/test/secrets/storage_secret_key');
  containerCopy = path.join(rootDir, 'docker/secrets/storage-test-secret-key.txt');
});

afterEach(() => {
  fs.rmSync(rootDir, { recursive: true, force: true });
});

function writeSecret(file: string, value: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, value);
}

function readSecret(file: string) {
  return fs.readFileSync(file, 'utf8');
}

describe('ensureTestSecrets', () => {
  test('writes one new random value to every file of a secret that has none, creating its folders', () => {
    const result = ensureTestSecrets([[testCopy, containerCopy]]);

    expect(readSecret(testCopy)).toMatch(/^[0-9a-f]{64}$/);
    expect(readSecret(containerCopy)).toBe(readSecret(testCopy));
    expect(result).toEqual({ created: [testCopy, containerCopy], mismatched: [] });
  });

  test('gives each secret a value of its own', () => {
    const jwtSecret = path.join(rootDir, 'backend/test/secrets/jwt_secret');

    ensureTestSecrets([[testCopy], [jwtSecret]]);

    expect(readSecret(jwtSecret)).not.toBe(readSecret(testCopy));
  });

  test("copies the value of the file that has it into the one that doesn't", () => {
    writeSecret(containerCopy, 'storage-s3cret\n');

    const result = ensureTestSecrets([[testCopy, containerCopy]]);

    expect(readSecret(testCopy)).toBe('storage-s3cret');
    expect(readSecret(containerCopy)).toBe('storage-s3cret\n');
    expect(result.created).toEqual([testCopy]);
  });

  test('takes an empty file for a missing one', () => {
    writeSecret(testCopy, '  \n');
    writeSecret(containerCopy, 'storage-s3cret');

    ensureTestSecrets([[testCopy, containerCopy]]);

    expect(readSecret(testCopy)).toBe('storage-s3cret');
  });

  test('changes nothing when every file already holds the value', () => {
    writeSecret(testCopy, 'storage-s3cret');
    writeSecret(containerCopy, 'storage-s3cret\n');

    const result = ensureTestSecrets([[testCopy, containerCopy]]);

    expect(result).toEqual({ created: [], mismatched: [] });
  });

  test('reports the files of a secret that hold different values, and leaves them as they are', () => {
    writeSecret(testCopy, 'storage-s3cret');
    writeSecret(containerCopy, 'another-s3cret');

    const result = ensureTestSecrets([[testCopy, containerCopy]]);

    expect(result).toEqual({ created: [], mismatched: [[testCopy, containerCopy]] });
    expect(readSecret(testCopy)).toBe('storage-s3cret');
    expect(readSecret(containerCopy)).toBe('another-s3cret');
  });
});
