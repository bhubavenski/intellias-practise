import type { ColumnName, TableName } from './database.js';
import { constraints as generated } from './generated/constraints.generated.js';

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

export function keysOf<T extends TableName, K extends Constraint['kind']>(
  table: T,
  kind: K
): readonly KeysOf<T, K>[] {
  const all: readonly Constraint[] = Object.values(constraints);
  return all
    .filter((constraint) => constraint.table === table && constraint.kind === kind)
    .map((constraint) => constraint.columns.join('_') as KeysOf<T, K>);
}

/** `never` when the table has no such constraint, which leaves that error out of `write`'s type. */
export type KeysOf<T extends TableName, K extends Constraint['kind']> = JoinColumns<
  ConstraintOf<T, K>['columns']
>;

export type UniqueKeysOf<T extends TableName> = KeysOf<T, 'unique'>;

export type ReferenceKeysOf<T extends TableName> = KeysOf<T, 'foreign'>;

type Constraint = {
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
