import fs from 'fs';
import { z } from 'zod';
import path from 'path';
import { fileURLToPath } from 'url';

import { loadConfig, watchConfig } from '../src/index.js';

// Define your schema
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const demoConfigPath = path.join(__dirname, 'demo.json');

  // Create demo config file
  const demoConfig = {
    server: { port: 8080 },
    database: { url: 'postgres://user:pass@${DB_HOST:-localhost}:5432/db' },
    features: { beta: true },
  };

  // Ensure directory exists
  fs.mkdirSync(path.dirname(demoConfigPath), { recursive: true });
  fs.writeFileSync(demoConfigPath, JSON.stringify(demoConfig, null, 2));

  console.log('--- Loading Config ---');

  // Load Config
  try {
    const config = await loadConfig({
      schema: ConfigSchema,
      files: [demoConfigPath],
      expandEnv: true, // Enables ${VAR} syntax
    });

    console.log('Loaded Config:', JSON.stringify(config, null, 2));
    console.log('Server Port (Typed):', config.server.port);
  } catch (e) {
    console.error('Failed to load config:', e);
    return;
  }

  console.log('\n--- Watching for changes (Press Ctrl+C to stop) ---');
  console.log('The watcher will reload config when demo.json changes\n');

  // Watch Mode
  const watcher = watchConfig({
    schema: ConfigSchema,
    files: [demoConfigPath],
    onUpdate: (newConfig) => {
      console.log('✅ Configuration updated!');
      console.log('New Config:', JSON.stringify(newConfig, null, 2));
      console.log('---\n');
    },
    onError: (err) => {
      console.error('❌ Hot-reload error (previous config kept active):', err.message);
      console.log('---\n');
    },
  });

  // Simulate a change after 2 seconds
  setTimeout(() => {
    console.log('[Simulating file update...]\n');
    const updatedConfig = {
      server: { port: 9000, host: '0.0.0.0' },
      database: { url: 'postgres://changed:5432/newdb' },
      features: { beta: false },
    };
    fs.writeFileSync(demoConfigPath, JSON.stringify(updatedConfig, null, 2));
  }, 2000);

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n\nStopping watcher...');
    await watcher.dispose();
    // Cleanup demo file
    if (fs.existsSync(demoConfigPath)) {
      fs.unlinkSync(demoConfigPath);
    }
    console.log('Demo finished');
    process.exit(0);
  });

  // Auto-cleanup after 10 seconds if still running
  setTimeout(async () => {
    await watcher.dispose();
    if (fs.existsSync(demoConfigPath)) {
      fs.unlinkSync(demoConfigPath);
    }
    console.log('\n[Demo finished - auto cleanup]');
    process.exit(0);
  }, 10000);
}

main();
