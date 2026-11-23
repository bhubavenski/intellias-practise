import assert from 'node:assert';

const arr: Masive = [];

function createFinderBuilder(
  genericLookupFn: UntypedGenericLookupFn,
  specificLookupFnMap: UntypedSpecificLookupFnMap = new Map()
) {
  return {
    on(keys: readonly string[], specificLookupFn: UntypedSpecificLookupFn) {
      const key = toMapKey(keys);

      assert(
        !specificLookupFnMap.has(key),
        `Keys ${keys.join(', ')} already have a lookup`
      );

      const specificLookupFnMapCopy = new Map(specificLookupFnMap);

      specificLookupFnMapCopy.set(key, specificLookupFn);

      return createFinderBuilder(genericLookupFn, specificLookupFnMapCopy);
    },

    build() {
      return (query: object) => {
        const key = toMapKey(Object.keys(query));

        const specificLookupFn = specificLookupFnMap.get(key);

        if (specificLookupFn) return specificLookupFn(query, genericLookupFn);

        return genericLookupFn(query);
      };
    },
  };
}

/**
 * Example:
 * ```ts
 // array of strings:
 *  ['name', 'age', 'email']
 // becomes one sorted string:
 *  '["age","email","name"]'
 * ```
 * @param keys
 * @returns
 */
function toMapKey(keys: readonly string[]): string {
  return JSON.stringify(keys.toSorted());
}

export  type FinderBuilder<
  Types extends FinderTypes,
  Entries extends readonly LookupEntry[],
> = {
  on<
    Keys extends readonly [
      keyof Types['filters'],
      ...(keyof Types['filters'])[],
    ],
    Result,
  >(
    keys: Keys,
    specificLookupFn: SpecificLookupFn<Types, Keys[number], Result>
  ): FinderBuilder<Types, [...Entries, { keys: Keys[number]; result: Result }]>;

  build(): (
    query: Partial<Types['filters']>
  ) => Finder<Types, Entries>;
};

export type SomeOf<T> = {
    [Key in keyof T]: Pick<T, Key> & Partial<Omit<T, Key>>
}

type UntypedGenericLookupFn = (query: object) => unknown;
type UntypedSpecificLookupFn = (
  query: object,
  genericLookupFn: UntypedGenericLookupFn
) => unknown;

type UntypedSpecificLookupFnMap = Map<string, UntypedSpecificLookupFn>;

type FinderTypes = { filters: object; genericResult: unknown };

type LookupEntry = { keys: PropertyKey; result: unknown };

type GenericLookupFn<Types extends FinderTypes> = (
  query: Partial<Types['filters']>
) => Types['genericResult'];

type SpecificLookupFn<
  Types extends FinderTypes,
  Keys extends keyof Types['filters'],
  Result,
> = (
  query: Pick<Types['filters'], Keys>,
  genericLookupFn: GenericLookupFn<Types>
) => Result;

// export function defineFinder<Filters>(): {
//   generic<GenericResult>(
//     genericLookupFn: GenericLookupFn<Filters, GenericResult>
//   ): FinderBuilder<Filters, GenericResult>;
// } {
//   return {
//     generic<GenericResult>(
//       genericLookupFn: GenericLookupFn<Filters, GenericResult>
//     ): FinderBuilder<Filters, GenericResult> {
//       return createFinderBuilder(genericLookupFn) as FinderBuilder<
//         Filters,
//         GenericResult
//       >;
//     },
//   };
// }
type Masive = ['1' | '2' | '3', ...('1' | '2' | '3')[]];
