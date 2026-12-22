import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FieldValues, FormProvider, useForm } from 'react-hook-form';
import NumericTextField from './NumericTextField';

vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

function Form({
  stripLeadingZeros,
  allowZeroDecimals,
}: {
  stripLeadingZeros?: boolean;
  allowZeroDecimals?: boolean;
}) {
  const methods = useForm<FieldValues>({ mode: 'onBlur', defaultValues: { amount: '' } });
  return (
    <FormProvider {...methods}>
      <NumericTextField
        name="amount"
        label="Amount"
        rules={
          allowZeroDecimals
            ? undefined
            : { maxLength: { value: 3, message: 'validation.maxLength' } }
        }
        stripLeadingZeros={stripLeadingZeros}
        allowZeroDecimals={allowZeroDecimals}
      />
      <button type="button">outside</button>
    </FormProvider>
  );
}

const typeAndBlur = async (
  value: string,
  stripLeadingZeros?: boolean,
  allowZeroDecimals?: boolean,
) => {
  const user = userEvent.setup();
  render(<Form stripLeadingZeros={stripLeadingZeros} allowZeroDecimals={allowZeroDecimals} />);
  const input = screen.getByRole('textbox', { name: 'Amount' });
  await user.type(input, value);
  await user.click(screen.getByRole('button', { name: 'outside' }));
  return input;
};

describe('NumericTextField', () => {
  it('renders a text input with a numeric keyboard hint', () => {
    render(<Form />);
    const input = screen.getByRole('textbox', { name: 'Amount' });
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'numeric');
  });

  it('accepts a whole number', async () => {
    const input = await typeAndBlur('12');
    expect(input).toHaveValue('12');
  });

  it.each(['500', '500.0', '500.00'])(
    'accepts "%s" when zero decimals are allowed',
    async (value) => {
      await typeAndBlur(value, undefined, true);
      expect(screen.queryByText('validation.wholeNumber')).not.toBeInTheDocument();
    },
  );

  it.each(['500.5', '500.000', '500.'])(
    'rejects "%s" when zero decimals are allowed',
    async (value) => {
      await typeAndBlur(value, undefined, true);
      expect(await screen.findByText('validation.wholeNumber')).toBeInTheDocument();
    },
  );

  it('rejects decimals when zero decimals are not allowed', async () => {
    await typeAndBlur('1.5');
    expect(await screen.findByText('validation.wholeNumber')).toBeInTheDocument();
  });

  it('applies caller rules', async () => {
    await typeAndBlur('1234');
    expect(await screen.findByText('validation.maxLength')).toBeInTheDocument();
  });

  it('strips leading zeros on blur by default', async () => {
    const input = await typeAndBlur('007');
    expect(input).toHaveValue('7');
  });

  it('keeps leading zeros when stripping is disabled', async () => {
    const input = await typeAndBlur('007', false);
    expect(input).toHaveValue('007');
  });
});
