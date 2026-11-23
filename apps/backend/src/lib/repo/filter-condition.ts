import { expressionBuilder, type Expression, type SqlBool } from 'kysely';

/**
 * The conditions of the fields that `filter` gives, joined with `and`. A field left out or
 * `undefined` adds no condition, and with no conditions at all the result is `1 = 1`. A field of
 * `filter` that `conditionFns` has no function for is skipped.
 */
export function filterCondition<Filter extends object>(
  filter: Filter,
  conditionFns: NoInfer<ConditionFns<Filter>>
): Expression<SqlBool> {
  const conditions: Expression<SqlBool>[] = [];
  for (const key of Object.keys(conditionFns) as (keyof Filter)[]) {
    const value = filter[key];
    if (value === undefined) continue;
    const condition = conditionFns[key](value as Exclude<Filter[keyof Filter], undefined>);
    if (condition !== undefined) conditions.push(condition);
  }
  return expressionBuilder().and(conditions);
}

/** Makes the SQL condition of one filter field from its value, or `undefined` for none. */
export type ConditionFn<Value> = (value: Value) => Expression<SqlBool> | undefined;

/** One `ConditionFn` for every field of `Filter`, the optional ones too. */
export type ConditionFns<Filter> = {
  [Key in keyof Filter]-?: ConditionFn<Exclude<Filter[Key], undefined>>;
};
