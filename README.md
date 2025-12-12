# envx

**envx** is a modern, type-safe configuration library for Node.js and TypeScript applications. It combines the power of **Zod** schema validation with the flexibility of object-based configuration files (JSON, YAML, TOML) and environment variable expansion.

## Features

- 🔒 **Type-Safe**: Returns strict TypeScript types inferred from your Zod schema.
- 📄 **Structured Config**: Support for nested `env.json`, `env.yaml`, or `env.toml`. No more flat `.env` hell.
- 🔥 **Hot Reload**: Automatically updates configuration when files change without restarting the app.
- 🔗 **Deep Merge**: Merges multiple configuration files (e.g., `default` -> `local`).
- 💲 **Env Expansion**: Supports bash-style variable substitution `${VAR}` and defaults `${VAR:-default}`.
- 🚀 **Process Env Sync**: Optionally flattens and writes config back to `process.env`.

## Installation

```bash
npm install envx zod
# Peer dependencies for specific formats:
npm install js-yaml @iarna/toml
```

## Basic Usage

### 1. Define your schema

```typescript
// config.ts
import { z } from 'zod';
import { loadConfig } from 'envx';

const ConfigSchema = z.object({
  server: z.object({
    port: z.number().default(3000),
    host: z.string(),
  }),
  database: z.object({
    url: z.string(),
    password: z.string(),
  }),
});

// Loads env.json, env.yaml by default
const config = await loadConfig({
  schema: ConfigSchema,
  files: ['env.json', 'env.local.json'],
});

// config is typed!
console.log(config.server.port); 
```

### 2. Create config file (env.json)

```json
{
  "server": {
    "host": "0.0.0.0"
  },
  "database": {
    "url": "postgres://localhost:5432/mydb",
    "password": "${DB_PASSWORD:-secret}"
  }
}
```

## Hot Reloading

Use `watchConfig` to react to file changes.

**Note:** `envx` updates the configuration object, but it is up to your application logic to apply those changes (e.g., reconnecting a database or restarting a server listener).

```typescript
import { watchConfig } from 'envx';

const handle = watchConfig({
  schema: ConfigSchema,
  files: ['env.json'],
  onUpdate: (newConfig) => {
    console.log('Config updated!', newConfig.server.port);
    // Example: restartServer(newConfig.server.port);
  },
  onError: (err) => {
    console.error('Invalid config update, keeping old config.', err.message);
  }
});

// To stop watching:
// handle.dispose();
```

## Environment Expansion

`envx` supports syntax similar to bash:

- `${VAR}`: Replaced with value of `process.env.VAR`.
- `${VAR:-default}`: Used if `VAR` is missing or empty.

## Sync with process.env

If you need to support legacy libraries that read from `process.env`:

```typescript
await loadConfig({
  schema: MySchema,
  processEnv: {
    enabled: true,
    flattenStrategy: 'UPPER_SNAKE_CASE' 
    // server: { port: 3000 } => process.env.SERVER_PORT = "3000"
  }
});
```

## CLI

The CLI is useful for validating configuration files in CI/CD pipelines without running the application.

```bash
# Check if files are valid
npx envx validate

# Debug merged config (secrets redacted by default)
npx envx print

# Print as flat .env format (useful for admin panels)
npx envx print --format env
```