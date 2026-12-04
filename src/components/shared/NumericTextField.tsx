import { TextInput as HDSTextInput, TextInputProps } from 'hds-react';
import { FC, memo } from 'react';
import { Control, Controller, FieldValues } from 'react-hook-form';
import { HookFormControlType, HookFormRulesType } from '@/interfaces/formInterfaces';
import { useTranslation } from 'react-i18next';
import { validateNumericString } from '@/utils/validation';
import { stripLeadingZeros as stripZeros } from '@/utils/numericInput';

interface INumericTextFieldProps extends Omit<TextInputProps, 'id' | 'size'> {
  name: string;
  label: string;
  control?: HookFormControlType;
  rules?: HookFormRulesType;
  hideLabel?: boolean;
  id?: string;
  size?: 'full' | 'l';
  stripLeadingZeros?: boolean;
  allowZeroDecimals?: boolean;
}

const NumericTextField: FC<INumericTextFieldProps> = ({
  name,
  label,
  control,
  rules,
  required,
  readOnly,
  hideLabel,
  disabled,
  helperText,
  tooltip,
  id,
  size = 'l',
  stripLeadingZeros = true,
  allowZeroDecimals = false,
}) => {
  const { t } = useTranslation();
  const isRequired = required ?? !!rules?.required;

  return (
    <Controller
      name={name}
      rules={{ ...validateNumericString(t, { allowZeroDecimals }), ...rules }}
      control={control as Control<FieldValues>}
      defaultValue=""
      render={({
        field: { onChange, onBlur, value, disabled: fieldDisabled },
        fieldState: { error },
      }) => (
        <div className="input-wrapper" id={name} data-testid={name}>
          <HDSTextInput
            className={`input-${size}`}
            type="text"
            inputMode="numeric"
            value={value ?? ''}
            onChange={onChange}
            onBlur={() => {
              if (stripLeadingZeros && typeof value === 'string') {
                const stripped = stripZeros(value);
                if (stripped !== value) {
                  onChange(stripped);
                }
              }
              onBlur();
            }}
            label={t(label)}
            hideLabel={hideLabel}
            id={id ?? label}
            readOnly={readOnly}
            required={isRequired}
            invalid={!!error}
            errorText={error?.message}
            helperText={helperText}
            style={{ paddingTop: hideLabel ? '1.745rem' : '0' }}
            disabled={disabled ?? fieldDisabled}
            tooltip={tooltip}
          />
        </div>
      )}
    />
  );
};

export default memo(NumericTextField);
