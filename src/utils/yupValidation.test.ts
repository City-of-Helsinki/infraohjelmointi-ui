import '@/i18n';
import { requiredOption, requiredText } from './yupValidation';

describe('requiredText', () => {
  const schema = requiredText('groupForm.masterClass');

  it.each([null, undefined, ''])('rejects %s', async (value) => {
    await expect(schema.validate(value, { strict: true })).rejects.toThrow('Täytä Pääluokka');
  });

  it.each(['text', '   '])('accepts %s without changing it', async (value) => {
    await expect(schema.validate(value, { strict: true })).resolves.toBe(value);
  });

  it('can be extended with additional validation', async () => {
    await expect(schema.max(3).validate('long', { strict: true })).rejects.toThrow();
  });
});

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
