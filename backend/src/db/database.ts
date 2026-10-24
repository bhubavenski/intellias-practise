import type { DB } from "./generated/schema.generated.ts";

export type TableName = keyof DB;

export type ColumnName<T extends TableName> = Extract<keyof DB[T], string>;
