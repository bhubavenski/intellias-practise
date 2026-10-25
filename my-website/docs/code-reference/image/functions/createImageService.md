[**backend**](../../README.md)

***

[backend](../../modules.md) / [image](../README.md) / createImageService

# Function: createImageService()

> **createImageService**(`__namedParameters`): `object`

Defined in: image/image.service.ts:36

## Parameters

### \_\_namedParameters

`ImageDeps`

## Returns

### deleteImage()

> **deleteImage**(`id`): `Promise`\<`void`\>

Deletes the row, then the file. An image that is still shown, e.g. as a post's cover or a
user's avatar, is kept, and the attempt logged.

#### Parameters

##### id

`string`

#### Returns

`Promise`\<`void`\>

### getImageFile()

> **getImageFile**(`id`): `Promise`\<`Result`\<`StoredObject`, [`ImageNotFound`](../type-aliases/ImageNotFound.md)\>\>

Only an image that has a row: a file whose row went with its owner isn't served.

#### Parameters

##### id

`string`

#### Returns

`Promise`\<`Result`\<`StoredObject`, [`ImageNotFound`](../type-aliases/ImageNotFound.md)\>\>

### getOwnImage()

> **getOwnImage**(`id`, `ownerId`): `Promise`\<`Result`\<[`Image`](../type-aliases/Image.md), [`UnknownImage`](../type-aliases/UnknownImage.md)\>\>

UNKNOWN_IMAGE also for another user's image, so that its owner isn't revealed.

#### Parameters

##### id

`string`

##### ownerId

`number`

#### Returns

`Promise`\<`Result`\<[`Image`](../type-aliases/Image.md), [`UnknownImage`](../type-aliases/UnknownImage.md)\>\>

### uploadImage()

> **uploadImage**(`ownerId`, `file`): `Promise`\<`Result`\<[`Image`](../type-aliases/Image.md), `UnsupportedImageType` \| `InvalidImage` \| [`OwnerNotFound`](../type-aliases/OwnerNotFound.md)\>\>

Stores the file as a WebP, upright and without its metadata. The type is told by the file's
first bytes, not by what the client says it is.

#### Parameters

##### ownerId

`number`

##### file

`Buffer`

#### Returns

`Promise`\<`Result`\<[`Image`](../type-aliases/Image.md), `UnsupportedImageType` \| `InvalidImage` \| [`OwnerNotFound`](../type-aliases/OwnerNotFound.md)\>\>
