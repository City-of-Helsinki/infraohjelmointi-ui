export const stripLeadingZeros = (value: string) => value.replace(/^(-?)0+(?=\d)/, '$1');

// Returns null for decimals so callers can reject the change instead of turning '1.5' into '15'
export const sanitizeIntegerInput = (value: string, allowNegative = false): string | null => {
  if (/[.,]/.test(value)) {
    return null;
  }
  const sign = allowNegative && value.trimStart().startsWith('-') ? '-' : '';
  return stripLeadingZeros(`${sign}${value.replace(/\D/g, '')}`);
};
