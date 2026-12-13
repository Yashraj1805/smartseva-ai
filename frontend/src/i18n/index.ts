import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import hi from './locales/hi.json';

const LANGUAGE_KEY = 'smartseva_language';

const storedLanguage = localStorage.getItem(LANGUAGE_KEY);

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
  },
  lng: storedLanguage || 'hi',
  fallbackLng: 'hi',
  interpolation: { escapeValue: false },
});

// Keep <html lang> in step with the UI so screen readers pick the right voice
// and the browser applies Devanagari line-breaking rules.
document.documentElement.lang = i18n.language;
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});

export function setLanguage(lang: 'en' | 'hi') {
  localStorage.setItem(LANGUAGE_KEY, lang);
  i18n.changeLanguage(lang);
}

export default i18n;
