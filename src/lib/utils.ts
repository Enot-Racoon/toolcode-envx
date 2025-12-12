import deepmerge from 'deepmerge';
import { z } from 'zod';

/**
 * Flattens a nested object into UPPER_SNAKE_CASE keys.
 * { server: { port: 3000 } } => { SERVER_PORT: "3000" }
 * @param obj The object to flatten
 * @param prefix Current key prefix
 * @param stringify Whether to stringify non-string values
 * @param depth Current recursion depth (for safety)
 * @param maxDepth Maximum recursion depth (default: 50)
 */
export function flattenToEnv(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  obj: Record<string, any>,
  prefix = '',
  stringify = true,
  depth = 0,
  maxDepth = 50
): Record<string, string> {
  // Prevent infinite recursion
  if (depth > maxDepth) {
    throw new Error(
      `Maximum flattening depth (${maxDepth}) exceeded. Possible circular reference.`
    );
  }

  let result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}_${key.toUpperCase()}` : key.toUpperCase();

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nested = flattenToEnv(value, newKey, stringify, depth + 1, maxDepth);
      result = { ...result, ...nested };
    } else {
      result[newKey] =
        stringify && typeof value !== 'string' ? JSON.stringify(value) : String(value);
    }
  }

  return result;
}

/**
 * Deeply merges multiple configuration objects.
 * Later objects override earlier ones with deep merging behavior.
 *
 * @param configs - Array of configuration objects to merge
 * @returns Single merged configuration object
 *
 * @example
 * ```typescript
 * const merged = mergeConfigs([
 *   { server: { port: 3000 } },
 *   { server: { host: 'localhost' } }
 * ]);
 * // Result: { server: { port: 3000, host: 'localhost' } }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mergeConfigs(configs: Record<string, any>[]): Record<string, any> {
  return deepmerge.all(configs);
}

/**
 * Formats a Zod validation error into a human-readable string.
 * Shows all validation issues with their paths and error messages.
 *
 * @param error - The ZodError to format
 * @returns Formatted error message string
 *
 * @example
 * ```typescript
 * const result = schema.safeParse(data);
 * if (!result.success) {
 *   const message = formatZodError(result.error);
 *   console.error(message);
 * }
 * ```
 */
export function formatZodError(error: z.ZodError): string {
  if (error.issues.length === 0) return error.message;

  const header = 'Configuration Validation Failed:';
  const issues = error.issues
    .map((issue) => {
      const path = issue.path.join('.') || '<root>';
      return `  ✖ ${path}: ${issue.message}`;
    })
    .join('\n');

  return `${header}\n${issues}`;
}

/**
 * Redacts sensitive values in a configuration object by replacing them with a placeholder.
 * Keys containing 'pass', 'secret', 'token', 'key', or 'auth' (case-insensitive) are redacted.
 * Returns a new object without modifying the original.
 *
 * @param obj - The object to redact secrets from
 * @returns New object with sensitive values redacted
 *
 * @example
 * ```typescript
 * const config = { password: 'secret123', apiKey: 'key456', public: 'visible' };
 * const safe = redactSecrets(config);
 * // Result: { password: '***** (redacted)', apiKey: '***** (redacted)', public: 'visible' }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function redactSecrets(obj: any): any {
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(redactSecrets);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const newObj: Record<string, any> = {};
  const secretRegex = /pass|secret|token|key|auth/i;

  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const val = obj[key];
      if (secretRegex.test(key) && typeof val !== 'object') {
        newObj[key] = '***** (redacted)';
      } else {
        newObj[key] = redactSecrets(val);
      }
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return newObj as any;
}
