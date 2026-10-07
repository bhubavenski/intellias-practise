import type { DatabaseError } from 'pg';
import { findConstraint, type ReferenceKeysOf, type UniqueKeysOf } from '../../db/constraints.js';
import type { TableName } from '../../db/database.js';
import { logger } from '../logger.js';
import type { DuplicateKey, InUse, InvalidRef } from './repo-error.js';

/** A constraint as the mapper reads it from the catalog. */
type CatalogConstraint = {
  table: string;
  kind: 'unique' | 'foreign';
  columns: readonly string[];
  references?: string;
};

/** Finds the constraint a driver error names in the catalog. */
type FindConstraint = (name: string | undefined) => CatalogConstraint | undefined;

/** Turns a table's driver errors into RepoErrors, naming the key from the constraint catalog. */
export class EntityErrorMapper<T extends TableName> {
  /**
   * @param table the table whose errors this builds
   * @param find looks constraints up; a test passes its own catalog
   */
  constructor(
    private readonly table: T,
    private readonly find: FindConstraint = findConstraint
  ) {}

  /**
   * Use for a unique violation.
   * @param error the driver error
   * @param keys the keys to tell apart; any other gives `key: undefined`
   * @returns `DUPLICATE_KEY` with the violated key
   */
  toDuplicateKey<K extends UniqueKeysOf<T> = UniqueKeysOf<T>>(
    error: DatabaseError,
    keys?: readonly K[]
  ): DuplicateKey<K> {
    const key = this.pickKey('unique constraint', error, this.uniqueKeyOf(error), keys);
    return { type: 'DUPLICATE_KEY', entity: this.table, key, cause: error };
  }

  /**
   * Use for a foreign key violation on INSERT or UPDATE.
   * @param error the driver error
   * @param keys the foreign key columns to tell apart; any other gives `key: undefined`
   * @returns `INVALID_REF` with the column whose reference is missing
   */
  toInvalidRef<K extends ReferenceKeysOf<T> = ReferenceKeysOf<T>>(
    error: DatabaseError,
    keys?: readonly K[]
  ): InvalidRef<K> {
    const key = this.pickKey('foreign key', error, this.foreignKeyOf(error), keys);
    return { type: 'INVALID_REF', entity: this.table, key, cause: error };
  }

  /**
   * Use for a foreign key violation on DELETE.
   * @param error the driver error
   * @param tables the referencing tables to tell apart; any other gives `by: undefined`
   * @returns `IN_USE` with the table that still references the row
   */
  toInUse<B extends TableName = TableName>(error: DatabaseError, tables?: readonly B[]): InUse<B> {
    const by = this.pickKey('referencing foreign key', error, this.referencingTableOf(error), tables);
    return { type: 'IN_USE', entity: this.table, by, cause: error };
  }

  /**
   * Narrows a key from the catalog to `keys`, and warns when it isn't found.
   * @returns the key, or undefined when it isn't in `keys` or the catalog
   */
  private pickKey<K extends string>(
    kind: string,
    error: DatabaseError,
    key: string | undefined,
    keys: readonly K[] | undefined
  ): K | undefined {
    const context = { entity: this.table, constraint: error.constraint };

    if (key === undefined) {
      logger.warn(`[repo] ${kind} not found in src/db/constraints.ts`, context);
      return undefined;
    }

    if (!keys) return key as K;

    const picked = keys.find((k) => k === key);
    if (picked === undefined) {
      logger.warn(`[repo] ${kind} on '${key}', which the repo method doesn't expect`, { ...context, expected: keys });
    }
    return picked;
  }

  /** The columns, joined with '_', of this table's unique constraint named in `error`. */
  private uniqueKeyOf(error: DatabaseError): string | undefined {
    const constraint = this.find(error.constraint);
    return constraint?.kind === 'unique' && constraint.table === this.table
      ? constraint.columns.join('_')
      : undefined;
  }

  /** The columns, joined with '_', of this table's foreign key named in `error`. */
  private foreignKeyOf(error: DatabaseError): string | undefined {
    const constraint = this.find(error.constraint);
    return constraint?.kind === 'foreign' && constraint.table === this.table
      ? constraint.columns.join('_')
      : undefined;
  }

  /** The table whose foreign key, named in `error`, points to this table. */
  private referencingTableOf(error: DatabaseError): string | undefined {
    const constraint = this.find(error.constraint);
    return constraint?.kind === 'foreign' && constraint.references === this.table
      ? constraint.table
      : undefined;
  }
}
