import { describe, it } from 'node:test';
import assert from 'node:assert';
import { expandConfig } from '../src/lib/expander.js';
import { flattenToEnv } from '../src/lib/utils.js';

describe('Security', () => {
  describe('expandConfig', () => {
    it('should not expand variables with invalid characters (regex prevents matching)', () => {
      // Regex already prevents matching invalid variable names
      // So these won't be expanded, but also won't throw errors
      const result = expandConfig({
        value1: '${VAR-NAME}',      // hyphen - won't match regex
        value2: '${VAR.NAME}',      // dot - won't match regex
        value3: '${VAR NAME}',      // space - won't match regex
        value4: '${VAR/NAME}',      // slash - won't match regex
      });

      // These should remain unchanged because regex doesn't match them
      assert.strictEqual(result.value1, '${VAR-NAME}');
      assert.strictEqual(result.value2, '${VAR.NAME}');
      assert.strictEqual(result.value3, '${VAR NAME}');
      assert.strictEqual(result.value4, '${VAR/NAME}');
    });

    it('should prevent circular reference infinite recursion', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const circular: any = { a: 1 };
      circular.b = circular;

      // Should throw error about max depth, not hang
      assert.throws(() => {
        expandConfig(circular, {}, 0, 10);
      }, /Maximum expansion depth/);
    });

    it('should only expand variables with valid names (alphanumeric and underscore)', () => {
      process.env.VALID_VAR = 'expanded';

      const result = expandConfig({
        valid: '${VALID_VAR}',
        // These won't match the regex pattern, so they stay as-is
        invalid1: '${VAR-NAME}',
        invalid2: '${VAR.NAME}',
      });

      assert.strictEqual(result.valid, 'expanded');
      assert.strictEqual(result.invalid1, '${VAR-NAME}'); // Not expanded
      assert.strictEqual(result.invalid2, '${VAR.NAME}'); // Not expanded

      delete process.env.VALID_VAR;
    });

    it('should allow valid variable names', () => {
      process.env.VALID_VAR = 'test';
      process.env.VAR123 = 'test2';

      const result = expandConfig({
        value1: '${VALID_VAR}',
        value2: '${VAR123}',
      });

      assert.strictEqual(result.value1, 'test');
      assert.strictEqual(result.value2, 'test2');

      delete process.env.VALID_VAR;
      delete process.env.VAR123;
    });
  });

  describe('flattenToEnv', () => {
    it('should prevent circular reference infinite recursion', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const circular: any = { a: 1 };
      circular.b = circular;

      // Should throw error about max depth, not hang
      assert.throws(() => {
        flattenToEnv(circular, '', true, 0, 10);
      }, /Maximum flattening depth/);
    });
  });
});

