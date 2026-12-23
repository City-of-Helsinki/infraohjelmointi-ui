import { createInstance } from 'i18next';
import fi from '@/i18n/fi.json';
import sv from '@/i18n/sv.json';
import {
  translateCategoryDescription,
  translateListDescription,
  translateOption,
} from './optionTranslation';

describe.each(['fi', 'sv'])('option translations in %s', (lng) => {
  const instance = createInstance();

  beforeAll(async () => {
    await instance.init({
      lng,
      fallbackLng: 'fi',
      resources: { fi: { translation: fi }, sv: { translation: sv } },
    });
    instance.addResource('fi', 'translation', 'option.Special:case', 'Colon translation');
  });

  it('uses existing translations, including Finnish language fallback', () => {
    expect(translateOption(instance.t, 'design')).toBe(fi.option.design);
    expect(translateOption(instance.t, 'K51')).toBe('K5.1');
    expect(translateOption(instance.t, 'K5.1')).toBe('K5.1');
    expect(translateOption(instance.t, 'Special:case')).toBe('Colon translation');
    expect(translateCategoryDescription(instance.t, 'K1')).toBe(fi.projectData.category.K1);
    expect(translateCategoryDescription(instance.t, 'K5.1')).toBe(fi.projectData.category.K51);
    expect(translateCategoryDescription(instance.t, 'K51')).toBe(fi.projectData.category.K51);
    expect(translateCategoryDescription(instance.t, 'NEW_CATEGORY', 'New category label')).toBe(
      'New category label',
    );
    expect(translateListDescription(instance.t, 'priorities', 'high')).toBe(
      fi.tooltips.priority.high,
    );
  });

  it.each([
    'New value',
    'Custom.category',
    'K.1',
    'S.tara',
    'option.newValue',
    'Unknown:category',
    'A {{name}} $t(option.design)',
  ])('preserves %s literally when no translation exists', (value) => {
    expect(translateOption(instance.t, value)).toBe(value);
    expect(translateCategoryDescription(instance.t, value)).toBe(value);
  });

  it('uses the original value when a list type has no description mapping', () => {
    expect(translateListDescription(instance.t, 'types', 'Custom type')).toBe('Custom type');
  });
});
