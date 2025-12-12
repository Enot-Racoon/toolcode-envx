import { z } from 'zod';
import { loadConfig } from '../src/index.js';

const ConfigSchema = z.object({
  server: z.object({
    port: z.number(),
    host: z.string(),
  }),
  database: z.object({
    url: z.string(),
    pool: z.object({
      min: z.number().default(2),
      max: z.number().default(10),
    }),
  }),
  features: z.array(z.string()),
});

async function main() {
  // Sync configuration to process.env
  // Useful for legacy libraries that only read from process.env
  await loadConfig({
    schema: ConfigSchema,
    files: ['examples/config/env.json'],
    processEnv: {
      enabled: true,
      flattenStrategy: 'UPPER_SNAKE_CASE',
      stringifyObjects: true, // Convert objects/arrays to JSON strings
    },
  });

  console.log('Configuration synced to process.env:');
  console.log('SERVER_PORT:', process.env.SERVER_PORT);
  console.log('SERVER_HOST:', process.env.SERVER_HOST);
  console.log('DATABASE_URL:', process.env.DATABASE_URL);
  console.log('DATABASE_POOL_MIN:', process.env.DATABASE_POOL_MIN);
  console.log('DATABASE_POOL_MAX:', process.env.DATABASE_POOL_MAX);
  console.log('FEATURES:', process.env.FEATURES); // JSON string array
}

main();

