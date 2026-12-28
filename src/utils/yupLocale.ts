import * as yup from 'yup';
import i18n from 'i18next';

export const requiredMessage = ({ path }: { path: string }) =>
  i18n.t('validation.required', { field: i18n.t(path) });

export const invalidDateMessage = () => i18n.t('validation.invalidDate');
export const invalidEmailMessage = () => i18n.t('validation.invalidEmail');

yup.setLocale({
  mixed: {
    required: requiredMessage,
    notType: () => i18n.t('validation.invalidValue'),
    notNull: () => i18n.t('validation.invalidValue'),
  },
  string: {
    max: ({ max }) => i18n.t('validation.maxLength', { value: max }),
  },
});
