[**backend**](../../README.md)

***

[backend](../../modules.md) / [comment](../README.md) / createCommentService

# Function: createCommentService()

> **createCommentService**(`__namedParameters`): `object`

Defined in: comment/comment.service.ts:43

Only who may read a post sees, likes and writes its comments.

## Parameters

### \_\_namedParameters

`CommentDeps`

## Returns

### createComment()

> **createComment**(`postId`, `authorId`, `__namedParameters`): `Promise`\<`Result`\<[`Comment`](../type-aliases/Comment.md), [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| [`PostNotFound`](../../post/type-aliases/PostNotFound.md) \| `UnknownComment` \| `ReplyToReply`\>\>

A reply is to a comment on the same post, which isn't a reply itself.

#### Parameters

##### postId

`number`

##### authorId

`number`

##### \_\_namedParameters

###### parentCommentId

`number` \| `null`

###### text

`string`

#### Returns

`Promise`\<`Result`\<[`Comment`](../type-aliases/Comment.md), [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| [`PostNotFound`](../../post/type-aliases/PostNotFound.md) \| `UnknownComment` \| `ReplyToReply`\>\>

### deleteComment()

> **deleteComment**(`commentId`, `editorId`): `Promise`\<`Result`\<`void`, `CommentNotFound` \| `NotCommentAuthor`\>\>

Its replies and likes go with it.

#### Parameters

##### commentId

`number`

##### editorId

`number`

#### Returns

`Promise`\<`Result`\<`void`, `CommentNotFound` \| `NotCommentAuthor`\>\>

### likeComment()

> **likeComment**(`commentId`, `userId`): `Promise`\<`Result`\<`void`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| `CommentNotFound`\>\>

Liking again changes nothing.

#### Parameters

##### commentId

`number`

##### userId

`number`

#### Returns

`Promise`\<`Result`\<`void`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| `CommentNotFound`\>\>

### listComments()

> **listComments**(`postId`, `viewerId`, `__namedParameters`): `Promise`\<`Result`\<`Comments`, [`PostNotFound`](../../post/type-aliases/PostNotFound.md)\>\>

#### Parameters

##### postId

`number`

##### viewerId

`number`

##### \_\_namedParameters

###### after?

`number`

###### limit

`number`

#### Returns

`Promise`\<`Result`\<`Comments`, [`PostNotFound`](../../post/type-aliases/PostNotFound.md)\>\>

### listReplies()

> **listReplies**(`commentId`, `viewerId`, `__namedParameters`): `Promise`\<`Result`\<`Comments`, `CommentNotFound`\>\>

#### Parameters

##### commentId

`number`

##### viewerId

`number`

##### \_\_namedParameters

###### after?

`number`

###### limit

`number`

#### Returns

`Promise`\<`Result`\<`Comments`, `CommentNotFound`\>\>

### replaceComment()

> **replaceComment**(`commentId`, `editorId`, `__namedParameters`): `Promise`\<`Result`\<[`Comment`](../type-aliases/Comment.md), `CommentNotFound` \| `NotCommentAuthor`\>\>

#### Parameters

##### commentId

`number`

##### editorId

`number`

##### \_\_namedParameters

###### text

`string`

#### Returns

`Promise`\<`Result`\<[`Comment`](../type-aliases/Comment.md), `CommentNotFound` \| `NotCommentAuthor`\>\>

### unlikeComment()

> **unlikeComment**(`commentId`, `userId`): `Promise`\<`Result`\<`void`, `CommentNotFound`\>\>

Removing a like that isn't there changes nothing.

#### Parameters

##### commentId

`number`

##### userId

`number`

#### Returns

`Promise`\<`Result`\<`void`, `CommentNotFound`\>\>
