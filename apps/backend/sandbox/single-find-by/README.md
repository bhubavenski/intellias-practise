# One findBy for every lookup in a repo

A repo finds users by name, age, email or city, and by mixes of them. Instead of a method per filter (`findByName`, `findByEmail`…), we want one `findBy(query)`, built with the finder builder from [single-get-by/finder.ts](../single-get-by/finder.ts). Its generic lookup writes the SQL for any mix of filters from the query's keys, in plain SQL without Kysely, and every call gets the type of the lookup it reaches.
