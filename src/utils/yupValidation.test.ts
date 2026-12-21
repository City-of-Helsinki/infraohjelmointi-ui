import '@/i18n';
import { requiredOption, requiredText } from './yupValidation';

describe('requiredText', () => {
  const schema = requiredText('groupForm.masterClass');

  describe.each([true, false])('with strict validation %s', (strict) => {
    it.each([null, undefined, '', '   ', '\t', '\n', ' \t\r\n ', '\u00a0'])(
      'rejects %j',
      async (value) => {
        await expect(schema.validate(value, { strict })).rejects.toThrow('Täytä Pääluokka');
      },
    );

    it.each(['text', '  text  ', '\ttext\n', 'first line\nsecond line'])(
      'accepts %j without changing it',
      async (value) => {
        await expect(schema.validate(value, { strict })).resolves.toBe(value);
      },
    );
  });

  it('can be extended with additional validation', async () => {
    await expect(schema.max(3).validate('long', { strict: true })).rejects.toThrow();
  });

  it('can use a custom required message', async () => {
    await expect(
      requiredText('groupForm.masterClass', 'Custom required message').validate('   ', {
        strict: true,
      }),
    ).rejects.toThrow('Custom required message');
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
