#!/usr/bin/env node
import { Command } from 'commander';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import colors from 'picocolors';
import { parseFile } from '../lib/parser.js';
import { mergeConfigs, redactSecrets, flattenToEnv } from '../lib/utils.js';
import { expandConfig } from '../lib/expander.js';
import { ConfigError } from '../types.js';

/**
 * Validates and resolves file path to prevent directory traversal attacks
 */
function resolveSafePath(filePath: string, baseDir: string): string {
  const resolved = path.resolve(baseDir, filePath);
  const normalized = path.normalize(resolved);

  // Ensure the resolved path is within the base directory
  if (!normalized.startsWith(path.normalize(baseDir))) {
    throw new ConfigError(`Path traversal detected: ${filePath} resolves outside base directory`);
  }

  return normalized;
}

// We can't strictly validate with Zod in the generic CLI without requiring the user's compiled schema.
// So the CLI focuses on: Parsing check, Merge check, Expansion check.

// Read version from package.json
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// In dist, we're at dist/src/cli/index.js, so go up 3 levels to get to root
const packageJsonPath = path.resolve(__dirname, '../../../package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
const version = packageJson.version || '0.0.0';

const program = new Command();

program
  .name('envx')
  .description('CLI tool for envx configuration management')
  .version(version);

program
  .command('validate')
  .description('Check if config files are parseable and display merged structure')
  .option('-f, --files <files...>', 'List of files to check', ['env.json', 'env.yaml'])
  .action((options) => {
    console.log(colors.cyan('Validating configuration...'));
    try {
      const configs = [];
      const cwd = process.cwd();
      for (const file of options.files) {
        try {
          const filePath = resolveSafePath(file, cwd);
          if (fs.existsSync(filePath)) {
            console.log(`Loading ${colors.green(file)}...`);
            const content = fs.readFileSync(filePath, 'utf-8');
            configs.push(parseFile(filePath, content));
          } else {
            console.log(colors.yellow(`Skipped ${file} (not found)`));
          }
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
          console.error(colors.red(`Error with file ${file}: ${err.message}`));
          process.exit(1);
        }
      }

      if (configs.length === 0) {
        console.error(colors.red('No configuration files found.'));
        process.exit(1);
      }

      console.log(colors.green('✔ Syntax check passed. (JSON/YAML valid)'));
    } catch (e: unknown) {
      console.error(colors.red('✖ Parsing error:'));
      const errorMessage = e instanceof Error ? e.message : String(e);
      console.error(errorMessage);
      process.exit(1);
    }
  });

program
  .command('print')
  .description('Print the final merged and expanded configuration')
  .option('-f, --files <files...>', 'List of files', ['env.json', 'env.yaml'])
  .option('--show-secrets', 'Do not redact secrets', false)
  .option('--format <type>', 'Output format (json, env)', 'json')
  .action((options) => {
    try {
      const configs = [];
      const cwd = process.cwd();
      for (const file of options.files) {
        try {
          const filePath = resolveSafePath(file, cwd);
          if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf-8');
            configs.push(parseFile(filePath, content));
          }
        } catch (err: unknown) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          console.error(colors.red(`Error with file ${file}: ${errorMessage}`));
          process.exit(1);
        }
      }

      const merged = mergeConfigs(configs);
      const expanded = expandConfig(merged);
      const configToPrint = options.showSecrets ? expanded : redactSecrets(expanded);

      if (options.format === 'env') {
        const flat = flattenToEnv(configToPrint);
        for (const [key, value] of Object.entries(flat)) {
          // Robust .env formatting:
          // If value contains spaces, quotes, or #, we wrap it in JSON.stringify
          // which adds quotes and escapes internal quotes safely.
          // e.g. value=`foo "bar"` -> `"foo \"bar\""`
          const needsQuotes = /[\s"'#]/.test(value);
          const safeValue = needsQuotes ? JSON.stringify(value) : value;
          console.log(`${key}=${safeValue}`);
        }
      } else {
        console.log(JSON.stringify(configToPrint, null, 2));
      }
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      console.error(colors.red(errorMessage));
      process.exit(1);
    }
  });

program.parse();