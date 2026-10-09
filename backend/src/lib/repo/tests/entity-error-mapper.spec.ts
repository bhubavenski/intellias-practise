import { DatabaseError } from 'pg';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EntityErrorMapper } from '../entity-error-mapper.js';

const catalog = {
  user_name_key: { table: 'user', kind: 'unique', columns: ['name'] },
  user_org_handle_key: { table: 'user', kind: 'unique', columns: ['orgId', 'handle'] },
  user_team_fkey: { table: 'user', kind: 'foreign', columns: ['teamId'], references: 'team' },
  session_user_fkey: { table: 'session', kind: 'foreign', columns: ['userId'], references: 'user' },
} as const;

/**
 * Use as the mapper's catalog lookup, with foreign keys the real catalog doesn't have yet.
 * @param name the constraint's name
 */
function findInFakeCatalog(name: string | undefined) {
  return name !== undefined && Object.hasOwn(catalog, name)
    ? catalog[name as keyof typeof catalog]
    : undefined;
}

/**
 * Use to build the driver error of a violated constraint.
 * @param constraint the constraint's name
 */
function violated(constraint: string): DatabaseError {
  return Object.assign(new DatabaseError('test error', 0, 'error'), { constraint });
}

const mapper = new EntityErrorMapper('user', findInFakeCatalog);
let consoleWarn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('toDuplicateKey', () => {
  test('names the unique key the constraint is on', () => {
    const error = violated('user_name_key');

    expect(mapper.toDuplicateKey(error)).toEqual({
      type: 'DUPLICATE_KEY',
      entity: 'user',
      key: 'name',
      cause: error,
    });
  });

  test("joins a composite key's columns with '_'", () => {
    expect(mapper.toDuplicateKey(violated('user_org_handle_key')).key).toBe('orgId_handle');
  });

  test('gives no key, and warns, when the key is not one of `keys`', () => {
    expect(mapper.toDuplicateKey(violated('user_org_handle_key'), ['name']).key).toBeUndefined();
    expect(consoleWarn).toHaveBeenCalledWith(
      expect.stringContaining("doesn't expect"),
      expect.objectContaining({ constraint: 'user_org_handle_key' })
    );
  });

  test('gives no key, and warns, when the constraint is not in the catalog', () => {
    expect(mapper.toDuplicateKey(violated('user_email_key')).key).toBeUndefined();
    expect(consoleWarn).toHaveBeenCalledWith(
      expect.stringContaining('not found'),
      expect.objectContaining({ constraint: 'user_email_key' })
    );
  });
});

describe('toInvalidRef', () => {
  test('names the column whose reference is missing', () => {
    const error = violated('user_team_fkey');

    expect(mapper.toInvalidRef(error)).toEqual({
      type: 'INVALID_REF',
      entity: 'user',
      key: 'teamId',
      cause: error,
    });
  });

  test("gives no key for a foreign key of another table", () => {
    expect(mapper.toInvalidRef(violated('session_user_fkey')).key).toBeUndefined();
  });
});

describe('toInUse', () => {
  test('names the table that still references the row', () => {
    const error = violated('session_user_fkey');

    expect(mapper.toInUse(error)).toEqual({
      type: 'IN_USE',
      entity: 'user',
      by: 'session',
      cause: error,
    });
  });

  test('gives no table for a foreign key that points elsewhere', () => {
    expect(mapper.toInUse(violated('user_team_fkey')).by).toBeUndefined();
  });
});
