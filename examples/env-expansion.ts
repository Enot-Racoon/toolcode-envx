import { z } from 'zod';
import { loadConfig } from '../src/index.js';

const ConfigSchema = z.object({
  database: z.object({
    host: z.string(),
    port: z.number(),
    name: z.string(),
    user: z.string(),
    password: z.string(),
  }),
  api: z.object({
    url: z.string(),
    key: z.string(),
  }),
});

async function main() {
  // Set some environment variables
  process.env.DB_HOST = 'prod-db.example.com';
  process.env.API_KEY = 'secret-api-key-123';

  const config = await loadConfig({
    schema: ConfigSchema,
    files: ['examples/config/with-expansion.json'],
    expandEnv: true, // Enable ${VAR} and ${VAR:-default} syntax
  });

  console.log('Configuration with environment expansion:');
  console.log(JSON.stringify(config, null, 2));

  // Example expansion patterns:
  // "${DB_HOST}" -> replaced with process.env.DB_HOST
  // "${DB_PORT:-5432}" -> replaced with process.env.DB_PORT or "5432" if not set
  // "${API_KEY}" -> replaced with process.env.API_KEY
}

main();

