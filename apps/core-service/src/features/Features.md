# Features

[← Readme](../../Readme.md)

`src/features/` groups the code into modules: one folder per part of the app, with its routes, logic, queries, schemas and tests side by side.

## Modules

### [Authentication](./auth/Auth.md)

Registering, signing in and out, and the access and refresh tokens. The routes that need a signed-in user are guarded by `createAuthMiddleware`, from the shared package [`@library-community/service-lib`](../../../../packages/service-lib/src/auth/auth-middleware.ts).

### [User](./user/User.md)

Users, their credentials and their email: looking a user up, saving one with the password hashed, changing the email, and deleting one after checking the password. Its routes serve the signed-in user's own account. Other modules use the `UserService` that `createUserService` builds, from [user/index.ts](./user/index.ts).

### [Profile](./profile/Profile.md)

What a user shows the other signed-in users about themselves, such as their avatar and cover, and how they change it, the users they follow, and finding users by name and by the interests and authors they share.

### [Tag](./tag/Tag.md)

The shared catalog of tags that interests, posts and catalog-service's books pick from: finding tags by name, and creating the ones that don't exist.

### [Author](./author/Author.md)

core-service's copy of catalog-service's authors, which users follow: the authors that catalog-service's seed saves, with the catalog's ids.

### [Image](./image/Image.md)

The images that posts and profiles show, such as a post's cover or a user's avatar: checking them with media-service, which keeps them, keeping core-service's copy of their sizes, and deleting them.

### [Post](./post/Post.md)

The posts on the users' walls: publishing, reading, editing and deleting them, by who may see them, and the feeds of the posts of the users followed and of the posts that draw the most attention.

### [Book](./book/Book.md)

core-service's copy of catalog-service's books, which posts are about: the books that catalog-service's seed saves, with the catalog's ids, and finding one by its key.

### [Comment](./comment/Comment.md)

The comments under the posts and the replies to them, one level deep, and their likes, for the readers of the post.

### [Health](./health/Health.md)

Whether the API can serve requests: the database answers a query.

### [Outbox](./outbox/Outbox.md)

The events that core-service sends to the other services, such as `user.deleted`: writing each in the transaction of its change, and relaying them to the queues of the services that read them, in Redis.

## Inside a module

```mermaid
flowchart LR
  app[create-app.ts] --> controller --> service --> repo --> db[(PostgreSQL)]
```

The controller handles HTTP, the service holds the logic, and the repo reads and writes a table. A module has only the layers it needs. Other modules use a module only through its `index.ts`.

## See also

- [Repo.md](../lib/repo/Repo.md): how a module's repo reads and writes its tables
- [Db.md](../db/Db.md): the database, its generated types and the migrations
