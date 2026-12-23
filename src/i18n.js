import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import Backend from 'i18next-http-backend';

import translationFI from './i18n/fi.json';
import translationSV from './i18n/sv.json';

const resources = {
  fi: {
    translation: translationFI,
  },
  sv: {
    translation: translationSV,
  },
};

i18n
  // load translation using http
  .use(Backend)
  // pass the i18n instance to react-i18next.
  .use(initReactI18next)
  // init i18next
  .init({
    fallbackLng: 'fi',
    supportedLngs: ['fi', 'sv'],
    load: 'languageOnly',
    resources: resources,
  });

export default i18n;
