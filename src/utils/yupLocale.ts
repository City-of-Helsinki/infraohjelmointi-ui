import * as yup from 'yup';
import i18n from 'i18next';

const translateField = (path: string) =>
  path.startsWith('validation.')
    ? i18n.t(`yupFields.${path.slice('validation.'.length)}`, { defaultValue: i18n.t(path) })
    : i18n.t(path);

export const requiredMessage = ({ path }: { path: string }) =>
  i18n.t('validation.required', { field: translateField(path) });

export const invalidDateMessage = () => i18n.t('validation.invalidDate');
export const invalidEmailMessage = () => i18n.t('validation.invalidEmail');
export const incorrectDistrictMessage = () =>
  i18n.t('validation.incorrectLocation', {
    field: translateField('validation.district').toLowerCase(),
  });

yup.setLocale({
  mixed: { required: requiredMessage },
  string: {
    max: ({ max }) => i18n.t('validation.maxLength', { value: max }),
  },
});
