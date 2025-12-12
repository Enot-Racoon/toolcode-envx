import { z } from 'zod';
import { EnvXOptions, WatchOptions, WatchHandle } from './types.js';
import { ConfigCore } from './core.js';
import { watchConfig as internalWatch } from './watcher/index.js';

/**
 * Loads configuration asynchronously.
 */
export async function loadConfig<T extends z.ZodTypeAny>(options: EnvXOptions<T>): Promise<z.infer<T>> {
  const core = new ConfigCore(options);
  return core.load();
}

/**
 * Loads configuration synchronously.
 */
export function loadConfigSync<T extends z.ZodTypeAny>(options: EnvXOptions<T>): z.infer<T> {
  const core = new ConfigCore(options);
  return core.loadSync();
}

/**
 * Watches configuration files for changes and reloads.
 */
export function watchConfig<T extends z.ZodTypeAny>(options: WatchOptions<T>): WatchHandle {
  return internalWatch(options);
}

export * from './types.js';
export { z }; // Re-export Zod for convenience
