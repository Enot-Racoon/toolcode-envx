import { z } from 'zod';
import { loadConfig } from '../src/index.js';

// Example using TOML configuration file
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
  logging: z.object({
    level: z.enum(['debug', 'info', 'warn', 'error']),
    file: z.string().optional(),
  }),
});

async function main() {
  try {
    // Load configuration from TOML file
    const config = await loadConfig({
      schema: ConfigSchema,
      files: ['examples/config/env.toml'],
    });

    console.log('Configuration loaded from TOML:');
    console.log(JSON.stringify(config, null, 2));
    console.log(`\nServer: ${config.server.host}:${config.server.port}`);
    console.log(`Database pool: ${config.database.pool.min}-${config.database.pool.max}`);
    console.log(`Logging level: ${config.logging.level}`);
  } catch (error) {
    console.error('Failed to load configuration:', error);
    process.exit(1);
  }
}

main();
