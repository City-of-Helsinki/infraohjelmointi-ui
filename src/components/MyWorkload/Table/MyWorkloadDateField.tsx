import { FC } from 'react';
import { DateInput } from 'hds-react';
import { Controller } from 'react-hook-form';

import { MyWorkloadDateFieldProps } from '@/interfaces/myWorkloadInterfaces';

import classes from '../styles.module.css';

const MyWorkloadDateField: FC<MyWorkloadDateFieldProps> = ({
  id,
  label,
  name,
  required,
  control,
  containerRef,
}) => {
  return (
    <Controller
      name={name}
      control={control}

      render={({ field, fieldState: { error } }) => (
        <div
          ref={containerRef}
          className={`input-wrapper date-field-wrapper ${classes.editDialogDateField}`}
        >
          <DateInput
            className="input-xl date-input"
            id={id}
            label={label}
            value={field.value ?? ''}
            onChange={field.onChange}
            placeholder=""
            language="fi"
            required={required}
            invalid={Boolean(error)}
            errorText={error?.message}
            initialMonth={new Date()}
          />
        </div>
      )}
    />
  );
};

export default MyWorkloadDateField;
