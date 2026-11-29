import type { ColumnName, TableName } from './database.ts';
import { constraints as generated } from './generated/constraints.generated.ts';

/**
 * Keyed by the name of the constraint or the unique index in Postgres, which a driver error reports
 * in `constraint`.
 */
export const constraints = generated satisfies Record<string, Constraint>;

export function findConstraint(name: string | undefined): Constraint | undefined {
  return name !== undefined && Object.hasOwn(constraints, name)
    ? constraints[name as keyof typeof constraints]
    : undefined;
}

/** `never` when the table has no such constraint, which leaves that error out of its handlers. */
export type KeysOf<T extends TableName, K extends Constraint['kind']> = JoinColumns<
  ConstraintOf<T, K>['columns']
>;

export type UniqueKeysOf<T extends TableName> = KeysOf<T, 'unique'>;

export type ReferenceKeysOf<T extends TableName> = KeysOf<T, 'foreign'>;

/** The tables whose foreign keys point to `T`; `never` when none does. */
export type ReferencingTablesOf<T extends TableName> = Extract<
  (typeof constraints)[keyof typeof constraints],
  { kind: 'foreign'; references: T }
>['table'];

export type Constraint = {
  [T in TableName]: {
    table: T;
    kind: 'unique' | 'foreign';
    columns: readonly ColumnName<T>[];
    references?: TableName;
  };
}[TableName];

type ConstraintOf<T extends TableName, K extends Constraint['kind']> = Extract<
  (typeof constraints)[keyof typeof constraints],
  { table: T; kind: K }
>;

type JoinColumns<C extends readonly string[]> = C extends readonly [infer Head extends string]
  ? Head
  : C extends readonly [infer Head extends string, ...infer Rest extends readonly string[]]
    ? `${Head}_${JoinColumns<Rest>}`
    : never;
