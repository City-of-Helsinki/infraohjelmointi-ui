import * as yup from 'yup';
import i18n from '@/i18n';
import { createProjectFormValidationSchema } from '@/forms/projectFormValidationSchema';
import './yupLocale';

describe('Yup locale', () => {
  afterEach(async () => {
    await i18n.changeLanguage('fi');
  });

  it('translates required labels and length parameters in Finnish', async () => {
    const schema = yup.string().label('groupForm.name').required().max(3);

    await i18n.changeLanguage('fi');
    await expect(schema.validate('')).rejects.toThrow('Täytä Ryhmän nimi');
    await expect(schema.validate('abcd')).rejects.toThrow('Maksimipituus on 3 merkkiä');
  });

  it('translates built-in type and null errors in Finnish', async () => {
    const schema = yup.string();
    const message = 'Arvo on virheellinen';

    await i18n.changeLanguage('fi');
    await expect(schema.validate(123, { strict: true })).rejects.toMatchObject({ message });
    await expect(schema.validate(null, { strict: true })).rejects.toMatchObject({ message });
  });

  it.each([
    ['sapProject', 123, 'Arvo on virheellinen'],
    ['phase', null, 'Arvo on virheellinen'],
    ['programmed', null, 'Arvo on virheellinen'],
    ['hkrId', '20a5', 'Anna kokonaisluku'],
    ['planningStartYear', 2026, 'Arvon on oltava vuosiluku'],
    ['constructionEndYear', 2026, 'Arvon on oltava vuosiluku'],
    ['estPlanningStart', 123, 'Päivämäärä on virheellinen'],
    ['estWarrantyPhaseEnd', 123, 'Päivämäärä on virheellinen'],
  ])('translates the project form error for %s = %s', async (field, value, message) => {
    await i18n.changeLanguage('fi');
    const schema = createProjectFormValidationSchema({
      projectMode: 'edit',
      phases: [],
      phaseDetails: [],
      budgetOverrunReasons: [],
      isUserOnlyProjectManager: false,
      isRestricted: false,
      canEditClass: () => true,
      t: i18n.t,
    });

    await expect(
      schema.validateAt(field as string, { [field as string]: value }, { strict: true }),
    ).rejects.toMatchObject({ message });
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
