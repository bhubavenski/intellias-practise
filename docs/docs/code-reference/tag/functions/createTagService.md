[**backend**](../../README.md)

***

[backend](../../modules.md) / [tag](../README.md) / createTagService

# Function: createTagService()

> **createTagService**(`tagRepo`): `object`

Defined in: tag/tag.service.ts:7

## Parameters

### tagRepo

`TagRepo`

## Returns

### findOrCreateTags()

> **findOrCreateTags**(`names`): `Promise`\<`Result`\<[`Tag`](../type-aliases/Tag.md)[], `never`\>\>

Each name's tag, created when none matches it. Names of one tag become one, in the first's
place.

#### Parameters

##### names

`string`[]

#### Returns

`Promise`\<`Result`\<[`Tag`](../type-aliases/Tag.md)[], `never`\>\>

### searchTags()

> **searchTags**(`query`, `limit`): `Promise`\<`Result`\<[`Tag`](../type-aliases/Tag.md)[], `never`\>\>

`query` is normalized as searchQuerySchema leaves it.

#### Parameters

##### query

`string`

##### limit

`number`

#### Returns

`Promise`\<`Result`\<[`Tag`](../type-aliases/Tag.md)[], `never`\>\>
