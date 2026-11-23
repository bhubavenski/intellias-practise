const { CONFIG } = require('./src/config.ts');

module.exports = {
  url: `postgres://${encodeURIComponent(CONFIG.DB_USERNAME)}:${encodeURIComponent(CONFIG.DB_PASSWORD)}@${CONFIG.DB_HOST}:${CONFIG.DB_PORT}/${CONFIG.DB_NAME}`,
  outFile: 'src/db/generated/schema.generated.ts',
  includePattern: 'public.*',
  excludePattern: 'public.knex_*',
  // The columns that a CHECK limits to a list of values, typed as that list; the generator reads
  // them as plain text. The paths are relative to the generated file.
  customImports: {
    ContentKind: '../../features/post/content-kind.ts',
    Visibility: '../../features/post/visibility.ts',
    BookArea: '../../features/book/book-area.ts',
  },
  overrides: {
    columns: {
      'content.kind': 'ContentKind',
      'content.visibility': 'Visibility',
      'book.area': 'BookArea',
    },
  },
};
