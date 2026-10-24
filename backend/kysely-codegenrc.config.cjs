const { CONFIG } = require('./src/config.ts');

module.exports = {
  url: `postgres://${encodeURIComponent(CONFIG.DB_USERNAME)}:${encodeURIComponent(CONFIG.DB_PASSWORD)}@${CONFIG.DB_HOST}:${CONFIG.DB_PORT}/${CONFIG.DB_NAME}`,
  outFile: 'src/db/generated/schema.generated.ts',
  includePattern: 'public.*',
  excludePattern: 'public.knex_*',
};
