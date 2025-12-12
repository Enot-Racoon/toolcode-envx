import { z } from 'zod';
import { EnvXOptions, WatchOptions, WatchHandle } from './types.js';
import { ConfigCore } from './core.js';
import { watchConfig as internalWatch } from './watcher/index.js';

/**
 * Loads configuration asynchronously from files and validates against a Zod schema.
 * 
 * @template T - The Zod schema type
 * @param options - Configuration options including schema, files, and other settings
 * @returns Promise resolving to the validated configuration object with types inferred from the schema
 * @throws {ConfigError} If validation fails or required files are missing
 * 
 * @example
 * ```typescript
 * const config = await loadConfig({
 *   schema: ConfigSchema,
 *   files: ['env.json', 'env.local.json'],
 * });
 * ```
 */
export async function loadConfig<T extends z.ZodTypeAny>(options: EnvXOptions<T>): Promise<z.infer<T>> {
  const core = new ConfigCore(options);
  return core.load();
}

/**
 * Loads configuration synchronously from files and validates against a Zod schema.
 * Use this when you cannot use async/await (e.g., in top-level module initialization).
 * 
 * @template T - The Zod schema type
 * @param options - Configuration options including schema, files, and other settings
 * @returns The validated configuration object with types inferred from the schema
 * @throws {ConfigError} If validation fails or required files are missing
 * 
 * @example
 * ```typescript
 * const config = loadConfigSync({
 *   schema: ConfigSchema,
 *   files: ['env.json'],
 * });
 * ```
 */
export function loadConfigSync<T extends z.ZodTypeAny>(options: EnvXOptions<T>): z.infer<T> {
  const core = new ConfigCore(options);
  return core.loadSync();
}

/**
 * Watches configuration files for changes and automatically reloads when files are modified.
 * When a change is detected, the configuration is revalidated and the onUpdate callback is called.
 * If validation fails, the onError callback is called and the previous configuration remains active.
 * 
 * @template T - The Zod schema type
 * @param options - Watch options including schema, files, onUpdate and onError callbacks
 * @returns A handle object with a dispose method to stop watching
 * 
 * @example
 * ```typescript
 * const handle = watchConfig({
 *   schema: ConfigSchema,
 *   files: ['env.json'],
 *   onUpdate: (newConfig) => {
 *     console.log('Config updated!', newConfig);
 *   },
 *   onError: (err) => {
 *     console.error('Config update failed:', err);
 *   }
 * });
 * 
 * // Later, to stop watching:
 * await handle.dispose();
 * ```
 */
export function watchConfig<T extends z.ZodTypeAny>(options: WatchOptions<T>): WatchHandle {
  return internalWatch(options);
}

export * from './types.js';
export { z }; // Re-export Zod for convenience
