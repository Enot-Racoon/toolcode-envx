import { describe, it } from 'node:test';
import assert from 'node:assert';
import { expandConfig } from '../src/lib/expander.js';

describe('Expander', () => {
    describe('expandConfig', () => {
        it('should expand simple environment variables', () => {
            process.env.TEST_VAR = 'test-value';
            const result = expandConfig({ key: '${TEST_VAR}' });
            assert.strictEqual(result.key, 'test-value');
            delete process.env.TEST_VAR;
        });

        it('should expand variables with default values', () => {
            const result = expandConfig({ key: '${NON_EXISTENT:-default-value}' });
            assert.strictEqual(result.key, 'default-value');
        });

        it('should use environment variable if it exists, ignoring default', () => {
            process.env.EXISTING_VAR = 'actual-value';
            const result = expandConfig({ key: '${EXISTING_VAR:-default-value}' });
            assert.strictEqual(result.key, 'actual-value');
            delete process.env.EXISTING_VAR;
        });

        it('should handle empty string as undefined for defaults', () => {
            process.env.EMPTY_VAR = '';
            const result = expandConfig({ key: '${EMPTY_VAR:-default-value}' });
            assert.strictEqual(result.key, 'default-value');
            delete process.env.EMPTY_VAR;
        });

        it('should expand variables in nested objects', () => {
            process.env.NESTED_VAR = 'nested-value';
            const result = expandConfig({
                level1: {
                    level2: {
                        key: '${NESTED_VAR}',
                    },
                },
            });
            assert.strictEqual(result.level1.level2.key, 'nested-value');
            delete process.env.NESTED_VAR;
        });

        it('should expand variables in arrays', () => {
            process.env.ARRAY_VAR = 'array-value';
            const result = expandConfig({
                items: ['${ARRAY_VAR}', 'static', '${ARRAY_VAR}'],
            });
            assert.strictEqual(result.items[0], 'array-value');
            assert.strictEqual(result.items[1], 'static');
            assert.strictEqual(result.items[2], 'array-value');
            delete process.env.ARRAY_VAR;
        });

        it('should expand multiple variables in one string', () => {
            process.env.HOST = 'localhost';
            process.env.PORT = '3000';
            const result = expandConfig({
                url: 'http://${HOST}:${PORT}',
            });
            assert.strictEqual(result.url, 'http://localhost:3000');
            delete process.env.HOST;
            delete process.env.PORT;
        });

        it('should handle mixed expansion with defaults', () => {
            process.env.HOST = 'localhost';
            const result = expandConfig({
                url: 'http://${HOST}:${PORT:-8080}',
            });
            assert.strictEqual(result.url, 'http://localhost:8080');
            delete process.env.HOST;
        });

        it('should leave non-matching patterns unchanged', () => {
            // Test that patterns that don't match the regex remain unchanged
            const result = expandConfig({
                normal: 'normal-value',
                dollar: '$VAR',
                singleBrace: '${VAR',
                noMatch: '${VAR-NAME}',
                // Note: The regex /\$\{([a-zA-Z0-9_]+)(?::-([^}]*))?\}/g matches ${VAR}
                // even if there's a backslash before it, because the regex doesn't check for backslashes
                // So '\${VAR}' will be processed and VAR will be expanded (or empty if not found)
                // We test with a pattern that truly doesn't match: invalid variable name
                escaped: '${VAR-NAME}', // This doesn't match because of hyphen
            });
            assert.strictEqual(result.normal, 'normal-value');
            assert.strictEqual(result.dollar, '$VAR');
            assert.strictEqual(result.singleBrace, '${VAR');
            assert.strictEqual(result.noMatch, '${VAR-NAME}');
            // VAR-NAME doesn't match the regex pattern (only alphanumeric and underscore allowed)
            assert.strictEqual(result.escaped, '${VAR-NAME}');
        });

        it('should handle empty default values', () => {
            const result = expandConfig({
                key: '${NON_EXISTENT:-}',
            });
            assert.strictEqual(result.key, '');
        });

        it('should handle special characters in default values', () => {
            // Use non-existent variables to test defaults
            const result = expandConfig({
                url: '${TEST_URL_NONEXISTENT:-http://localhost:3000}',
                path: '${TEST_PATH_NONEXISTENT:-/api/v1}',
                query: '${TEST_QUERY_NONEXISTENT:-?key=value}',
            });
            assert.strictEqual(result.url, 'http://localhost:3000');
            assert.strictEqual(result.path, '/api/v1');
            assert.strictEqual(result.query, '?key=value');
        });

        it('should handle numbers and booleans without expansion', () => {
            const result = expandConfig({
                number: 42,
                boolean: true,
                nullValue: null,
            });
            assert.strictEqual(result.number, 42);
            assert.strictEqual(result.boolean, true);
            assert.strictEqual(result.nullValue, null);
        });

        it('should prevent infinite recursion with maxDepth', () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const deep: Record<string, unknown> = { a: 1 };
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            let current: any = deep;
            for (let i = 0; i < 150; i++) {
                current.b = { a: i };
                current = current.b;
            }

            assert.throws(() => {
                expandConfig(deep, {}, 0, 100);
            }, /Maximum expansion depth/);
        });

        it('should handle circular references safely', () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const circular: any = { a: 1 };
            circular.b = circular;

            assert.throws(() => {
                expandConfig(circular, {}, 0, 10);
            }, /Maximum expansion depth/);
        });

        it('should expand variables with underscores and numbers', () => {
            process.env.VAR_123 = 'value123';
            process.env._PRIVATE = 'private';
            process.env.VAR1 = 'value1';
            const result = expandConfig({
                var1: '${VAR_123}',
                var2: '${_PRIVATE}',
                var3: '${VAR1}',
            });
            assert.strictEqual(result.var1, 'value123');
            assert.strictEqual(result.var2, 'private');
            assert.strictEqual(result.var3, 'value1');
            delete process.env.VAR_123;
            delete process.env._PRIVATE;
            delete process.env.VAR1;
        });

        it('should handle complex nested structures with expansion', () => {
            process.env.DB_HOST = 'localhost';
            process.env.DB_PORT = '5432';
            const result = expandConfig({
                database: {
                    connection: {
                        host: '${DB_HOST}',
                        port: '${DB_PORT}',
                        url: 'postgres://${DB_HOST}:${DB_PORT}/db',
                    },
                    pools: [
                        { name: 'pool1', host: '${DB_HOST}' },
                        { name: 'pool2', host: '${DB_HOST}' },
                    ],
                },
            });
            assert.strictEqual(result.database.connection.host, 'localhost');
            assert.strictEqual(result.database.connection.port, '5432');
            assert.strictEqual(result.database.connection.url, 'postgres://localhost:5432/db');
            assert.strictEqual(result.database.pools[0].host, 'localhost');
            assert.strictEqual(result.database.pools[1].host, 'localhost');
            delete process.env.DB_HOST;
            delete process.env.DB_PORT;
        });

        it('should prevent ReDoS with too many replacements', () => {
            process.env.VAR = 'value';
            // Create a string with many variable references
            const manyVars = Array(1500).fill('${VAR}').join('');

            assert.throws(
                () => {
                    expandConfig({ key: manyVars });
                },
                (err: unknown) => {
                    const error = err as Error;
                    return /Too many variable expansions/.test(error.message);
                }
            );

            delete process.env.VAR;
        });

        it('should prevent ReDoS with extremely long strings', () => {
            const longString = 'x'.repeat(11 * 1024 * 1024); // 11MB

            assert.throws(() => {
                expandConfig({ key: longString });
            }, /String too long for expansion/);
        });

        it('should handle edge case with empty variable name', () => {
            // Empty variable name should not match regex
            const result = expandConfig({ key: '${}' });
            assert.strictEqual(result.key, '${}');
        });

        it('should handle edge case with only default value', () => {
            const result = expandConfig({ key: '${:-default-only}' });
            // This should not match the regex pattern (needs var name)
            assert.strictEqual(result.key, '${:-default-only}');
        });
    });
});
