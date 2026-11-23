import type { DatabaseError } from 'pg';
import { findConstraint, type ReferenceKeysOf, type UniqueKeysOf } from '../../db/constraints.js';
import type { TableName } from '../../db/database.js';
import { getCurrentLogger } from '../middleware/global-logger.ts';
import type { DuplicateKey, InUse, InvalidRef } from './repo-error.js';

export function createEntityErrorMapper<T extends TableName>(
  table: T,
  find: FindConstraint = findConstraint
) {
  return {
    /** A constraint on a key outside `keys` gives `key: undefined`. */
    toDuplicateKey<K extends UniqueKeysOf<T> = UniqueKeysOf<T>>(
      error: DatabaseError,
      keys?: readonly K[]
    ): DuplicateKey<K> {
      const key = pickKey('unique constraint', error, uniqueKeyOf(error), keys);
      return { type: 'DUPLICATE_KEY', entity: table, key, cause: error };
    },

    /** For INSERT and UPDATE, where this table holds the foreign key. */
    toInvalidRef<K extends ReferenceKeysOf<T> = ReferenceKeysOf<T>>(
      error: DatabaseError,
      keys?: readonly K[]
    ): InvalidRef<K> {
      const key = pickKey('foreign key', error, foreignKeyOf(error), keys);
      return { type: 'INVALID_REF', entity: table, key, cause: error };
    },

    /** For DELETE, where the foreign key is in another table. */
    toInUse<B extends TableName = TableName>(
      error: DatabaseError,
      tables?: readonly B[]
    ): InUse<B> {
      const by = pickKey('referencing foreign key', error, referencingTableOf(error), tables);
      return { type: 'IN_USE', entity: table, by, cause: error };
    },
  };

  /** Warns when the key isn't in the catalog or in `keys`. */
  function pickKey<K extends string>(
    kind: string,
    error: DatabaseError,
    key: string | undefined,
    keys: readonly K[] | undefined
  ): K | undefined {
    const { logger, logContext } = getCurrentLogger();
    const source = { file: 'entity-error-mapper.ts' };
    const context = { ...logContext, entity: table, constraint: error.constraint };

    if (key === undefined) {
      logger.warn(`The ${kind} was not found in src/db/constraints.ts`, { source, context });
      return undefined;
    }

    if (!keys) return key as K;

    const picked = keys.find((k) => k === key);
    if (picked === undefined) {
      logger.warn(`A ${kind} on '${key}', which the repo method doesn't expect`, {
        source,
        context: { ...context, expected: keys },
      });
    }
    return picked;
  }

  function uniqueKeyOf(error: DatabaseError): string | undefined {
    const constraint = find(error.constraint);
    return constraint?.kind === 'unique' && constraint.table === table
      ? constraint.columns.join('_')
      : undefined;
  }

  function foreignKeyOf(error: DatabaseError): string | undefined {
    const constraint = find(error.constraint);
    return constraint?.kind === 'foreign' && constraint.table === table
      ? constraint.columns.join('_')
      : undefined;
  }

  function referencingTableOf(error: DatabaseError): string | undefined {
    const constraint = find(error.constraint);
    return constraint?.kind === 'foreign' && constraint.references === table
      ? constraint.table
      : undefined;
  }
}

type CatalogConstraint = {
  table: string;
  kind: 'unique' | 'foreign';
  columns: readonly string[];
  references?: string;
};

type FindConstraint = (name: string | undefined) => CatalogConstraint | undefined;
