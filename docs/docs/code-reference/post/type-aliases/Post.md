[**backend**](../../README.md)

***

[backend](../../modules.md) / [post](../README.md) / Post

# Type Alias: Post

> **Post** = `object`

Defined in: post/post.schemas.ts:136

## Properties

### author

> **author**: `PostAuthor`

Defined in: post/post.schemas.ts:138

***

### body

> **body**: `string`

Defined in: post/post.schemas.ts:143

***

### book

> **book**: [`Book`](../../book/type-aliases/Book.md) \| `null`

Defined in: post/post.schemas.ts:145

***

### commentCount

> **commentCount**: `number`

Defined in: post/post.schemas.ts:148

***

### coverImage

> **coverImage**: [`Image`](../../image/type-aliases/Image.md) \| `null`

Defined in: post/post.schemas.ts:144

***

### createdAt

> **createdAt**: `Date`

Defined in: post/post.schemas.ts:154

***

### id

> **id**: `number`

Defined in: post/post.schemas.ts:137

***

### isRepost

> **isRepost**: `boolean`

Defined in: post/post.schemas.ts:150

***

### likeCount

> **likeCount**: `number`

Defined in: post/post.schemas.ts:147

***

### likedByMe

> **likedByMe**: `boolean`

Defined in: post/post.schemas.ts:149

***

### repostCount

> **repostCount**: `number`

Defined in: post/post.schemas.ts:153

***

### repostOf

> **repostOf**: `Post` \| `null`

Defined in: post/post.schemas.ts:152

Never a repost itself; null for a repost whose post is gone or private since.

***

### summary

> **summary**: `string` \| `null`

Defined in: post/post.schemas.ts:142

***

### tags

> **tags**: [`Tag`](../../tag/type-aliases/Tag.md)[]

Defined in: post/post.schemas.ts:146

***

### title

> **title**: `string` \| `null`

Defined in: post/post.schemas.ts:141

Null only for a repost.

***

### updatedAt

> **updatedAt**: `Date`

Defined in: post/post.schemas.ts:155

***

### visibility

> **visibility**: [`Visibility`](Visibility.md)

Defined in: post/post.schemas.ts:139
