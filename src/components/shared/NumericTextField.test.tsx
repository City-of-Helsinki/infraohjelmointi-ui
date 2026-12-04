import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FieldValues, FormProvider, useForm } from 'react-hook-form';
import NumericTextField from './NumericTextField';
import { validateMaxLength } from '@/utils/validation';
import { TFunction } from 'i18next';

vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

const t = ((key: string) => key) as unknown as TFunction<'translation'>;

function Form({ stripLeadingZeros }: { stripLeadingZeros?: boolean }) {
  const methods = useForm<FieldValues>({ mode: 'onBlur', defaultValues: { amount: '' } });
  return (
    <FormProvider {...methods}>
      <NumericTextField
        name="amount"
        label="Amount"
        rules={validateMaxLength(3, t)}
        stripLeadingZeros={stripLeadingZeros}
      />
      <button type="button">outside</button>
    </FormProvider>
  );
}

const typeAndBlur = async (value: string, stripLeadingZeros?: boolean) => {
  const user = userEvent.setup();
  render(<Form stripLeadingZeros={stripLeadingZeros} />);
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

  it.each(['abc', '1.5', '-1'])('shows the whole number error for "%s"', async (value) => {
    await typeAndBlur(value);
    expect(await screen.findByText('validation.wholeNumber')).toBeInTheDocument();
  });

  it('accepts a whole number', async () => {
    const input = await typeAndBlur('12');
    expect(input).toHaveValue('12');
    expect(screen.queryByText('validation.wholeNumber')).not.toBeInTheDocument();
  });

  it('applies the caller rules together with the numeric rule', async () => {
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
