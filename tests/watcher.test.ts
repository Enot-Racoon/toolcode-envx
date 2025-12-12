import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { z } from 'zod';
import { watchConfig } from '../src/index.js';

const ConfigSchema = z.object({
  host: z.string(),
  port: z.number(),
  debug: z.boolean().default(false),
});

describe('watchConfig', () => {
  let tempDir: string;

  before(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'envx-test-watch-'));
  });

  after(async () => {
    // Cleanup
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('should call onUpdate when config file changes', async () => {
    const filePath = path.join(tempDir, 'env.json');
    fs.writeFileSync(filePath, JSON.stringify({ host: 'localhost', port: 8080 }));

    let updateCount = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lastConfig: any = null;

    const handle = watchConfig({
      schema: ConfigSchema,
      files: [filePath],
      onUpdate: (config) => {
        updateCount++;
        lastConfig = config;
      },
      onError: (err) => {
        assert.fail(`Unexpected error: ${err.message}`);
      },
    });

    // Wait a bit for watcher to initialize
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Update the file
    fs.writeFileSync(filePath, JSON.stringify({ host: 'updated-host', port: 9090 }));

    // Wait for watcher to detect changes (awaitWriteFinish has 300ms threshold)
    await new Promise((resolve) => setTimeout(resolve, 500));

    await handle.dispose();

    // Should have received at least one update
    assert.ok(updateCount >= 1, 'onUpdate should have been called');
    assert.ok(lastConfig !== null, 'Config should have been updated');
    if (lastConfig) {
      assert.strictEqual(lastConfig.host, 'updated-host');
      assert.strictEqual(lastConfig.port, 9090);
    }
  });

  it('should call onError when validation fails on update', async () => {
    const filePath = path.join(tempDir, 'env.error.json');
    fs.writeFileSync(filePath, JSON.stringify({ host: 'localhost', port: 8080 }));

    let errorCount = 0;
    let lastError: Error | null = null;

    const handle = watchConfig({
      schema: ConfigSchema,
      files: [filePath],
      onUpdate: () => {
        assert.fail('onUpdate should not be called on validation error');
      },
      onError: (err: Error) => {
        errorCount++;
        lastError = err;
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Write invalid config (missing required field)
    fs.writeFileSync(filePath, JSON.stringify({ host: 'localhost' })); // Missing port

    await new Promise((resolve) => setTimeout(resolve, 500));

    await handle.dispose();

    assert.ok(errorCount >= 1, 'onError should have been called');
    assert.notStrictEqual(lastError, null, 'Error should have been captured');
    if (!lastError) {
      assert.fail('Error should have been captured');
    }
    const error = lastError as Error;
    assert.match(error.message, /port: Required/);
  });

  it('should handle multiple file changes', async () => {
    const file1 = path.join(tempDir, 'base.json');
    const file2 = path.join(tempDir, 'local.json');

    fs.writeFileSync(file1, JSON.stringify({ host: 'base', port: 1000 }));
    fs.writeFileSync(file2, JSON.stringify({ port: 2000 }));

    let updateCount = 0;

    const handle = watchConfig({
      schema: ConfigSchema,
      files: [file1, file2],
      onUpdate: () => {
        updateCount++;
      },
      onError: (err) => {
        assert.fail(`Unexpected error: ${err.message}`);
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Update first file
    fs.writeFileSync(file1, JSON.stringify({ host: 'updated-base', port: 1000 }));

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Update second file
    fs.writeFileSync(file2, JSON.stringify({ port: 3000 }));

    await new Promise((resolve) => setTimeout(resolve, 500));

    await handle.dispose();

    // Should have received multiple updates
    assert.ok(updateCount >= 1, 'onUpdate should have been called multiple times');
  });

  it('should properly dispose and stop watching', async () => {
    const filePath = path.join(tempDir, 'env.dispose.json');
    fs.writeFileSync(filePath, JSON.stringify({ host: 'localhost', port: 8080 }));

    let updateCount = 0;

    const handle = watchConfig({
      schema: ConfigSchema,
      files: [filePath],
      onUpdate: () => {
        updateCount++;
      },
      onError: () => {
        assert.fail('Should not have errors');
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Dispose
    await handle.dispose();

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 200));

    const updateCountBefore = updateCount;

    // Try to update file after disposal
    fs.writeFileSync(filePath, JSON.stringify({ host: 'should-not-trigger', port: 8080 }));

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Should not receive new updates
    assert.strictEqual(updateCount, updateCountBefore, 'Should not receive updates after disposal');
  });

  it('should expand environment variables on hot reload', async () => {
    const filePath = path.join(tempDir, 'env.expand.json');
    process.env.TEST_WATCH_VAR = 'initial-value';

    fs.writeFileSync(
      filePath,
      JSON.stringify({
        host: '${TEST_WATCH_VAR}',
        port: 3000,
      })
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let lastConfig: any = null;

    const handle = watchConfig({
      schema: ConfigSchema,
      files: [filePath],
      expandEnv: true,
      onUpdate: (config) => {
        lastConfig = config;
      },
      onError: (err) => {
        assert.fail(`Unexpected error: ${err.message}`);
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Update env var and file
    process.env.TEST_WATCH_VAR = 'updated-value';
    fs.writeFileSync(
      filePath,
      JSON.stringify({
        host: '${TEST_WATCH_VAR}',
        port: 3000,
      })
    );

    await new Promise((resolve) => setTimeout(resolve, 500));

    await handle.dispose();

    assert.ok(lastConfig !== null);
    if (lastConfig) {
      assert.strictEqual(lastConfig.host, 'updated-value');
    }

    delete process.env.TEST_WATCH_VAR;
  });
});
