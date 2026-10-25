[**backend**](../../README.md)

***

[backend](../../modules.md) / [author](../README.md) / createAuthorService

# Function: createAuthorService()

> **createAuthorService**(`authorRepo`): `object`

Defined in: author/author.service.ts:11

## Parameters

### authorRepo

`AuthorRepo`

## Returns

### getAuthor()

> **getAuthor**(`openLibraryKey`): `Promise`\<`Result`\<\{ `id`: `number`; `name`: `string`; `openLibraryKey`: `string`; `topWork`: `string` \| `null`; \}, `AuthorNotFound`\>\>

#### Parameters

##### openLibraryKey

`string`

#### Returns

`Promise`\<`Result`\<\{ `id`: `number`; `name`: `string`; `openLibraryKey`: `string`; `topWork`: `string` \| `null`; \}, `AuthorNotFound`\>\>

### searchAuthors()

> **searchAuthors**(`query`, `limit`): `Promise`\<`Result`\<`object`[], `never`\>\>

`query` is normalized as searchQuerySchema leaves it.

#### Parameters

##### query

`string`

##### limit

`number`

#### Returns

`Promise`\<`Result`\<`object`[], `never`\>\>
