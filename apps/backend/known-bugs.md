# Known bugs

Bugs that are still to be fixed. Each one says what goes wrong, why, and how it can be fixed. Remove a bug from this file once it's fixed.

1. [`pnpm check` fails on an import cycle in the post module](#pnpm-check-fails-on-an-import-cycle-in-the-post-module)
2. [The repo layer's docs describe the classes that the factories replaced](#the-repo-layers-docs-describe-the-classes-that-the-factories-replaced)

## `pnpm check` fails on an import cycle in the post module

`pnpm check` runs `check:cycles`, and madge finds the cycle `features/post/post.repo.ts > features/post/post.utils.ts`. [post.utils.ts](src/features/post/post.utils.ts) imports the type `PostFields` from [post.repo.ts](src/features/post/post.repo.ts), and `post.repo.ts` imports `toPost()`, `readableBy()` and the counts from `post.utils.ts`. The import of `PostFields` holds only a type, but madge counts it too.

To fix it, move `PostFields` to [post.schemas.ts](src/features/post/post.schemas.ts), and import it from there in both files.

## The repo layer's docs describe the classes that the factories replaced

A repo is made by a factory, such as `createUserRepo(db)`, which runs its queries with the helpers of `createRepoHelpers(table)`, and a transaction is `transaction(db, work)`. These docs still describe the class `BaseRepo`, the file `base-repo.ts` and `repo.withDb(trx)`:

- [Repo.md](src/lib/repo/Repo.md): the overview, "Writing a repo", "Transactions", the files table and the diagram.
- [Entity-Error-Mapper.md](src/lib/repo/Entity-Error-Mapper.md): the mapper as a class that `BaseRepo`'s constructor builds.
- [Db.md](src/db/Db.md): the links to `base-repo.ts`, which no longer exists.
- [Post.md](src/features/post/Post.md): `findAccess`, which is now `findPostForPermissionCheck()`.
- The docs site's `04-advanced-guides/database/Repository.mdx`, in Bulgarian and in English: the `TagRepo` class and `withDb(trx)`.

To fix it, rewrite these parts for the factories, `transaction(db, work)` and `createEntityErrorMapper(table)`.
