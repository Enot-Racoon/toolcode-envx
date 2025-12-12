import chokidar from 'chokidar';
import path from 'node:path';
import process from 'node:process';
import { z } from 'zod';
import { WatchOptions, WatchHandle } from '../types.js';
import { ConfigCore } from '../core.js';
import colors from 'picocolors';

/**
 * Internal implementation of watchConfig.
 * Sets up a file watcher using chokidar and handles configuration reloads.
 * 
 * @template T - The Zod schema type
 * @param options - Watch options with callbacks
 * @returns Handle to control the watcher
 */
export function watchConfig<T extends z.ZodTypeAny>(
  options: WatchOptions<T>
): WatchHandle {
  const core = new ConfigCore(options);
  
  // Resolve absolute paths for chokidar
  const filesToWatch = (options.files || ['env.json', 'env.yaml']).map(f => 
    path.resolve(process.cwd(), f)
  );

  const watcher = chokidar.watch(filesToWatch, {
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 300,
      pollInterval: 100
    }
  });

  watcher.on('all', async (_event, _filePath) => {
    // console.log(colors.dim(`[envx] Config change detected: ${_event} ${path.basename(_filePath)}`));
    
    try {
      // Reload logic is essentially re-running the core load
      const newConfig = await core.load();
      options.onUpdate(newConfig);
    } catch (err) {
      if (options.onError && err instanceof Error) {
        options.onError(err);
      } else {
        console.error(colors.red(`[envx] Hot-reload failed: ${(err as Error).message}`));
      }
      // Note: We do NOT update the app config if validation fails.
      // This is the "safe apply" mechanism.
    }
  });

  return {
    dispose: async () => {
      await watcher.close();
    }
  };
}