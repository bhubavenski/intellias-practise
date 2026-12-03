import { defineFinder } from './finder.ts';

const getUserBy = defineFinder<UserFilters>()
  .generic((query) => `generic ${JSON.stringify(query)}`)
  .on(['email'], (query) => `email lookup ${JSON.stringify(query)}`)
  .on(
    ['name', 'age'],
    (query, generic) => `name+age lookup, built on: ${generic(query)}`
  )
  .build();

console.log(getUserBy({ email: 'ivan@example.com' }));
console.log(getUserBy({ age: 30, name: 'ivan' }));
console.log(getUserBy({ id: 1 }));

const result: string = getUserBy({ id: 1 });

defineFinder<UserFilters>()
  .generic((query) => query)
  // @ts-expect-error: no filter is called nme
  .on(['nme'], (query) => query);

type UserFilters = { id: number; name: string; email: string; age: number };
