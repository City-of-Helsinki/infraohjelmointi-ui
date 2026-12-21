import { isValidEmail, validateNumericString } from './validation';
import { TFunction } from 'i18next';

const t = ((key: string) => key) as unknown as TFunction<'translation'>;

describe('email validation', () => {
  it.each([
    ['', true],
    [null, true],
    ['jane@example.com', true],
    ['jane+work@example.co.uk', true],
    ['invalid-email', false],
    ['jane@example', false],
    [' jane@example.com', false],
  ])('validates %s consistently', (value, valid) => {
    expect(isValidEmail(value)).toBe(valid);
  });
});

describe('validateNumericString', () => {
  it.each(['0', '7', '2025'])('accepts whole number %s', (value) => {
    expect(validateNumericString(t).pattern.value.test(value)).toBe(true);
  });

  it.each(['500', '500.0', '500.00'])('accepts %s when zero decimals are allowed', (value) => {
    expect(validateNumericString(t, { allowZeroDecimals: true }).pattern.value.test(value)).toBe(
      true,
    );
  });

  it.each(['500.5', '500.000', '500.', '1.5'])(
    'rejects %s when zero decimals are allowed',
    (value) => {
      expect(validateNumericString(t, { allowZeroDecimals: true }).pattern.value.test(value)).toBe(
        false,
      );
    },
  );
});
