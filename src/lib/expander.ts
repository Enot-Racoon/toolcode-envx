/**
 * Recursively expands strings in an object containing ${VAR} or ${VAR:-default}
 */
export function expandConfig(obj: any, env: Record<string, string | undefined> = process.env): any {
  if (typeof obj === 'string') {
    return expandString(obj, env);
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => expandConfig(item, env));
  }

  if (obj !== null && typeof obj === 'object') {
    const result: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        result[key] = expandConfig(obj[key], env);
      }
    }
    return result;
  }

  return obj;
}

function expandString(text: string, env: Record<string, string | undefined>): string {
  // Regex for ${VAR} or ${VAR:-default}
  const regex = /\$\{([a-zA-Z0-9_]+)(?::-([^}]*))?\}/g;

  return text.replace(regex, (_, varName, defaultValue) => {
    const value = env[varName];
    if (value !== undefined && value !== '') {
      return value;
    }
    return defaultValue !== undefined ? defaultValue : '';
  });
}
