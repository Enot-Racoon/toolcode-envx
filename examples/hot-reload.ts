import { z } from 'zod';
import { watchConfig } from '../src/index.js';

const ConfigSchema = z.object({
  server: z.object({
    port: z.number(),
    host: z.string(),
  }),
  cache: z.object({
    ttl: z.number().default(3600),
    enabled: z.boolean().default(true),
  }),
});

console.log('Starting config watcher...');
console.log('Modify examples/config/env.json to see hot-reload in action');
console.log('Press Ctrl+C to stop\n');

const handle = watchConfig({
  schema: ConfigSchema,
  files: ['examples/config/env.json'],
  onUpdate: (newConfig) => {
    console.log('✅ Configuration updated!');
    console.log('New config:', JSON.stringify(newConfig, null, 2));
    console.log('---\n');
    
    // Here you would typically:
    // - Restart your HTTP server with new port
    // - Reconnect to database
    // - Update cache settings
    // etc.
  },
  onError: (err) => {
    console.error('❌ Configuration update failed:');
    console.error(err.message);
    console.log('Previous configuration remains active\n');
  },
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nStopping watcher...');
  await handle.dispose();
  process.exit(0);
});

