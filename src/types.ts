import { z } from 'zod';

export type ConfigFileFormat = 'json' | 'yaml' | 'yml' | 'toml' | 'js';

export interface EnvXOptions<T extends z.ZodTypeAny> {
  /**
   * The Zod schema to validate the configuration against.
   */
  schema: T;

  /**
   * List of files to search for configuration.
   * Order matters: later files override earlier ones.
   * Default: ['env.json', 'env.yaml', 'env.local.json', 'env.local.yaml']
   */
  files?: string[];

  /**
   * If true, throws an error if no config files are found.
   * Default: false
   */
  required?: boolean;

  /**
   * Enable environment variable expansion using syntax ${VAR} or ${VAR:-default}.
   * Default: true
   */
  expandEnv?: boolean;

  /**
   * Strategy to merge the final config object back into process.env.
   * Useful for libraries that rely on process.env.
   */
  processEnv?: {
    enabled: boolean;
    /**
     * Prefix for keys when flattening.
     * e.g. { server: { port: 3000 } } -> SERVER_PORT=3000
     */
    flattenStrategy?: 'UPPER_SNAKE_CASE';
    /**
     * Convert non-primitive values to JSON strings.
     * Default: true
     */
    stringifyObjects?: boolean;
  };
}

export interface WatchHandle {
  /**
   * Stop watching files.
   */
  dispose: () => Promise<void>;
}

export interface WatchOptions<T extends z.ZodTypeAny> extends EnvXOptions<T> {
  /**
   * Callback fired when configuration is successfully updated.
   */
  onUpdate: (config: z.infer<T>) => void;

  /**
   * Callback fired when an error occurs during reload (parse, validate).
   */
  onError?: (error: Error) => void;
}

export class ConfigError extends Error {
  constructor(
    message: string,
    public cause?: unknown
  ) {
    super(message);
    this.name = 'ConfigError';
  }
}
