import { sanitizeIntegerInput, stripLeadingZeros } from './numericInput';

describe('stripLeadingZeros', () => {
  it.each([
    ['007', '7'],
    ['0', '0'],
    ['000', '0'],
    ['100', '100'],
    ['-007', '-7'],
    ['', ''],
    ['abc', 'abc'],
  ])('converts "%s" to "%s"', (input, expected) => {
    expect(stripLeadingZeros(input)).toBe(expected);
  });
});

describe('sanitizeIntegerInput', () => {
  it.each([
    ['123', '123'],
    ['12a3', '123'],
    ['1 000', '1000'],
    ['-5', '5'],
    ['0042', '42'],
    ['', ''],
  ])('converts "%s" to "%s" when negatives are not allowed', (input, expected) => {
    expect(sanitizeIntegerInput(input)).toBe(expected);
  });

  it.each([
    ['-5', '-5'],
    ['-', '-'],
    ['-005', '-5'],
    ['5-', '5'],
    ['--5', '-5'],
  ])('converts "%s" to "%s" when negatives are allowed', (input, expected) => {
    expect(sanitizeIntegerInput(input, true)).toBe(expected);
  });

  it.each(['1.5', '1,5', '.', ','])('rejects decimal value "%s"', (input) => {
    expect(sanitizeIntegerInput(input)).toBeNull();
    expect(sanitizeIntegerInput(input, true)).toBeNull();
  });
});
