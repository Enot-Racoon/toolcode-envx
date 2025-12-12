import path from 'node:path';
import yaml from 'js-yaml';
import toml from '@iarna/toml';
import { ConfigError } from '../types.js';

/**
 * Parses a configuration file based on its extension.
 * Supports JSON, YAML (.yaml, .yml), and TOML formats.
 *
 * @param filePath - The path to the configuration file (used to determine format)
 * @param content - The raw file content as a string
 * @returns Parsed configuration object
 * @throws {ConfigError} If the file format is unsupported or parsing fails
 *
 * @example
 * ```typescript
 * const content = fs.readFileSync('config.yaml', 'utf-8');
 * const config = parseFile('config.yaml', content);
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseFile(filePath: string, content: string): Record<string, any> {
  const ext = path.extname(filePath).toLowerCase();

  try {
    switch (ext) {
      case '.json':
        return JSON.parse(content);
      case '.yaml':
      case '.yml':
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (yaml.load(content) as Record<string, any>) || {};
      case '.toml':
        return toml.parse(content);
      case '.js':
      case '.mjs':
      case '.cjs':
        throw new ConfigError(
          `JS files are not supported in synchronous mode or via direct parsing. Use 'env.json' etc.`
        );
      default:
        // Attempt JSON fallback or throw
        try {
          return JSON.parse(content);
        } catch {
          throw new ConfigError(`Unsupported file extension: ${ext}`);
        }
    }
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    throw new ConfigError(`Failed to parse ${filePath}: ${errorMessage}`, err);
  }
}
