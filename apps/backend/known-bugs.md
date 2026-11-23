# Known bugs

Bugs found in a review of the whole project on 2026-11-22, which are still to be fixed. Each one says what goes wrong, why, and how it can be fixed. Remove a bug from this file once it's fixed.

1. [Confirmed](#confirmed)
   - [Deleting an account with a post that has a cover answers 500](#deleting-an-account-with-a-post-that-has-a-cover-answers-500)
   - [The wall of a deleted reader says that the session has ended](#the-wall-of-a-deleted-reader-says-that-the-session-has-ended)
   - [A post's page always shows the default avatar of its author](#a-posts-page-always-shows-the-default-avatar-of-its-author)
   - [The link form accepts http:// but asks for https://](#the-link-form-accepts-http-but-asks-for-https)
   - [The installation guide changes to a folder that doesn't exist](#the-installation-guide-changes-to-a-folder-that-doesnt-exist)
   - [The docs site's "Edit this page" and "GitHub" links lead to Docusaurus](#the-docs-sites-edit-this-page-and-github-links-lead-to-docusaurus)
2. [Suspected](#suspected)

## Confirmed

These bugs were reproduced, or read in the code.

### Deleting an account with a post that has a cover answers 500

`DELETE /me` fails for a user who has a post with a cover:

```mermaid
flowchart LR
  delete(["DELETE /me"]) --> user["the user's row is deleted"]
  user -->|"image_owner_fkey: CASCADE"| images["their images are deleted"]
  images -->|"post_cover_image_fkey: RESTRICT,<br/>the post still points to its cover"| error["Postgres error 23001"]
  error -->|"run() has no handler for it"| answer([500])
```

The user's posts would be deleted too, through `content_author_fkey`, but Postgres checks the cover's `RESTRICT` before it gets to them. [`userRepo.delete(id)`](src/features/user/user.repo.ts#L97) passes the query to `run()` without handlers, so the error is thrown.

To fix it, [`deleteAccount()`](src/features/user/user.service.ts#L102) can delete the user's content before the user, in one `transaction()`, or `post_cover_image_fkey` can become `DEFERRABLE`. An integration test with a user who has a post with a cover is missing. The sentence about deleting a user in [User.md](src/features/user/User.md#limitations) gives another reason for the same risk, and needs the same fix.

### The wall of a deleted reader says that the session has ended

`postsErrorMessage()` in [profile-posts.hook.ts](../frontend/app/features/profile/profile-posts.hook.ts#L182) groups `USER_NOT_FOUND` with the session's errors, so the wall of a reader who no longer exists shows "Your session has ended". The contract defines this 404 as a user that doesn't exist. It needs a message of its own, such as "This reader no longer exists."

### A post's page always shows the default avatar of its author

[post-content.tsx](../frontend/app/features/post/post-content.tsx#L50) renders `<Avatar className="size-8" />` without the image's address, and types its `author` prop as `User`, which has no avatar. A post's `author` is a `PostAuthor` with an `avatar`, which the feed's card already shows. The prop should be a `PostAuthor`, and the avatar should get `imageUrl(author.avatar.id)`.

### The link form accepts http:// but asks for https://

`linkUrlSchema` in [link-form.tsx](../frontend/app/features/post-editor/link-form.tsx#L7) accepts both `http` and `https` addresses, while the error says "Enter an address that starts with https://". The schema and the message should say the same.

### The installation guide changes to a folder that doesn't exist

[installation.mdx](../docs/docs/02-getting-started/installation.mdx) clones `intellias-practise`, then runs `cd intellias-project`. Both the Bulgarian page and its English translation should say `cd intellias-practise`.

### The docs site's "Edit this page" and "GitHub" links lead to Docusaurus

[docusaurus.config.ts](../docs/docusaurus.config.ts) still holds values from the Docusaurus template:

- `editUrl` and the navbar's "GitHub" link point to `facebook/docusaurus`.
- `tagline`, `url`, `organizationName` and the social card are the template's placeholders.
- The home page's meta description, the "Easy to Use / Powered by React" features, `src/pages/markdown-page.mdx` and the "Deployment" section of the docs README come from the template too.

## Suspected

These were reported by the review but not reproduced:

- The comment composer, in [comment-composer.tsx](../frontend/app/features/post/comment-composer.tsx#L35), may show the default avatar instead of the signed-in reader's own.
- [system-overview.mdx](../docs/docs/04-advanced-guides/system-overview.mdx) says that the backend asks Open Library while it runs. Only the `db:fetch-*` scripts do, and the seeds load what they saved, as [Author.md](src/features/author/Author.md) and [Book.md](src/features/book/Book.md) say.
- [configuration.mdx](../docs/docs/02-getting-started/configuration.mdx) and the auth guide say that sign-ins and sign-ups share a limit of 10 attempts in 15 minutes. Each `createRateLimit()` counts on its own, so the limit is likely 10 of each.
