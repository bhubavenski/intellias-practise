[**backend**](../../README.md)

***

[backend](../../modules.md) / [post](../README.md) / createPostService

# Function: createPostService()

> **createPostService**(`__namedParameters`): `object`

Defined in: post/post.service.ts:71

## Parameters

### \_\_namedParameters

`PostDeps`

## Returns

### checkPostReadable()

> **checkPostReadable**(`id`, `viewerId`): `Promise`\<`Result`\<`void`, [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>

For the rows that belong to a post, such as its comments, which only its readers see.

#### Parameters

##### id

`number`

##### viewerId

`number`

#### Returns

`Promise`\<`Result`\<`void`, [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>

### countUserPosts()

> **countUserPosts**(`userId`, `viewerId`, `__namedParameters`): `Promise`\<`Result`\<`WallCounts`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md)\>\>

How many of the user's posts that the viewer may read each tag and each book would list.

#### Parameters

##### userId

`number`

##### viewerId

`number`

##### \_\_namedParameters

`object` & `Omit`\<`Omit`\<\{ `area`: (`"backend"` \| `"mobile"` \| `"languages"` \| `"frontend"` \| `"databases"` \| `"security"` \| `"devops"` \| `"architecture"` \| `"testing"` \| `"algorithms"` \| `"ai"`)[]; `bookKey?`: `string`; `tagId`: `number`[]; `type?`: `"original"` \| `"repost"`; `visibility`: (`"public"` \| `"followers"` \| `"private"`)[]; \}, `"visibility"`\>, `"tagId"` \| `"area"` \| `"query"` \| `"bookKey"`\> & `object`

#### Returns

`Promise`\<`Result`\<`WallCounts`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md)\>\>

### createPost()

> **createPost**(`authorId`, `draft`): `Promise`\<`Result`\<[`Post`](../type-aliases/Post.md), `UnknownPost` \| `NotRepostable` \| `DraftError`\>\>

A repost of a repost reposts its original, so that reposts aren't nested.

#### Parameters

##### authorId

`number`

##### draft

###### body

`string` = `...`

###### bookKey

`string` \| `null` = `...`

###### coverImageId

`string` \| `null` = `...`

###### repostOfId

`number` \| `null` = `...`

###### summary

`string` \| `null` = `...`

###### tags

`string`[] = `...`

###### title

`string` \| `null` = `...`

###### visibility

`"public"` \| `"followers"` \| `"private"` = `...`

#### Returns

`Promise`\<`Result`\<[`Post`](../type-aliases/Post.md), `UnknownPost` \| `NotRepostable` \| `DraftError`\>\>

### deletePost()

> **deletePost**(`id`, `editorId`): `Promise`\<`Result`\<`void`, [`PostNotFound`](../type-aliases/PostNotFound.md) \| `NotPostAuthor`\>\>

Its cover is deleted too.

#### Parameters

##### id

`number`

##### editorId

`number`

#### Returns

`Promise`\<`Result`\<`void`, [`PostNotFound`](../type-aliases/PostNotFound.md) \| `NotPostAuthor`\>\>

### getPost()

> **getPost**(`id`, `viewerId`): `Promise`\<`Result`\<[`Post`](../type-aliases/Post.md), [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>

A post that the viewer may not read isn't found, so that its existence isn't told.

#### Parameters

##### id

`number`

##### viewerId

`number`

#### Returns

`Promise`\<`Result`\<[`Post`](../type-aliases/Post.md), [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>

### likePost()

> **likePost**(`id`, `userId`): `Promise`\<`Result`\<`void`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>

Liking again changes nothing.

#### Parameters

##### id

`number`

##### userId

`number`

#### Returns

`Promise`\<`Result`\<`void`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>

### listFollowingFeed()

> **listFollowingFeed**(`viewerId`, `__namedParameters`): `Promise`\<`Result`\<`Wall`, `never`\>\>

The public posts and reposts of the users the viewer follows, and those for their
followers, the newest first.

#### Parameters

##### viewerId

`number`

##### \_\_namedParameters

`object` & `Omit`\<\{ `area`: (`"backend"` \| `"mobile"` \| `"languages"` \| `"frontend"` \| `"databases"` \| `"security"` \| `"devops"` \| `"architecture"` \| `"testing"` \| `"algorithms"` \| `"ai"`)[]; `before?`: `number`; `bookKey?`: `string`; `limit`: `number`; `period`: `"year"` \| `"week"` \| `"day"` \| `"month"` \| `"all"`; `query?`: `string`; `tagId`: `number`[]; \}, `"tagId"` \| `"area"` \| `"query"` \| `"bookKey"`\>

#### Returns

`Promise`\<`Result`\<`Wall`, `never`\>\>

### listTrendingFeed()

> **listTrendingFeed**(`viewerId`, `__namedParameters`): `Promise`\<`Result`\<`TrendingFeed`, `never`\>\>

Every user's public posts, the ones that draw the most attention first. The first page
counts the places up to now; the next ones up to the first page's `rankedAt`.

#### Parameters

##### viewerId

`number`

##### \_\_namedParameters

`object` & `Omit`\<\{ `area`: (`"backend"` \| `"mobile"` \| `"languages"` \| `"frontend"` \| `"databases"` \| `"security"` \| `"devops"` \| `"architecture"` \| `"testing"` \| `"algorithms"` \| `"ai"`)[]; `bookKey?`: `string`; `limit`: `number`; `offset`: `number`; `period`: `"year"` \| `"week"` \| `"day"` \| `"month"` \| `"all"`; `query?`: `string`; `rankedAt?`: `Date`; `tagId`: `number`[]; \}, `"tagId"` \| `"area"` \| `"query"` \| `"bookKey"`\>

#### Returns

`Promise`\<`Result`\<`TrendingFeed`, `never`\>\>

### listUserPosts()

> **listUserPosts**(`userId`, `viewerId`, `__namedParameters`): `Promise`\<`Result`\<`Wall`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md)\>\>

The user's posts that the viewer may read, and that match the filters.

#### Parameters

##### userId

`number`

##### viewerId

`number`

##### \_\_namedParameters

`object` & `Omit`\<`Omit`\<\{ `area`: (`"backend"` \| `"mobile"` \| `"languages"` \| `"frontend"` \| `"databases"` \| `"security"` \| `"devops"` \| `"architecture"` \| `"testing"` \| `"algorithms"` \| `"ai"`)[]; `before?`: `number`; `bookKey?`: `string`; `limit`: `number`; `tagId`: `number`[]; `type?`: `"original"` \| `"repost"`; `visibility`: (`"public"` \| `"followers"` \| `"private"`)[]; \}, `"visibility"`\>, `"tagId"` \| `"area"` \| `"query"` \| `"bookKey"`\> & `object`

#### Returns

`Promise`\<`Result`\<`Wall`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md)\>\>

### replacePost()

> **replacePost**(`id`, `editorId`, `draft`): `Promise`\<`Result`\<[`Post`](../type-aliases/Post.md), [`PostNotFound`](../type-aliases/PostNotFound.md) \| `NotPostAuthor` \| `MissingTitle` \| `DraftError`\>\>

A cover that the edit removes or replaces is deleted. A repost stays a repost of the same
post, and may be left without a title; any other post needs one.

#### Parameters

##### id

`number`

##### editorId

`number`

##### draft

###### body

`string` = `...`

###### bookKey

`string` \| `null` = `...`

###### coverImageId

`string` \| `null` = `...`

###### summary

`string` \| `null` = `...`

###### tags

`string`[] = `...`

###### title

`string` \| `null` = `...`

###### visibility

`"public"` \| `"followers"` \| `"private"` = `...`

#### Returns

`Promise`\<`Result`\<[`Post`](../type-aliases/Post.md), [`PostNotFound`](../type-aliases/PostNotFound.md) \| `NotPostAuthor` \| `MissingTitle` \| `DraftError`\>\>

### unlikePost()

> **unlikePost**(`id`, `userId`): `Promise`\<`Result`\<`void`, [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>

Removing a like that isn't there changes nothing.

#### Parameters

##### id

`number`

##### userId

`number`

#### Returns

`Promise`\<`Result`\<`void`, [`PostNotFound`](../type-aliases/PostNotFound.md)\>\>
