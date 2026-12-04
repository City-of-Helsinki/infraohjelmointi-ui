import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FieldValues, FormProvider, useForm } from 'react-hook-form';
import ListField from './ListField';
import { IForm } from '@/interfaces/formInterfaces';

vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

function Form({ withValidation = false }: { withValidation?: boolean }) {
  const methods = useForm<FieldValues>({ defaultValues: { costForecast: '500' } });
  return (
    <FormProvider {...methods}>
      <ListField
        name="realizedCostLabel"
        label="Costs"
        validateFields={withValidation ? (names) => methods.trigger(names) : undefined}
        fields={[
          {
            name: 'costForecast',
            label: 'Cost',
            control: methods.control,
            rules: { pattern: { value: /^\d+$/, message: 'validation.wholeNumber' } },
          } as IForm,
        ]}
      />
    </FormProvider>
  );
}

const editCostForecast = async (value: string, withValidation = false) => {
  const user = userEvent.setup();
  render(<Form withValidation={withValidation} />);
  const toggleEditing = screen.getByRole('button', { name: 'Costs' });
  await user.click(toggleEditing);
  const input = screen.getByRole('textbox', { name: 'Cost' });
  await user.clear(input);
  await user.type(input, value);
  await user.click(toggleEditing);
};

describe('ListField', () => {
  it('shows an invalid value as typed instead of NaN after editing', async () => {
    await editCostForecast('1000f');

    expect(screen.getByText('1000f')).toBeInTheDocument();
    expect(screen.queryByText('NaN')).not.toBeInTheDocument();
  });

  it('stays in edit mode and shows the error when the value is invalid', async () => {
    await editCostForecast('1000f', true);

    expect(screen.getByRole('textbox', { name: 'Cost' })).toHaveValue('1000f');
    expect(await screen.findByText('validation.wholeNumber')).toBeInTheDocument();
  });

  it('leaves edit mode when the value is valid', async () => {
    await editCostForecast('1000', true);

    expect(screen.queryByRole('textbox', { name: 'Cost' })).not.toBeInTheDocument();
    expect(screen.getByText(/^1\s000$/)).toBeInTheDocument();
  });
});
