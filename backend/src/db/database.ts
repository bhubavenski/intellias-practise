import type { DB } from "./schema.generated.ts";

export type TableName = keyof DB;

/** The column names of table `T`. */
export type ColumnName<T extends TableName> = Extract<keyof DB[T], string>;
