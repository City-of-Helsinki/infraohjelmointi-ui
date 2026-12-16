import * as yup from 'yup';
import i18n from '@/i18n';
import { incorrectDistrictMessage } from './yupLocale';

describe('Yup locale', () => {
  afterEach(async () => {
    await i18n.changeLanguage('fi');
  });

  it('uses the district translation in lowercase in the location error', async () => {
    await i18n.changeLanguage('fi');

    expect(incorrectDistrictMessage()).toBe(
      'Valittu suurpiiri ei voi kuulua valitun alaluokan alle.',
    );
  });

  it('translates required labels and length parameters in Finnish', async () => {
    const schema = yup.string().label('groupForm.name').required().max(3);

    await i18n.changeLanguage('fi');
    await expect(schema.validate('')).rejects.toThrow('Täytä Ryhmän nimi');
    await expect(schema.validate('abcd')).rejects.toThrow('Maksimipituus on 3 merkkiä');
  });

  it('preserves the Finnish fallback for other forms using validation.required', async () => {
    await i18n.changeLanguage('se');

    expect(i18n.t('validation.required', { field: i18n.t('validation.phase') })).toBe(
      'Täytä Hankkeen vaihe',
    );
    expect(i18n.t('validation.required', { field: i18n.t('validation.name') })).toBe(
      'Täytä Hankkeen nimi',
    );
  });
});
