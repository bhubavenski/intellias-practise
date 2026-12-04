import { describe, expect, test } from 'vitest';
import { renderConstraintCatalog } from '../constraint-catalog.ts';

describe('renderConstraintCatalog', () => {
  test('writes the name of a constraint as a plain key when it is an identifier', () => {
    const catalog = renderConstraintCatalog([
      { name: 'user_name_key', table: 'user', kind: 'u', columns: ['name'], references: null },
    ]);

    expect(catalog).toContain(
      "  user_name_key: { table: 'user', kind: 'unique', columns: ['name'] },"
    );
  });

  test("quotes the name of a constraint that isn't an identifier", () => {
    const catalog = renderConstraintCatalog([
      { name: 'user-name-key', table: 'user', kind: 'u', columns: ['name'], references: null },
    ]);

    expect(catalog).toContain("  'user-name-key': {");
  });
});
