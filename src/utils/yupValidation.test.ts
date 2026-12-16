import '@/i18n';
import { requiredOption } from './yupValidation';

describe('requiredOption', () => {
  const schema = requiredOption('groupForm.masterClass');

  it.each([null, undefined, { label: '', value: '' }])('rejects %s', async (value) => {
    await expect(schema.validate(value, { strict: true })).rejects.toThrow('Täytä Pääluokka');
  });

  it('accepts a selected option', async () => {
    const option = { label: 'Class', value: 'class-id' };

    await expect(schema.validate(option, { strict: true })).resolves.toEqual(option);
  });
});
