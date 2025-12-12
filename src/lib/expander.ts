/**
 * Recursively expands strings in an object containing ${VAR} or ${VAR:-default}
 * @param obj The object to expand
 * @param env Environment variables (defaults to process.env)
 * @param depth Current recursion depth (for safety)
 * @param maxDepth Maximum recursion depth (default: 100)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function expandConfig(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  obj: any,
  env: Record<string, string | undefined> = process.env,
  depth = 0,
  maxDepth = 100
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  // Prevent infinite recursion
  if (depth > maxDepth) {
    throw new Error(`Maximum expansion depth (${maxDepth}) exceeded. Possible circular reference.`);
  }

  if (typeof obj === 'string') {
    return expandString(obj, env);
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => expandConfig(item, env, depth + 1, maxDepth));
  }

  if (obj !== null && typeof obj === 'object') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        result[key] = expandConfig(obj[key], env, depth + 1, maxDepth);
      }
    }
    return result;
  }

  return obj;
}

/**
 * Validates that a variable name contains only safe characters
 */
function isValidVarName(varName: string): boolean {
  // Only allow alphanumeric characters and underscores
  // This prevents injection attacks via variable names
  return /^[a-zA-Z0-9_]+$/.test(varName);
}

function expandString(text: string, env: Record<string, string | undefined>): string {
  // Regex for ${VAR} or ${VAR:-default}
  const regex = /\$\{([a-zA-Z0-9_]+)(?::-([^}]*))?\}/g;

  return text.replace(regex, (_, varName, defaultValue) => {
    // Validate variable name to prevent injection
    if (!isValidVarName(varName)) {
      throw new Error(`Invalid environment variable name: ${varName}. Only alphanumeric characters and underscores are allowed.`);
    }

    const value = env[varName];
    if (value !== undefined && value !== '') {
      return value;
    }
    return defaultValue !== undefined ? defaultValue : '';
  });
}
