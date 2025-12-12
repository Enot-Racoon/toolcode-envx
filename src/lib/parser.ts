import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import toml from '@iarna/toml';
import { ConfigError } from '../types.js';

export function parseFile(filePath: string, content: string): Record<string, any> {
  const ext = path.extname(filePath).toLowerCase();

  try {
    switch (ext) {
      case '.json':
        return JSON.parse(content);
      case '.yaml':
      case '.yml':
        return yaml.load(content) as Record<string, any> || {};
      case '.toml':
        return toml.parse(content);
      case '.js':
      case '.mjs':
      case '.cjs':
        throw new ConfigError(`JS files are not supported in synchronous mode or via direct parsing. Use 'env.json' etc.`);
      default:
        // Attempt JSON fallback or throw
        try {
          return JSON.parse(content);
        } catch {
          throw new ConfigError(`Unsupported file extension: ${ext}`);
        }
    }
  } catch (err: any) {
    throw new ConfigError(`Failed to parse ${filePath}: ${err.message}`, err);
  }
}
