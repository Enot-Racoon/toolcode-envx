# envx

[![npm version](https://img.shields.io/npm/v/envx.svg)](https://www.npmjs.com/package/envx)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-blue.svg)](https://www.typescriptlang.org/)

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
```

For YAML support:
```bash
npm install js-yaml
```

For TOML support:
```bash
npm install @iarna/toml
```

**Requirements:**
- Node.js >= 18.0.0
- TypeScript >= 5.3 (optional, but recommended)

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

// Load configuration asynchronously
const config = await loadConfig({
  schema: ConfigSchema,
  files: ['env.json', 'env.local.json'],
});

// config is fully typed!
console.log(config.server.port); // TypeScript knows this is a number
```

### 2. Synchronous loading

For cases where you need synchronous loading:

```typescript
import { loadConfigSync } from 'envx';

const config = loadConfigSync({
  schema: ConfigSchema,
  files: ['env.json'],
});
```

### 3. Create config file (env.json)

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

### 4. Using different file formats

**YAML (env.yaml):**
```yaml
server:
  host: "0.0.0.0"
  port: 3000
database:
  url: "postgres://localhost:5432/mydb"
  password: "${DB_PASSWORD:-secret}"
```

**TOML (env.toml):**
```toml
[server]
host = "0.0.0.0"
port = 3000

[database]
url = "postgres://localhost:5432/mydb"
password = "${DB_PASSWORD:-secret}"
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
  schema: ConfigSchema,
  processEnv: {
    enabled: true,
    flattenStrategy: 'UPPER_SNAKE_CASE',
    stringifyObjects: true // Convert objects/arrays to JSON strings
  }
});

// Nested config becomes flat env vars:
// { server: { port: 3000 } } => process.env.SERVER_PORT = "3000"
// { tags: ['api', 'v1'] } => process.env.TAGS = '["api","v1"]'
```

**Note:** `envx` only sets `process.env` variables that don't already exist, preserving existing environment variables.

## CLI

The CLI is useful for validating configuration files in CI/CD pipelines without running the application.

```bash
# Check if files are valid (syntax check)
npx envx validate

# Check specific files
npx envx validate --files env.json env.local.json

# Print merged and expanded config (secrets redacted by default)
npx envx print

# Print with secrets visible (use with caution!)
npx envx print --show-secrets

# Print as flat .env format (useful for admin panels or docker-compose)
npx envx print --format env

# Print specific files
npx envx print --files env.json env.local.json
```

## API Reference

### `loadConfig<T>(options: EnvXOptions<T>): Promise<z.infer<T>>`

Loads configuration asynchronously from files and validates against a Zod schema.

### `loadConfigSync<T>(options: EnvXOptions<T>): z.infer<T>`

Loads configuration synchronously. Use when you can't use async/await.

### `watchConfig<T>(options: WatchOptions<T>): WatchHandle`

Watches configuration files for changes and triggers callbacks on updates.

**Options:**
- `schema`: Zod schema for validation
- `files`: Array of file paths to load (order matters for merging)
- `required`: Throw error if no files found (default: `false`)
- `expandEnv`: Enable environment variable expansion (default: `true`)
- `processEnv`: Configuration for syncing to `process.env`
  - `enabled`: Enable syncing to `process.env` (default: `false`)
  - `flattenStrategy`: How to flatten nested objects (default: `'UPPER_SNAKE_CASE'`)
  - `stringifyObjects`: Convert non-primitive values to JSON strings (default: `true`)
- `onUpdate`: Callback for successful config updates (watch mode only)
- `onError`: Callback for validation/parse errors (watch mode only)

## Advanced Examples

### Multiple configuration files with merging

```typescript
const config = await loadConfig({
  schema: ConfigSchema,
  files: [
    'config/default.json',  // Base config
    'config/production.json', // Environment-specific
    'config/local.json'      // Local overrides (gitignored)
  ]
});

// Later files override earlier ones, with deep merging
```

### Handling missing files

```typescript
const config = await loadConfig({
  schema: ConfigSchema,
  files: ['env.json', 'env.local.json'],
  required: false // Don't throw if files don't exist
});

// Or require at least one file:
const config = await loadConfig({
  schema: ConfigSchema,
  files: ['env.json', 'env.local.json'],
  required: true // Throw if no files found
});
```

### Complex schema with nested objects

```typescript
const ConfigSchema = z.object({
  server: z.object({
    port: z.number().min(1).max(65535),
    host: z.string().default('localhost'),
    cors: z.object({
      enabled: z.boolean().default(false),
      origins: z.array(z.string()).default([])
    })
  }),
  database: z.object({
    url: z.string().url(),
    pool: z.object({
      min: z.number().default(2),
      max: z.number().default(10)
    }).optional()
  }),
  features: z.record(z.string(), z.boolean()).optional()
});
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development

```bash
# Clone the repository
git clone https://github.com/yourusername/envx.git
cd envx

# Install dependencies
npm install

# Run tests
npm test

# Build the project
npm run build

# Run demo
npm run demo
```

## License

MIT © 2025 envx contributors