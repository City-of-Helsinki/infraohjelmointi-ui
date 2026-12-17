import { TFunction } from 'i18next';
import { isValidEmail, validateEmail, validateNumericString } from './validation';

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
    expect(validateEmail(t).validate.isEmail(value)).toBe(valid ? true : 'validation.invalidEmail');
  });
});

describe('validateNumericString', () => {
  const { pattern } = validateNumericString(t);

  it('uses the whole number message', () => {
    expect(pattern.message).toBe('validation.wholeNumber');
  });

  it.each(['0', '7', '2025', '01234'])('accepts %s', (value) => {
    expect(pattern.value.test(value)).toBe(true);
  });

  it.each(['abc', '20a5', '2025abc', '-1', '1.5', '1,5', '1e3', ' 2025', '2025 ', '+1', ''])(
    'rejects "%s"',
    (value) => {
      expect(pattern.value.test(value)).toBe(false);
    },
  );
});

describe('validateNumericString with allowZeroDecimals', () => {
  const { pattern } = validateNumericString(t, { allowZeroDecimals: true });

  it.each(['0', '500', '500.0', '500.00'])('accepts %s', (value) => {
    expect(pattern.value.test(value)).toBe(true);
  });

  it.each(['500.5', '500.000', '500.', '500,00', '-1', 'abc'])('rejects "%s"', (value) => {
    expect(pattern.value.test(value)).toBe(false);
  });
});
