[**backend**](../../README.md)

***

[backend](../../modules.md) / [book](../README.md) / createBookService

# Function: createBookService()

> **createBookService**(`__namedParameters`): `object`

Defined in: book/book.service.ts:50

## Parameters

### \_\_namedParameters

`BookDeps`

## Returns

### countBooks()

> **countBooks**(`filters`): `Promise`\<`Result`\<`BookCountList`, `never`\>\>

#### Parameters

##### filters

`BookFilters`

#### Returns

`Promise`\<`Result`\<`BookCountList`, `never`\>\>

### deleteReview()

> **deleteReview**(`openLibraryKey`, `userId`): `Promise`\<`Result`\<`void`, `BookNotFound`\>\>

Deleting a review that isn't there changes nothing.

#### Parameters

##### openLibraryKey

`string`

##### userId

`number`

#### Returns

`Promise`\<`Result`\<`void`, `BookNotFound`\>\>

### findBookId()

> **findBookId**(`openLibraryKey`): `Promise`\<`Result`\<`number`, [`UnknownBook`](../type-aliases/UnknownBook.md)\>\>

The id of the catalog's book with the key, for a content that's about it.

#### Parameters

##### openLibraryKey

`string`

#### Returns

`Promise`\<`Result`\<`number`, [`UnknownBook`](../type-aliases/UnknownBook.md)\>\>

### getBook()

> **getBook**(`openLibraryKey`, `viewerId`): `Promise`\<`Result`\<`BookDetails`, `BookNotFound`\>\>

#### Parameters

##### openLibraryKey

`string`

##### viewerId

`number`

#### Returns

`Promise`\<`Result`\<`BookDetails`, `BookNotFound`\>\>

### listReviews()

> **listReviews**(`openLibraryKey`, `before`, `limit`): `Promise`\<`Result`\<`ReviewPage`, `BookNotFound`\>\>

#### Parameters

##### openLibraryKey

`string`

##### before

`number` \| `undefined`

##### limit

`number`

#### Returns

`Promise`\<`Result`\<`ReviewPage`, `BookNotFound`\>\>

### recommendBooks()

> **recommendBooks**(`userId`, `limit`): `Promise`\<`Result`\<`BookRecommendation`[], `never`\>\>

The books with the most tags among the user's interests, with those tags.

#### Parameters

##### userId

`number`

##### limit

`number`

#### Returns

`Promise`\<`Result`\<`BookRecommendation`[], `never`\>\>

### saveReview()

> **saveReview**(`openLibraryKey`, `userId`, `draft`): `Promise`\<`Result`\<`BookReview`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| `BookNotFound`\>\>

#### Parameters

##### openLibraryKey

`string`

##### userId

`number`

##### draft

###### scores

\{ `applicability`: `number` \| `null`; `depth`: `number` \| `null`; `difficulty`: `number` \| `null`; `overall`: `number`; `relevance`: `number` \| `null`; `timeliness`: `number` \| `null`; \} = `...`

###### scores.applicability

`number` \| `null` = `optionalScoreSchema`

###### scores.depth

`number` \| `null` = `optionalScoreSchema`

###### scores.difficulty

`number` \| `null` = `optionalScoreSchema`

###### scores.overall

`number` = `scoreSchema`

###### scores.relevance

`number` \| `null` = `optionalScoreSchema`

###### scores.timeliness

`number` \| `null` = `optionalScoreSchema`

###### text

`string` = `...`

#### Returns

`Promise`\<`Result`\<`BookReview`, [`UserNotFound`](../../user/type-aliases/UserNotFound.md) \| `BookNotFound`\>\>

### searchBooks()

> **searchBooks**(`filters`, `order`, `limit`, `offset`): `Promise`\<`Result`\<`BookList`, `never`\>\>

Without an order, the closest matches to a query first, or else the best rated first.

#### Parameters

##### filters

`BookFilters`

##### order

`"title"` \| `"relevance"` \| `"rating"` \| `"reviews"` \| `"newest"` \| `undefined`

##### limit

`number`

##### offset

`number`

#### Returns

`Promise`\<`Result`\<`BookList`, `never`\>\>
