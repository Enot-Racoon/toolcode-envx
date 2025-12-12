import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { z } from 'zod';
import dotenv from 'dotenv';
import { EnvXOptions, ConfigError } from './types.js';
import { parseFile } from './lib/parser.js';
import { expandConfig } from './lib/expander.js';
import { mergeConfigs, flattenToEnv, formatZodError } from './lib/utils.js';

// Load .env files initially to ensure process.env is populated for expansion
dotenv.config();

/**
 * Core configuration loader class that handles loading, merging, expanding,
 * and validating configuration files.
 * 
 * @template T - The Zod schema type for type-safe configuration
 */
export class ConfigCore<T extends z.ZodTypeAny> {
  private options: EnvXOptions<T>;

  /**
   * Creates a new ConfigCore instance.
   * 
   * @param options - Configuration options with schema and file settings
   */
  constructor(options: EnvXOptions<T>) {
    this.options = {
      files: ['env.json', 'env.yaml', 'env.yml', 'env.toml'],
      expandEnv: true,
      required: false,
      processEnv: { enabled: false, flattenStrategy: 'UPPER_SNAKE_CASE', stringifyObjects: true },
      ...options,
    };
  }

  /**
   * Loads configuration synchronously.
   * 
   * @returns The validated configuration object
   * @throws {ConfigError} If validation fails or required files are missing
   */
  public loadSync(): z.infer<T> {
    const rawConfigs = this.loadRawConfigsSync();
    return this.processConfigs(rawConfigs);
  }

  /**
   * Loads configuration asynchronously.
   * 
   * @returns Promise resolving to the validated configuration object
   * @throws {ConfigError} If validation fails or required files are missing
   */
  public async load(): Promise<z.infer<T>> {
    const rawConfigs = await this.loadRawConfigsAsync();
    return this.processConfigs(rawConfigs);
  }

  private processConfigs(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rawConfigs: Record<string, any>[]
  ): z.infer<T> {
    // 1. Deep Merge
    let merged = mergeConfigs(rawConfigs);

    // 2. Expand Env Vars
    if (this.options.expandEnv) {
      merged = expandConfig(merged);
    }

    // 3. Validate with Zod
    const result = this.options.schema.safeParse(merged);

    if (!result.success) {
      // Use the new formatter for clean error messages
      const formattedError = formatZodError(result.error);
      throw new ConfigError(formattedError);
    }

    const validConfig = result.data;

    // 4. Merge back to process.env if requested
    if (this.options.processEnv?.enabled) {
      this.mergeToProcessEnv(validConfig);
    }

    return validConfig;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private loadRawConfigsSync(): Record<string, any>[] {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const foundConfigs: Record<string, any>[] = [];
    let fileFound = false;

    for (const file of this.options.files || []) {
      const filePath = path.resolve(process.cwd(), file);
      if (fs.existsSync(filePath)) {
        fileFound = true;
        const content = fs.readFileSync(filePath, 'utf-8');
        foundConfigs.push(parseFile(filePath, content));
      }
    }

    if (this.options.required && !fileFound) {
      throw new ConfigError('No configuration files found.');
    }

    return foundConfigs;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async loadRawConfigsAsync(): Promise<Record<string, any>[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const foundConfigs: Record<string, any>[] = [];
    let fileFound = false;

    for (const file of this.options.files || []) {
      const filePath = path.resolve(process.cwd(), file);
      try {
        await fs.promises.access(filePath);
        fileFound = true;
        const content = await fs.promises.readFile(filePath, 'utf-8');
        foundConfigs.push(parseFile(filePath, content));
      } catch (_e) {
        // File doesn't exist, skip
      }
    }

    if (this.options.required && !fileFound) {
      throw new ConfigError('No configuration files found.');
    }

    return foundConfigs;
  }

  private mergeToProcessEnv(config: z.infer<T>) {
    const flat = flattenToEnv(
      config,
      '',
      this.options.processEnv?.stringifyObjects
    );
    for (const [key, value] of Object.entries(flat)) {
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}
