import { formattedNumberToNumber } from '@/utils/calculations';
import { sanitizeIntegerInput } from '@/utils/numericInput';
import { ChangeEvent, useCallback, useEffect, useMemo, useState } from 'react';

const useNumberInput = (value?: string, { allowNegative = false } = {}) => {
  const [inputValue, setInputValue] = useState<string | number | undefined>(
    formattedNumberToNumber(value),
  );

  const parsedValue = useMemo(() => inputValue?.toString(), [inputValue]);

  const onChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const sanitized = sanitizeIntegerInput(e.target.value, allowNegative);
      if (sanitized !== null) {
        setInputValue(sanitized);
      }
    },
    [allowNegative],
  );

  // Update frame budget when a new value is emitted
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- render-phase setState breaks useSelector in React 18.2 (facebook/react#25565)
    setInputValue(formattedNumberToNumber(value) || '0');
  }, [value]);

  return { value: parsedValue, onChange, setInputValue };
};

export default useNumberInput;
