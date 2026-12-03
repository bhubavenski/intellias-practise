/**
 * A unique key or a foreign key of a table in `Db`, as a service's constraint catalog lists it.
 * `Db` is the service's database type, which `kysely-codegen` generates.
 */
export type Constraint<Db> = {
  [Table in TableOf<Db>]: {
    table: Table;
    kind: 'unique' | 'foreign';
    columns: readonly Extract<keyof Db[Table], string>[];
    references?: TableOf<Db>;
  };
}[TableOf<Db>];

/** A service's database type and the type of its constraint catalog, which type its repo layer. */
export type RepoTypes = {
  db: object;
  catalog: Record<string, CatalogEntry>;
};

export type TableOf<Db> = Extract<keyof Db, string>;

/** `never` when the table has no such constraint, which leaves that error out of its handlers. */
export type KeysOf<
  Types extends RepoTypes,
  Table extends TableOf<Types['db']>,
  Kind extends CatalogEntry['kind'],
> = JoinColumns<ConstraintOf<Types, Table, Kind>['columns']>;

export type UniqueKeysOf<Types extends RepoTypes, Table extends TableOf<Types['db']>> = KeysOf<
  Types,
  Table,
  'unique'
>;

export type ReferenceKeysOf<Types extends RepoTypes, Table extends TableOf<Types['db']>> = KeysOf<
  Types,
  Table,
  'foreign'
>;

/** The tables whose foreign keys point to `Table`; `never` when none does. */
export type ReferencingTablesOf<
  Types extends RepoTypes,
  Table extends TableOf<Types['db']>,
> = Extract<
  Types['catalog'][keyof Types['catalog']],
  { kind: 'foreign'; references: Table }
>['table'];

type ConstraintOf<
  Types extends RepoTypes,
  Table extends TableOf<Types['db']>,
  Kind extends CatalogEntry['kind'],
> = Extract<Types['catalog'][keyof Types['catalog']], { table: Table; kind: Kind }>;

/** What every constraint of any catalog has, whatever its database. */
type CatalogEntry = {
  table: string;
  kind: 'unique' | 'foreign';
  columns: readonly string[];
  references?: string;
};

type JoinColumns<C extends readonly string[]> = C extends readonly [infer Head extends string]
  ? Head
  : C extends readonly [infer Head extends string, ...infer Rest extends readonly string[]]
    ? `${Head}_${JoinColumns<Rest>}`
    : never;
