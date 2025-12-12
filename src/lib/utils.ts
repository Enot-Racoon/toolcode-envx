import deepmerge from 'deepmerge';
import { z } from 'zod';

/**
 * Flattens a nested object into UPPER_SNAKE_CASE keys.
 * { server: { port: 3000 } } => { SERVER_PORT: "3000" }
 */
export function flattenToEnv(
  obj: Record<string, any>,
  prefix = '',
  stringify = true
): Record<string, string> {
  let result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}_${key.toUpperCase()}` : key.toUpperCase();

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nested = flattenToEnv(value, newKey, stringify);
      result = { ...result, ...nested };
    } else {
      result[newKey] = stringify && typeof value !== 'string' ? JSON.stringify(value) : String(value);
    }
  }

  return result;
}

export function mergeConfigs(configs: Record<string, any>[]): Record<string, any> {
  return deepmerge.all(configs);
}

/**
 * Formats ZodError into a human-readable string.
 */
export function formatZodError(error: z.ZodError): string {
  if (error.issues.length === 0) return error.message;

  const header = 'Configuration Validation Failed:';
  const issues = error.issues.map((issue) => {
    const path = issue.path.join('.') || '<root>';
    return `  ✖ ${path}: ${issue.message}`;
  }).join('\n');

  return `${header}\n${issues}`;
}

/**
 * Redacts keys containing 'pass', 'secret', 'token', 'key' in a nested object.
 * Returns a new object.
 */
export function redactSecrets(obj: any): any {
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(redactSecrets);
  }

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
  return newObj;
}
