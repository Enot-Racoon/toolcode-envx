import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { z } from 'zod';
import { loadConfig, loadConfigSync } from '../src/index.js';

const ConfigSchema = z.object({
  host: z.string(),
  port: z.number(),
  debug: z.boolean().default(false),
  features: z.object({
    beta: z.boolean().default(false)
  }).optional()
});

describe('ConfigCore', () => {
  let tempDir: string;

  before(() => {
    // Create a unique temporary directory for this test suite
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'envx-test-'));
  });

  after(() => {
    // Cleanup
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('should load a simple JSON config', async () => {
    const filePath = path.join(tempDir, 'env.json');
    fs.writeFileSync(filePath, JSON.stringify({ host: 'localhost', port: 8080 }));

    const config = await loadConfig({
      schema: ConfigSchema,
      files: [filePath]
    });

    assert.strictEqual(config.host, 'localhost');
    assert.strictEqual(config.port, 8080);
    assert.strictEqual(config.debug, false); // Check default
  });

  it('should merge configurations (override logic)', async () => {
    const file1 = path.join(tempDir, 'base.json');
    const file2 = path.join(tempDir, 'local.json');

    fs.writeFileSync(file1, JSON.stringify({ host: 'base', port: 1000, debug: false }));
    fs.writeFileSync(file2, JSON.stringify({ port: 2000, debug: true }));

    const config = await loadConfig({
      schema: ConfigSchema,
      files: [file1, file2]
    });

    assert.strictEqual(config.host, 'base');
    assert.strictEqual(config.port, 2000); // Overridden
    assert.strictEqual(config.debug, true); // Overridden
  });

  it('should expand environment variables', async () => {
    const filePath = path.join(tempDir, 'env.expanded.json');
    process.env.TEST_HOST_VAL = 'env-host-value';

    fs.writeFileSync(filePath, JSON.stringify({
      host: '${TEST_HOST_VAL}',
      port: 3000
    }));

    const config = await loadConfig({
      schema: ConfigSchema,
      files: [filePath],
      expandEnv: true
    });

    assert.strictEqual(config.host, 'env-host-value');
    delete process.env.TEST_HOST_VAL;
  });

  it('should use default values in expansion', async () => {
    const filePath = path.join(tempDir, 'env.defaults.json');

    fs.writeFileSync(filePath, JSON.stringify({
      host: '${NON_EXISTENT_VAR:-default-host}',
      port: 4000
    }));

    const config = await loadConfig({
      schema: ConfigSchema,
      files: [filePath]
    });

    assert.strictEqual(config.host, 'default-host');
  });

  it('should support YAML files', async () => {
    const filePath = path.join(tempDir, 'env.yaml');
    const yamlContent = `
host: yaml-host
port: 5000
features:
  beta: true
`;
    fs.writeFileSync(filePath, yamlContent);

    const config = await loadConfig({
      schema: ConfigSchema,
      files: [filePath]
    });

    assert.strictEqual(config.host, 'yaml-host');
    assert.strictEqual(config.port, 5000);
    assert.strictEqual(config.features?.beta, true);
  });

  it('should throw a formatted error on validation failure', async () => {
    const filePath = path.join(tempDir, 'invalid.json');
    fs.writeFileSync(filePath, JSON.stringify({ host: 'ok' })); // Missing port

    await assert.rejects(async () => {
      await loadConfig({
        schema: ConfigSchema,
        files: [filePath]
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }, (err: any) => {
      assert.match(err.message, /Configuration Validation Failed/);
      assert.match(err.message, /port: Required/);
      return true;
    });
  });

  it('should throw if required files are missing', async () => {
    const missingPath = path.join(tempDir, 'does-not-exist.json');

    await assert.rejects(async () => {
      await loadConfig({
        schema: ConfigSchema,
        files: [missingPath],
        required: true
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }, (err: any) => {
      assert.match(err.message, /No configuration files found/);
      return true;
    });
  });
});

describe('ConfigCore Sync', () => {
  let tempDir: string;

  before(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'envx-test-sync-'));
  });

  after(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('should load a simple JSON config synchronously', () => {
    const filePath = path.join(tempDir, 'env.json');
    fs.writeFileSync(filePath, JSON.stringify({ host: 'localhost', port: 8080 }));

    const config = loadConfigSync({
      schema: ConfigSchema,
      files: [filePath]
    });

    assert.strictEqual(config.host, 'localhost');
    assert.strictEqual(config.port, 8080);
    assert.strictEqual(config.debug, false);
  });

  it('should merge configurations synchronously', () => {
    const file1 = path.join(tempDir, 'base.json');
    const file2 = path.join(tempDir, 'local.json');

    fs.writeFileSync(file1, JSON.stringify({ host: 'base', port: 1000, debug: false }));
    fs.writeFileSync(file2, JSON.stringify({ port: 2000, debug: true }));

    const config = loadConfigSync({
      schema: ConfigSchema,
      files: [file1, file2]
    });

    assert.strictEqual(config.host, 'base');
    assert.strictEqual(config.port, 2000);
    assert.strictEqual(config.debug, true);
  });

  it('should expand environment variables synchronously', () => {
    const filePath = path.join(tempDir, 'env.expanded.json');
    process.env.TEST_HOST_VAL_SYNC = 'env-host-value-sync';

    fs.writeFileSync(filePath, JSON.stringify({
      host: '${TEST_HOST_VAL_SYNC}',
      port: 3000
    }));

    const config = loadConfigSync({
      schema: ConfigSchema,
      files: [filePath],
      expandEnv: true
    });

    assert.strictEqual(config.host, 'env-host-value-sync');
    delete process.env.TEST_HOST_VAL_SYNC;
  });

  it('should use default values in expansion synchronously', () => {
    const filePath = path.join(tempDir, 'env.defaults.json');

    fs.writeFileSync(filePath, JSON.stringify({
      host: '${NON_EXISTENT_VAR_SYNC:-default-host-sync}',
      port: 4000
    }));

    const config = loadConfigSync({
      schema: ConfigSchema,
      files: [filePath]
    });

    assert.strictEqual(config.host, 'default-host-sync');
  });

  it('should support YAML files synchronously', () => {
    const filePath = path.join(tempDir, 'env.yaml');
    const yamlContent = `
host: yaml-host-sync
port: 5000
features:
  beta: true
`;
    fs.writeFileSync(filePath, yamlContent);

    const config = loadConfigSync({
      schema: ConfigSchema,
      files: [filePath]
    });

    assert.strictEqual(config.host, 'yaml-host-sync');
    assert.strictEqual(config.port, 5000);
    assert.strictEqual(config.features?.beta, true);
  });

  it('should throw a formatted error on validation failure synchronously', () => {
    const filePath = path.join(tempDir, 'invalid.json');
    fs.writeFileSync(filePath, JSON.stringify({ host: 'ok' })); // Missing port

    assert.throws(() => {
      loadConfigSync({
        schema: ConfigSchema,
        files: [filePath]
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }, (err: any) => {
      assert.match(err.message, /Configuration Validation Failed/);
      assert.match(err.message, /port: Required/);
      return true;
    });
  });

  it('should throw if required files are missing synchronously', () => {
    const missingPath = path.join(tempDir, 'does-not-exist.json');

    assert.throws(() => {
      loadConfigSync({
        schema: ConfigSchema,
        files: [missingPath],
        required: true
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }, (err: any) => {
      assert.match(err.message, /No configuration files found/);
      return true;
    });
  });

  it('should support processEnv option synchronously', () => {
    const filePath = path.join(tempDir, 'env.processenv.json');
    fs.writeFileSync(filePath, JSON.stringify({
      server: { port: 9999 },
      host: 'test-host'
    }));

    // Clear potential existing env vars
    delete process.env.SERVER_PORT;
    delete process.env.HOST;

    const config = loadConfigSync({
      schema: z.object({
        server: z.object({ port: z.number() }),
        host: z.string()
      }),
      files: [filePath],
      processEnv: {
        enabled: true,
        flattenStrategy: 'UPPER_SNAKE_CASE'
      }
    });

    assert.strictEqual(config.server.port, 9999);
    assert.strictEqual(process.env.SERVER_PORT, '9999');
    assert.strictEqual(process.env.HOST, 'test-host');

    // Cleanup
    delete process.env.SERVER_PORT;
    delete process.env.HOST;
  });
});