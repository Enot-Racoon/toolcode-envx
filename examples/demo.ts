import { z } from 'zod';
import { loadConfig, watchConfig } from '../src/index.js';
import path from 'path';
import fs from 'fs';

// 1. Define your schema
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
  })
});

// Setup dummy files for demo
fs.writeFileSync('env.json', JSON.stringify({
  server: { port: 8080 },
  database: { url: "postgres://user:pass@${DB_HOST:-localhost}:5432/db" }
}, null, 2));

console.log("--- Loading Config ---");

// 2. Load Config
try {
  const config = await loadConfig({
    schema: ConfigSchema,
    files: ['env.json'],
    expandEnv: true, // Enables ${VAR} syntax
  });

  console.log("Loaded Config:", JSON.stringify(config, null, 2));
  console.log("Server Port (Typed):", config.server.port); 
} catch (e) {
  console.error(e);
}

console.log("\n--- Watching for changes (Press Ctrl+C to stop) ---");

// 3. Watch Mode
const watcher = watchConfig({
  schema: ConfigSchema,
  files: ['env.json'],
  onUpdate: (newConfig) => {
    console.log("Creating hot-reload update!");
    console.log("New Config:", newConfig);
  },
  onError: (err) => {
    console.error("Hot-reload error (previous config kept active):", err.message);
  }
});

// Simulate a change after 2 seconds
setTimeout(() => {
  console.log("\n[Simulating file update...]");
  fs.writeFileSync('env.json', JSON.stringify({
    server: { port: 9000 },
    database: { url: "postgres://changed" }
  }, null, 2));
}, 2000);

// Cleanup after 5 seconds
setTimeout(async () => {
  await watcher.dispose();
  fs.unlinkSync('env.json');
  console.log("\n[Demo finished]");
}, 5000);
