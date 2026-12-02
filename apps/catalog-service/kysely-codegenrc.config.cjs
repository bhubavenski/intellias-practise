const { CONFIG } = require('./src/config.ts');

module.exports = {
  url: `postgres://${encodeURIComponent(CONFIG.DB_USERNAME)}:${encodeURIComponent(CONFIG.DB_PASSWORD)}@${CONFIG.DB_HOST}:${CONFIG.DB_PORT}/${CONFIG.DB_NAME}`,
  outFile: 'src/db/generated/schema.generated.ts',
  includePattern: 'public.*',
  excludePattern: 'public.knex_*',
  // The column that a CHECK limits to a list of values, typed as that list; the generator reads it
  // as plain text. The path is relative to the generated file.
  customImports: {
    BookArea: '../../features/book/book-area.ts',
  },
  overrides: {
    columns: {
      'book.area': 'BookArea',
    },
  },
};
