import { describe, it } from 'node:test';
import assert from 'node:assert';
import { z } from 'zod';
import { flattenToEnv, redactSecrets, formatZodError } from '../src/lib/utils.js';

describe('Utils', () => {
  describe('flattenToEnv', () => {
    it('should flatten nested objects to UPPER_SNAKE_CASE', () => {
      const input = {
        server: {
          port: 3000,
          host: 'localhost'
        },
        db: {
          options: {
            ssl: true
          }
        },
        tags: ['api', 'v1']
      };
      const expected = {
        SERVER_PORT: '3000',
        SERVER_HOST: 'localhost',
        DB_OPTIONS_SSL: 'true',
        TAGS: '["api","v1"]'
      };
      const result = flattenToEnv(input);
      assert.deepStrictEqual(result, expected);
    });

    it('should respect custom prefix', () => {
      const input = { port: 8080 };
      const result = flattenToEnv(input, 'APP');
      assert.deepStrictEqual(result, { APP_PORT: '8080' });
    });
  });

  describe('redactSecrets', () => {
    it('should redact keys containing sensitive keywords', () => {
      const input = {
        server: { port: 3000 },
        database: { 
          password: 'my-secret-pw', 
          url: 'http://user:pass@localhost' 
        },
        apiKey: '12345-abcdef',
        nested: {
          clientSecret: 'hidden-value',
          authToken: 'token-value'
        },
        publicData: 'visible'
      };

      const result = redactSecrets(input);

      assert.strictEqual(result.server.port, 3000);
      assert.strictEqual(result.database.password, '***** (redacted)');
      assert.strictEqual(result.apiKey, '***** (redacted)');
      assert.strictEqual(result.nested.clientSecret, '***** (redacted)');
      assert.strictEqual(result.nested.authToken, '***** (redacted)');
      assert.strictEqual(result.publicData, 'visible');
    });

    it('should handle arrays correctly', () => {
      const input = {
        tokens: [{ key: 'secret1' }, { key: 'secret2' }]
      };
      const result = redactSecrets(input);
      assert.strictEqual(result.tokens[0].key, '***** (redacted)');
      assert.strictEqual(result.tokens[1].key, '***** (redacted)');
    });
  });

  describe('formatZodError', () => {
    it('should format Zod errors into a readable string', () => {
      const schema = z.object({
        name: z.string(),
        age: z.number()
      });
      
      const result = schema.safeParse({ name: 123 }); // Invalid type and missing age
      
      if (!result.success) {
        const message = formatZodError(result.error);
        assert.ok(message.includes('Configuration Validation Failed'));
        assert.ok(message.includes('name: Expected string, received number'));
        assert.ok(message.includes('age: Required'));
      } else {
        assert.fail('Should have failed validation');
      }
    });
  });
});