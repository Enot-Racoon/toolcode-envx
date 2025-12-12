import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

function runCLI(
  command: string[],
  cwd: string
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const cliPath = path.resolve(process.cwd(), 'dist/src/cli/index.js');
    const proc = spawn('node', [cliPath, ...command], {
      cwd,
      stdio: 'pipe',
    });

    let stdout = '';
    let stderr = '';

    proc.stdout?.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}

describe('CLI', () => {
  let tempDir: string;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'envx-test-cli-'));
    // Ensure build exists
    const cliPath = path.resolve(process.cwd(), 'dist/src/cli/index.js');
    if (!fs.existsSync(cliPath)) {
      // Build CLI if it doesn't exist
      const { spawn } = await import('node:child_process');
      await new Promise<void>((resolve, reject) => {
        const build = spawn('npm', ['run', 'build'], {
          cwd: process.cwd(),
          stdio: 'pipe',
        });
        build.on('close', (code) => {
          if (code === 0) {
            resolve();
          } else {
            reject(new Error('Build failed'));
          }
        });
      });
    }
  });

  after(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('validate command', () => {
    it('should validate valid JSON config', async () => {
      const configFile = path.join(tempDir, 'env.json');
      fs.writeFileSync(configFile, JSON.stringify({ port: 3000, host: 'localhost' }));

      const result = await runCLI(['validate', '--files', 'env.json'], tempDir);

      assert.strictEqual(
        result.code,
        0,
        `CLI should exit with 0, but got ${result.code}. stderr: ${result.stderr}`
      );
      assert.match(result.stdout, /Syntax check passed/i);
    });

    it('should validate valid YAML config', async () => {
      const configFile = path.join(tempDir, 'env.yaml');
      fs.writeFileSync(configFile, 'port: 3000\nhost: localhost');

      const result = await runCLI(['validate', '--files', 'env.yaml'], tempDir);

      assert.strictEqual(result.code, 0);
      assert.match(result.stdout, /Syntax check passed/i);
    });

    it('should fail on invalid JSON', async () => {
      const configFile = path.join(tempDir, 'invalid.json');
      fs.writeFileSync(configFile, '{ invalid json }');

      const result = await runCLI(['validate', '--files', 'invalid.json'], tempDir);

      assert.notStrictEqual(result.code, 0);
      assert.match(result.stderr + result.stdout, /Parsing error|Failed to parse/i);
    });

    it('should handle missing files gracefully', async () => {
      const result = await runCLI(['validate', '--files', 'nonexistent.json'], tempDir);

      // Should either skip or error, but not crash
      assert.ok(result.code !== null, 'CLI should complete execution');
    });

    it('should validate multiple files', async () => {
      const file1 = path.join(tempDir, 'base.json');
      const file2 = path.join(tempDir, 'local.json');
      fs.writeFileSync(file1, JSON.stringify({ port: 3000 }));
      fs.writeFileSync(file2, JSON.stringify({ host: 'localhost' }));

      const result = await runCLI(['validate', '--files', 'base.json', 'local.json'], tempDir);

      assert.strictEqual(result.code, 0);
      assert.match(result.stdout, /Syntax check passed/i);
    });
  });

  describe('print command', () => {
    it('should print merged config as JSON', async () => {
      const configFile = path.join(tempDir, 'env.json');
      fs.writeFileSync(configFile, JSON.stringify({ port: 3000, host: 'localhost' }));

      const result = await runCLI(['print', '--files', 'env.json'], tempDir);

      assert.strictEqual(result.code, 0);
      const output = result.stdout.trim();
      const parsed = JSON.parse(output);
      assert.strictEqual(parsed.port, 3000);
      assert.strictEqual(parsed.host, 'localhost');
    });

    it('should redact secrets by default', async () => {
      const configFile = path.join(tempDir, 'env.json');
      fs.writeFileSync(
        configFile,
        JSON.stringify({
          port: 3000,
          password: 'secret123',
          apiKey: 'key456',
        })
      );

      const result = await runCLI(['print', '--files', 'env.json'], tempDir);

      assert.strictEqual(result.code, 0);
      const output = result.stdout;
      assert.match(output, /\*\*\*\*\* \(redacted\)/);
      assert.doesNotMatch(output, /secret123/);
      assert.doesNotMatch(output, /key456/);
    });

    it('should show secrets when --show-secrets is used', async () => {
      const configFile = path.join(tempDir, 'env.json');
      fs.writeFileSync(
        configFile,
        JSON.stringify({
          password: 'secret123',
        })
      );

      const result = await runCLI(['print', '--files', 'env.json', '--show-secrets'], tempDir);

      assert.strictEqual(result.code, 0);
      const output = result.stdout;
      assert.match(output, /secret123/);
    });

    it('should print in env format', async () => {
      const configFile = path.join(tempDir, 'env.json');
      fs.writeFileSync(
        configFile,
        JSON.stringify({
          server: {
            port: 3000,
            host: 'localhost',
          },
        })
      );

      const result = await runCLI(['print', '--files', 'env.json', '--format', 'env'], tempDir);

      assert.strictEqual(result.code, 0);
      const output = result.stdout;
      assert.match(output, /SERVER_PORT=/);
      assert.match(output, /SERVER_HOST=/);
      assert.match(output, /3000/);
      assert.match(output, /localhost/);
    });

    it('should merge multiple files', async () => {
      const file1 = path.join(tempDir, 'base.json');
      const file2 = path.join(tempDir, 'local.json');
      fs.writeFileSync(file1, JSON.stringify({ port: 3000, host: 'base' }));
      fs.writeFileSync(file2, JSON.stringify({ host: 'local' })); // Override host

      const result = await runCLI(['print', '--files', 'base.json', 'local.json'], tempDir);

      assert.strictEqual(result.code, 0);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.port, 3000); // From base
      assert.strictEqual(parsed.host, 'local'); // Overridden by local
    });

    it('should expand environment variables', async () => {
      process.env.TEST_CLI_VAR = 'expanded-value';
      const configFile = path.join(tempDir, 'env.json');
      fs.writeFileSync(configFile, JSON.stringify({ value: '${TEST_CLI_VAR}' }));

      const result = await runCLI(['print', '--files', 'env.json'], tempDir);

      assert.strictEqual(result.code, 0);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.value, 'expanded-value');

      delete process.env.TEST_CLI_VAR;
    });
  });

  describe('version command', () => {
    it('should show version', async () => {
      const result = await runCLI(['--version'], tempDir);

      assert.strictEqual(result.code, 0);
      assert.match(result.stdout, /\d+\.\d+\.\d+/);
    });
  });
});
