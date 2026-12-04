import { act, renderHook } from '@testing-library/react';
import { ChangeEvent } from 'react';
import useNumberInput from './useNumberInput';

const change = (value: string) => ({ target: { value } }) as ChangeEvent<HTMLInputElement>;

describe('useNumberInput', () => {
  it.each([
    ['12a', '12'],
    ['-5', '5'],
    ['007', '7'],
  ])('sanitizes "%s" to "%s" without negatives', (input, expected) => {
    const { result } = renderHook(() => useNumberInput('0'));
    act(() => result.current.onChange(change(input)));
    expect(result.current.value).toBe(expected);
  });

  it('keeps the previous value when a decimal is entered', () => {
    const { result } = renderHook(() => useNumberInput('0'));
    act(() => result.current.onChange(change('12')));
    act(() => result.current.onChange(change('12.5')));
    expect(result.current.value).toBe('12');
  });

  it.each([
    ['-', '-'],
    ['-5', '-5'],
    ['-005', '-5'],
  ])('allows "%s" as "%s" when negatives are allowed', (input, expected) => {
    const { result } = renderHook(() => useNumberInput('0', { allowNegative: true }));
    act(() => result.current.onChange(change(input)));
    expect(result.current.value).toBe(expected);
  });
});
