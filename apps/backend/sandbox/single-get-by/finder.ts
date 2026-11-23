/**
 * A `getBy` that takes any mix of filters. A generic lookup takes every mix; `on` gives a mix a
 * lookup of its own, which gets the generic one too, to replace it or to build on it:
 *
 *   const getUserBy = defineFinder<UserFilters>()
 *     .generic(getUserMatching)
 *     .on(['email'], ({ email }) => getUserByEmail(email))
 *     .on(['name', 'age'], (query, generic) => generic(query).map(...))
 *     .build();
 *
 * A call picks the lookup whose keys are exactly the query's, in any order, and its type is that
 * lookup's result. A query built at runtime may be any mix, so its type is every lookup's result.
 */
import assert from 'node:assert';

type Entry ={ keys: PropertyKey; result: unknown };

/** One or more of T's keys: `{ name: 'ivan' }`, `{ name: 'ivan', age: 30 }`, never `{}`. */
export type SomeOf<T> = { [K in keyof T]: Pick<T, K> & Partial<Omit<T, K>> }[keyof T];

type SameKeys<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type EntryFor<Keys, Entries> = Entries extends readonly [
  infer First extends Entry,
  ...infer Rest,
]
  ? SameKeys<Keys, First['keys']> extends true
    ? First
    : EntryFor<Keys, Rest>
  : undefined;

/** The keys a query may or may not have: none for a literal, every one for a query's type. */
type OptionalKeys<Query> = {
  [Key in keyof Query]-?: {} extends Pick<Query, Key> ? Key : never;
}[keyof Query];

/**
 * Takes each member of a union query on its own: `keyof` of a union keeps only the keys every
 * member has, so `{ email } | { name, age }` would otherwise look like a query with no keys.
 */
type ResultOf<Query, Entries extends readonly Entry[], GenericResult> = Query extends unknown
  ? ResultOfOne<Query, Entries, GenericResult>
  : never;

type ResultOfOne<Query, Entries extends readonly Entry[], GenericResult> = [
  OptionalKeys<Query>,
] extends [never]
  ? EntryFor<keyof Query, Entries> extends infer Found extends Entry
    ? Found['result']
    : GenericResult
  : Entries[number]['result'] | GenericResult;

type Joined<Keys> = Keys extends readonly [infer First extends PropertyKey, ...infer Rest]
  ? Rest extends readonly []
    ? `${First & string}`
    : `${First & string}, ${Joined<Rest>}`
  : never;

/** Turns `keys` into an error message when they already have a lookup, so the call names them. */
type DuplicateCheck<Keys extends readonly PropertyKey[], Entries> =
  EntryFor<Keys[number], Entries> extends undefined
    ? unknown
    : `Keys ${Joined<Keys>} already have a lookup`;

type OnlyKeysOf<Query, Filters> = { [Key in Exclude<keyof Query, keyof Filters>]: never };

export type Finder<Filters, GenericResult, Entries extends readonly Entry[]> = <
  Query extends SomeOf<Filters>,
>(
  query: Query & OnlyKeysOf<Query, Filters>
) => ResultOf<Query, Entries, GenericResult>;

export type FinderBuilder<Filters, GenericResult, Entries extends readonly Entry[]> = {
  /** Gives a query with exactly these keys its own lookup. A set of keys gets one at most. */
  on<const Keys extends readonly [keyof Filters, ...(keyof Filters)[]], Result>(
    keys: Keys & DuplicateCheck<Keys, Entries>,
    lookup: (
      query: Pick<Filters, Keys[number]>,
      generic: (query: Pick<Filters, Keys[number]>) => GenericResult
    ) => Result
  ): FinderBuilder<Filters, GenericResult, [...Entries, { keys: Keys[number]; result: Result }]>;

  build(): Finder<Filters, GenericResult, Entries>;
};

export function defineFinder<Filters>(): {
  generic<GenericResult>(
    lookup: (query: Partial<Filters>) => GenericResult
  ): FinderBuilder<Filters, GenericResult, []>;
} {
  return {
    generic: (lookup) => createBuilder(lookup as UntypedLookup, new Map()) as never,
  };
}

type UntypedLookup = (query: object) => unknown;

type UntypedSpecificLookup = (query: object, generic: UntypedLookup) => unknown;

/** The types above check what the builder is given; this part only has to dispatch. */
function createBuilder(generic: UntypedLookup, lookups: Map<string, UntypedSpecificLookup>) {
  return {
    on(keys: readonly PropertyKey[], lookup: UntypedSpecificLookup) {
      const key = keyOf(keys);
      assert(!lookups.has(key), `Keys ${keys.join(', ')} already have a lookup`);
      return createBuilder(generic, new Map(lookups).set(key, lookup));
    },

    build() {
      return (query: object) => {
        const lookup = lookups.get(keyOf(Object.keys(query)));
        return lookup ? lookup(query, generic) : generic(query);
      };
    },
  };
}

/**
 * The same string for the same set of keys: in any order, and with a repeated key counted once, as
 * the types count it. JSON quotes each key, so no character inside a key can make two different
 * sets of keys give the same string.
 */
function keyOf(keys: readonly PropertyKey[]): string {
  const uniqueKeys = new Set(keys.map(String));
  return JSON.stringify([...uniqueKeys].sort());
}
