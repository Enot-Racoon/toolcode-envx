import { z } from 'zod';
import { loadConfig } from '../src/index.js';

// Define your configuration schema
const ConfigSchema = z.object({
  server: z.object({
    port: z.number().default(3000),
    host: z.string().default('localhost'),
  }),
  database: z.object({
    url: z.string(),
    poolSize: z.number().default(10),
  }),
  features: z.object({
    beta: z.boolean().default(false),
  }),
});

async function main() {
  try {
    // Load configuration from files
    // Files are merged in order: later files override earlier ones
    const config = await loadConfig({
      schema: ConfigSchema,
      files: ['examples/config/env.json', 'examples/config/env.local.json'],
    });

    console.log('Configuration loaded successfully!');
    console.log('Server:', config.server);
    console.log('Database:', config.database);
    console.log('Features:', config.features);

    // TypeScript knows the types!
    console.log(`Server will run on ${config.server.host}:${config.server.port}`);
  } catch (error) {
    console.error('Failed to load configuration:', error);
    process.exit(1);
  }
}

main();

