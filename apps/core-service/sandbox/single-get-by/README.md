# One getUserBy for every lookup

A service looks users up by id, name, email or age, and by mixes of them. Instead of a method per field or per mix (`getUserById`, `getUserByNameAndAge`…), we want one short method that takes what to look up by: `getUserBy({ id: 1 })`, `getUserBy({ name: 'ivan', age: 30 })`. It should:

- reject a query with no filter, or with a key that no filter has;
- return what the lookup for that query returns, with its own errors;
- let a mix that needs its own logic get it, while every other mix works without code of its own;
- keep `ServiceError` able to collect every error the method returns.

Each `user.service.*.poc.ts` builds `getUserBy` a different way over the lookups in [shared.ts](shared.ts), and starts with what it does well and badly. The union, overloads and facade variants take one filter at a time; the registry and finder variants take any mix. The finder variant is the registry with its types and dispatch moved into [finder.ts](finder.ts), so that a service only declares its special lookups. `usage` shows calls and the types they get; `checkTypes` the calls that mustn't compile.

From `apps/core-service`, `pnpm exec tsc -p sandbox/tsconfig.json` checks the types, and `pnpm exec vitest run --root sandbox` runs finder.ts's tests.
