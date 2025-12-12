import { z } from 'zod';
import { loadConfigSync } from '../src/index.js';

// Synchronous loading - useful for top-level module initialization
const ConfigSchema = z.object({
  app: z.object({
    name: z.string(),
    version: z.string(),
  }),
  logging: z.object({
    level: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  }),
});

try {
  const config = loadConfigSync({
    schema: ConfigSchema,
    files: ['examples/config/app.json'],
  });

  console.log(`${config.app.name} v${config.app.version}`);
  console.log(`Logging level: ${config.logging.level}`);
} catch (error) {
  console.error('Configuration error:', error);
  process.exit(1);
}

