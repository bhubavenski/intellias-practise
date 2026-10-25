[**backend**](../../README.md)

***

[backend](../../modules.md) / [user](../README.md) / createUserService

# Function: createUserService()

> **createUserService**(`userRepo`): `object`

Defined in: user/user.service.ts:34

## Parameters

### userRepo

`UserRepo`

## Returns

### createUser()

> **createUser**(`user`): `Promise`\<`Result`\<[`User`](../interfaces/User.md), [`NameTaken`](../type-aliases/NameTaken.md) \| [`EmailTaken`](../type-aliases/EmailTaken.md)\>\>

NAME_TAKEN when both the name and the email are taken.

#### Parameters

##### user

`CreateUser`

#### Returns

`Promise`\<`Result`\<[`User`](../interfaces/User.md), [`NameTaken`](../type-aliases/NameTaken.md) \| [`EmailTaken`](../type-aliases/EmailTaken.md)\>\>

### deleteAccount()

> **deleteAccount**(`id`, `password`): `Promise`\<`Result`\<`void`, [`UserNotFound`](../type-aliases/UserNotFound.md) \| [`WrongPassword`](../type-aliases/WrongPassword.md)\>\>

#### Parameters

##### id

`number`

##### password

`string`

#### Returns

`Promise`\<`Result`\<`void`, [`UserNotFound`](../type-aliases/UserNotFound.md) \| [`WrongPassword`](../type-aliases/WrongPassword.md)\>\>

### getAccount()

> **getAccount**(`id`): `Promise`\<`Result`\<[`Account`](../interfaces/Account.md), [`UserNotFound`](../type-aliases/UserNotFound.md)\>\>

#### Parameters

##### id

`number`

#### Returns

`Promise`\<`Result`\<[`Account`](../interfaces/Account.md), [`UserNotFound`](../type-aliases/UserNotFound.md)\>\>

### getUser()

> **getUser**(`name`): `Promise`\<`Result`\<`UserWithPasswordHash`, [`UserNotFound`](../type-aliases/UserNotFound.md)\>\>

#### Parameters

##### name

`string`

#### Returns

`Promise`\<`Result`\<`UserWithPasswordHash`, [`UserNotFound`](../type-aliases/UserNotFound.md)\>\>

### getUserById()

> **getUserById**(`id`): `Promise`\<`Result`\<[`User`](../interfaces/User.md), [`UserNotFound`](../type-aliases/UserNotFound.md)\>\>

#### Parameters

##### id

`number`

#### Returns

`Promise`\<`Result`\<[`User`](../interfaces/User.md), [`UserNotFound`](../type-aliases/UserNotFound.md)\>\>

### updateEmail()

> **updateEmail**(`id`, `setting`): `Promise`\<`Result`\<\{ `email`: `string`; `isPublic`: `boolean`; \}, [`UserNotFound`](../type-aliases/UserNotFound.md) \| [`EmailTaken`](../type-aliases/EmailTaken.md)\>\>

#### Parameters

##### id

`number`

##### setting

###### email

`string` = `emailSchema`

###### isPublic

`boolean` = `...`

#### Returns

`Promise`\<`Result`\<\{ `email`: `string`; `isPublic`: `boolean`; \}, [`UserNotFound`](../type-aliases/UserNotFound.md) \| [`EmailTaken`](../type-aliases/EmailTaken.md)\>\>
