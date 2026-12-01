# План: картинките стават отделна услуга `media-service`

## Съдържание

- [Контекст](#контекст)
- [Решения](#решения)
- [Начин на работа](#начин-на-работа)
- [Какво показва кодът извън документа](#какво-показва-кодът-извън-документа)
- [Стъпка 0 — commit на некомитнатите промени (готова)](#стъпка-0--commit-на-некомитнатите-промени-готова)
- [Стъпка 1 — общ пакет `packages/service-lib`](#стъпка-1--общ-пакет-packagesservice-lib)
- [Стъпка 2 — токени с RS256](#стъпка-2--токени-с-rs256)
- [Стъпка 3 — gateway, Redis и frontend в Kubernetes](#стъпка-3--gateway-redis-и-frontend-в-kubernetes)
- [Стъпка 4 — нова услуга `apps/media-service`](#стъпка-4--нова-услуга-appsmedia-service)
- [Стъпка 5 — core минава към `media-service`](#стъпка-5--core-минава-към-media-service)
- [Стъпка 6 — събитие `user.deleted` с outbox](#стъпка-6--събитие-userdeleted-с-outbox)
- [Проверка за всяка стъпка](#проверка-за-всяка-стъпка)

## Контекст

Програмата изисква поне две услуги, а бекендът `apps/backend` днес е една Koa програма с девет модула и една база. Документът „Как да разделим бекенда на микроуслуги“ (artifact `KxEQH5mXbk5sdHTBKYM4yX`) избира модула `image` за първа отделна услуга. Останалите модули ползват `image` само през две функции, `getOwnImageBy(id, ownerId)` и `deleteImage(id)`, а `sharp` натоварва процесора. Целта до финалното демо на `10` декември е отделянето на картинките. Отделянето на каталога, което artifact-ът описва като последна стъпка, не е част от този план.

Изискването „поне две услуги“ значи отделни процеси, всеки със своя база и свой API, а не логическо разделение вътре в една програма.

## Решения

За отворените въпроси от artifact-а са взети следните решения:
- Първата отделна услуга е `media-service`, а не каталогът.
- Gateway-ят пред услугите е nginx.
- Токените се подписват с RS256, така че само core може да издава токени.
- Опашката за събития е BullMQ върху Redis.
- Outbox влиза още за демото, така че събитието `user.deleted` не се губи, когато Redis не отговаря.
- Всяка услуга носи свой OpenAPI файл, а frontend-ът ползва един файл, слят от публичните файлове на услугите.

Средите се поддържат така:
- Docker Compose остава за локална разработка.
- Kubernetes с `kind` е средата за демото в prod. В него влизат gateway-ят на порт `31111` и frontend-ът.
- Всяка стъпка обновява и Compose, и Kubernetes.

## Начин на работа

Работата върви по следните правила:
- Работата по кода започва едва след изрично разрешение.
- Кодът следва всички правила за писане на код от `global/rules/code.md` в репото `ai-agent-rules` и от `CLAUDE.md` в корена на това репо.
- Няма PR-и и клонове. Всяка стъпка е един или няколко commit-а директно в `main-staging`, а push става само при изрична молба.
- Стъпката е готова, когато има свои тестове, тестовете на засегнатия код минават, e2e тестовете минават и проверката в браузъра като влязъл демо читател минава. Проверката в браузъра се прави в Compose, а за стъпките, които променят Kubernetes, и в `kind`.

## Какво показва кодът извън документа

Прегледът на кода показа неща, които artifact-ът не описва:
- **Демо данните качват корици директно.** Seed файлът `src/db/demo-seeds/02-posts.ts` вика `objectStorage.put(...)` и създава записи в таблицата `image`. След разделянето core не стига до MinIO, затова seed-ът ще качва кориците през `media-service`.
- **Kubernetes е недовършен.** Файлът `deployments/kube/config.prod.yaml` съдържа само Pod-овете `backend`, `db` и `storage`, без Service за backend-а и без frontend.
- **Новите бази трябва да се създадат.** `POSTGRES_DB` създава база само при празен volume, така че базата `media` няма да се появи в съществуващия dev volume. Затова `media-service` ще има скрипт `db:create`, който създава базата, ако я няма, и върви преди миграциите в Compose и в Kubernetes.
- **Node може да пуска `.ts` файловете на общия пакет.** Artifact-ът твърди обратното, но pnpm слага пакета от workspace-а в `node_modules` като връзка (symlink), а Node следва връзката до истинския път на пакета, който не е под `node_modules`. Затова dev режимът и тестовете четат пакета направо от `.ts` файловете му, без компилиране.
- **Седем repo файла правят join с таблицата `image`**, за да вземат ширината и височината: `post.repo.ts`, `comment.repo.ts`, `user.repo.ts`, `profile-image.repo.ts`, `user-follow.repo.ts`, `user-search.repo.ts` и `book-review.repo.ts`. Заявките им не се променят, защото копието на картинките в core пази същите колони.
- **Пътищата в artifact-а са стари.** Compose файловете вече са в `deployments/docker/`, не в `docker/`.

## Стъпка 0 — commit на некомитнатите промени (готова)

Некомитнатите промени в `main-staging` влязоха в два commit-а:
- `869fafc feat(post): change only the fields that an edit of a post sends` съдържа промяната от PUT към частично редактиране на пост: backend-а, `openapi.yaml`, генерирания SDK и редактора във frontend-а.
- `2d3a899 chore(kube): rename the manifest to config.prod.yaml and add the kind cluster's config` съдържа преименувания `config.prod.yaml` и новия `kind-config.yaml`. Празният временен файл `deployments/kube/cluster.config.tmp.yaml` е изтрит.

## Стъпка 1 — общ пакет `packages/service-lib`

Стъпката мести общия код в нов пакет `@library-community/service-lib`, без да променя поведението. В пакета отива кодът, който трябва и на двете услуги:
- logger-ът, middleware-ите `globalLogger`, `globalExceptionHandler` и `createRateLimit(...)`;
- repo слоят от `lib/repo/` (`createRepoHelpers(...)`, `transaction(...)` и картирането на грешките от базата);
- `parse-body.ts`, `parse-query.ts`, `parse-headers.ts`, `service-error.ts` и `object-storage.ts`;
- `readSecret(...)` от `load-config.ts`;
- `verifyToken(...)` и `createAuthMiddleware(jwtSecret)`.

Помощниците за конкретни заявки (`page.ts`, `search-query.ts`, `filter-condition.ts` и `escape-like.ts`) остават в бекенда.

Пакетът не може да чете конфигурацията на услугата, затова общият код се свързва с нея така:
- Logger-ът чете `LOG_LEVEL` и `LOG_FORMAT` от средата сам и дава схемата им, `logConfigSchema`. `ConfigSchema` на бекенда я разгъва в себе си, така че грешна стойност пак спира услугата при старт.
- `createGlobalLogger(service)` получава името на услугата, което всеки запис в лога носи.
- Repo слоят е типизиран срещу генерирания тип `DB` и каталога на ограниченията на всяка услуга. Пакетът дава `createRepoLayer(...)`, който получава каталога и прага за бавни заявки (`SLOW_QUERY_MS`) и връща `createRepoHelpers(table)`. `transaction(...)` извежда типа на базата от аргумента си и не се нуждае от фабрика.

Пакетът се зарежда така:
- `exports` на пакета има условие `development`, което сочи към `src/index.ts`. Dev контейнерите го включват с `NODE_OPTIONS=--conditions=development`, Vitest с `resolve.conditions`, а typecheck-ът с `customConditions` в `tsconfig.json`.
- Production образът ползва компилирания `dist/` на пакета. `turbo.json` строи пакета преди услугите (`"dependsOn": ["^build"]`), а `apps/backend/Dockerfile` го строи преди `pnpm deploy`.

Тестовете се разделят така:
- Тестовете, които не зависят от базата и каталога на бекенда (на logger-а, на двата middleware-а и на `ServiceError`), се местят в пакета.
- Тестовете на repo слоя и на `object-storage.ts` остават в бекенда, защото проверяват слоя с истинския каталог и с MinIO. В тях се променят само import-ите.

**Проверка:** тестовете на пакета и на backend-а минават, `pnpm check` минава, а `npm run build` и `node dist/src/app.js` стартират. e2e тестовете минават.

## Стъпка 2 — токени с RS256

Стъпката сменя подписа на токените:
- `tokens.ts` подписва с частния ключ и `algorithm: 'RS256'`, а `verifyToken(...)` в пакета проверява с публичния ключ.
- `JWT_SECRET` се заменя с два secret-а: `jwt_private_key`, който получава само core, и `jwt_public_key`, който получават core и `media-service`.
- Тестовите ключове се commit-ват в `deployments/docker/test-secrets/`. Dev ключовете се генерират с `openssl` и се пазят извън git, както днешните secrets.
- `loadConfig(...)` чете новите secrets. `Auth.md`, README-то на backend-а (командата `kubectl create secret`) и Kubernetes secret-ът `backend-secrets` се обновяват.

**Проверка:** тестовете на `auth` минават, включително нов тест, че токен, подписан с друг ключ, получава `401`. Входът и `refresh` минават в браузъра.

## Стъпка 3 — gateway, Redis и frontend в Kubernetes

Новият файл `deployments/gateway/nginx.conf` описва gateway-я:
- `client_max_body_size 6m`, защото nginx отказва тяло над `1` MB, а качването на картинка позволява до `5` MB;
- `location /internal/ { return 404; }`, за да не стигат вътрешните пътища до браузъра;
- заглавките `X-Forwarded-For` и `X-Request-Id`;
- `location /` към `backend:3000`.

В Compose се променят следните услуги:
- новата услуга `gateway` слуша на порт `3000`, а `backend` вече не отваря порт към хоста;
- добавя се услугата `redis`;
- `e2e` върви в мрежата на `gateway` (`network_mode: service:gateway`).

В core се променя следното:
- `createRateLimit(...)` пази броячите в Redis (`driver: 'redis'` с `ioredis`), с нова настройка `REDIS_URL` в `ConfigSchema`;
- `app.proxy = true`, така че rate limit-ът различава клиентите по `X-Forwarded-For`;
- `globalLogger` взима `X-Request-Id` от заявката, когато го има, вместо да прави нов `randomUUID()`.

В Kubernetes се добавя следното:
- nginx конфигурацията отива в ConfigMap, а gateway-ят е Pod със Service от тип `NodePort` на порт `31111`;
- backend-ът получава Service;
- `redis` получава Pod и Service;
- frontend-ът е Pod със Service от тип `NodePort` на нов порт `31112`, добавен и в `kind-config.yaml`. Образът му се строи с `VITE_API_URL=http://localhost:31111`, а `CORS_ORIGIN` на backend-а е `http://localhost:31112`. Двата адреса са на един и същ сайт, защото портът не се брои, така че бисквитката `SameSite=Strict` продължава да работи;
- README-то описва `kind create cluster`, `kind load docker-image` и `kubectl apply`.

**Проверка:**
- e2e тестовете минават през gateway-а.
- Integration тест показва, че две заявки с различен `X-Forwarded-For` имат отделни лимити.
- В `kind` входът на `http://localhost:31112` минава срещу API-то на `http://localhost:31111`.

## Стъпка 4 — нова услуга `apps/media-service`

Стъпката създава новата услуга, но gateway-ят още не ѝ праща заявки:
- Структурата повтаря тази на backend-а: `src/app.ts`, `src/create-app.ts`, `src/config.ts`, `knexfile.ts`, `Dockerfile`, `vitest.config.ts` с проекти `unit` и `integration`, генерирани типове с `kysely-codegen` и `madge`.
- Модулът `image` се копира заедно с тестовете си, а функциите `uploadImage(...)` и `getImageFileBy(...)` остават същите.
- Услугата има своя база `media`, със скрипт `db:create` и миграция за таблицата `image`. Таблицата няма външен ключ към `user`, затова грешката `OWNER_NOT_FOUND` отпада. Ограничението, което това носи, се описва в `apps/media-service/Image.md`.
- Вътрешният път `GET /internal/images/{imageId}?ownerId=` връща `200 { id, ownerId, width, height }`, а за картинка, която не съществува или е на друг читател, връща `404 UNKNOWN_IMAGE`.
- Вътрешният път `DELETE /internal/images/{imageId}` връща `204` и трие записа и файла.
- Compose получава услугите `media-service`, `media-migrate` и `media-service-test` и базата `media_test` в `db-test`. Услугата ползва същия MinIO и същия bucket `images`.
- Kubernetes получава Pod `media-service` с initContainer-и `wait-for-db` и `migrate` (`db:create` и после `db:migrate`), плюс Service.

Договорите на API-то се разделят по услуги:
- Core пази своя договор в `apps/backend/openapi.yaml`, преместен от `packages/openapi/`.
- `media-service` пази публичните пътища `/images` в `apps/media-service/openapi.yaml`, а вътрешните в `apps/media-service/openapi.internal.yaml`.
- Общите схеми (тялото на грешка `{ code, message }`, `Image` и схемата за сигурност) отиват в `packages/openapi/shared.yaml`, а файловете на услугите ги реферират с `$ref`.
- Скриптът `bundle` в `packages/openapi` слива с `redocly join` файла `packages/openapi/api.yaml`, който държи общото описание на API-то, с публичните файлове на услугите в `packages/openapi/openapi.yaml`, на същия път като досега, а `lint` проверява всички файлове. Генераторът на SDK във frontend-а и Swagger страницата четат слетия файл, а вътрешните файлове не влизат в него.

**Проверка:**
- Копираните тестове минават в `media-service-test`.
- Integration тест показва, че картинка на друг читател на вътрешния път връща `404`.
- Слетият OpenAPI файл генерира същия SDK във frontend-а като днешния `openapi.yaml`.
- `node dist/src/app.js` стартира, а Pod-ът е `Ready` в `kind`.

## Стъпка 5 — core минава към `media-service`

Core получава нов модул `src/features/image-client/`:
- `createImageClient(settings)` има методите `getOwnImageBy(id, ownerId)` и `deleteImage(id)`. Типовете на клиента се генерират от `apps/media-service/openapi.internal.yaml` с `@hey-api/openapi-ts` чрез скрипта `api:generate` на backend-а. Двете заявки са с `fetch` на Node, защото генерираният fetch клиент не минава по-строгите проверки на типовете в backend-а (`exactOptionalPropertyTypes`) и иска типа `BodyInit` на браузъра.
- Методите връщат `ResultAsync`. Мрежова грешка, отговор след повече от `MEDIA_SERVICE_TIMEOUT_MS` (по подразбиране `3` секунди) и отговор `5xx` стават грешката `IMAGE_SERVICE_UNAVAILABLE` от файла `image-client.errors.ts`, а контролерите на `post` и `profile` я превръщат в `503`.
- Клиентът праща `X-Request-Id` нататък. Пакетът `service-lib` дава id-то на текущата заявка с новата функция `getCurrentRequestId()`.

Таблицата `image` в core става копие на картинките, които core показва:
- Копието пази само `id`, `ownerId`, `width` и `height`.
- Когато картинка стане аватар, корица на профил или корица на пост, repo-то създава запис в копието (`onConflict('id').doNothing()`) в същата транзакция като промяната.
- `deleteImage(id)` първо трие записа в копието. Ако repo-то върне `IMAGE_STILL_SHOWN`, функцията спира, а иначе вика `DELETE /internal/images/{id}`.

Останалата част на core се променя така:
- Модулът `src/features/image/` в core губи контролера, качването и тестовете им. Остават repo-то на копието, `imageFromJoin(...)`, които седемте repo файла ползват, и услугата `createImageService(...)`. Услугата вече ползва клиента: `getOwnImageBy(...)` препраща към `media-service`, а `deleteImage(...)` трие копието и после изображението в `media-service`. Така `createPostService(...)` и `createProfileService(...)` запазват зависимостта си `imageService`.
- От `create-app.ts` отпада `createImageRouter(...)`, а от `app.ts` отпада `setupObjectStorage()`.
- От `ConfigSchema` отпадат настройките `STORAGE_*`, а от Compose и Kubernetes отпада secret-ът `storage_secret_key` за backend-а.
- Seed файлът `02-posts.ts` качва кориците през `media-service` и създава записи в копието, а `migrate` чака `media-service` да е готова.

Преминаването не губи картинки:
- Скриптът `db:import-backend-images` на `media-service` копира записите от таблицата `image` на core в базата `media`. Размерът в байтове идва от файла в MinIO, така че скриптът работи и след миграцията, която маха колоната `sizeBytes`. Пуска се веднъж, ръчно, в среда, създадена преди стъпката.
- Gateway-ят праща `/images` към `media-service`, в Compose и в ConfigMap-а за Kubernetes.
- Миграция в core маха колоните `sizeBytes` и `createdAt` от копието.

**Проверка:**
- Тестовете на `post` и `profile` минават, с нови тестове за `503` при `IMAGE_SERVICE_UNAVAILABLE` и за записа в копието, когато картинка стане аватар или корица.
- Тестовете на клиента срещу фалшив HTTP сървър покриват четири случая: успешен отговор, `404`, прекъсната връзка и закъснение над `3` секунди.
- В браузъра, в Compose и в `kind`, демо читател качва аватар и пост с корица и ги вижда в профила и във feed-а.

## Стъпка 6 — събитие `user.deleted` с outbox

Core пуска събитие, когато читател изтрие акаунта си:
- Core получава таблицата `outbox_event` с колоните `id`, `type`, `payload jsonb`, `createdAt` и `sentAt`, която може да е `null`.
- `userRepo.delete(userId)` създава запис `user.deleted { userId }` в същата транзакция, в която трие читателя.

Цикъл в core праща събитията към опашката:
- Всяка секунда цикълът вади до `100` неизпратени записа с `for update skip locked`.
- Всяко събитие влиза в опашката `events` на BullMQ с `jobId` `outbox-<id на записа>`, така че едно събитие не влиза два пъти. Числото само не става, защото BullMQ отказва `jobId`, което е цяло число.
- Цикълът отбелязва `sentAt` в същата транзакция. Неуспешен опит не отбелязва нищо, а следващият праща същите събития.
- Цикълът спира чисто при `SIGTERM`.
- Името на опашката и типовете на събитията са в `service-lib`, за да ги четат и двете услуги от едно място.
- Redis записва всяка промяна в append-only файл в свой том, в Compose и в Kubernetes, така че събитие в опашката оцелява при рестарт.

`media-service` обработва събитието:
- BullMQ `Worker` трие файловете в MinIO на всички изображения с този `ownerId`, после записите им в `image`. Ако файл не се изтрие, записите остават и следващият опит ги намира отново.
- Повторно получено събитие не чупи нищо, а неуспешните задачи се опитват пак, общо `6` пъти, с изчакване между опитите.
- `Image.md` вече не описва ограничението, че файловете на изтрит читател остават в MinIO.

**Проверка:**
- Integration тест в core показва, че изтриването на читател създава запис в `outbox_event`, а цикълът го праща и попълва `sentAt`.
- Integration тест в `media-service` показва, че събитието трие записите и файловете, а второ същото събитие не чупи нищо.
- В браузъра нов читател изтрива акаунта си, после файловете му ги няма в MinIO. Нов, а не демо читател, за да останат демо данните.

## Проверка за всяка стъпка

Всяка стъпка минава следните проверки:
- `docker compose run --rm backend-test`, а от стъпка `4` и `docker compose run --rm media-service-test`;
- `pnpm check` от корена на репото;
- `npm run build` и `node dist/src/app.js` с тестова база, за всяка услуга;
- `docker compose up --build`, после `docker compose run --rm e2e`;
- проверка в браузъра на `http://localhost:5173` като демо читател;
- от стъпка `3` нататък `kind load docker-image` и `kubectl apply -f deployments/kube/`, после същата проверка на `http://localhost:31112`.
