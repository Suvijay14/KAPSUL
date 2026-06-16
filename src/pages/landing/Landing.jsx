import { useState, useEffect } from 'react';
import { DirectionB } from './LandingDirections';
import { KAPSUL_I18N } from './landing-i18n';
import { refreshLucideIcons } from './landing-lucide';
import './landing.css';

export default function Landing() {
  const [lang, setLang] = useState(
    () => localStorage.getItem('kapsul-lang') || 'fr'
  );
  const t = KAPSUL_I18N[lang];

  useEffect(() => { localStorage.setItem('kapsul-lang', lang); }, [lang]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    document.body.classList.add('lp-page');
    return () => document.body.classList.remove('lp-page');
  }, []);
  useEffect(() => {
    const id = setTimeout(() => refreshLucideIcons(), 40);
    return () => clearTimeout(id);
  }, [lang]);

  return (
    <DirectionB t={t} lang={lang} setLang={setLang} key={lang} />
  );
}
