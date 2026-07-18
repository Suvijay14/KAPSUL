import { KAPSUL_THEME, useKapsul } from './shell.jsx';
import { KapsulIcons as Icons } from './icons.jsx';

export function SettingsScreen() {
  const { version, lang, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  return (
    <div style={{
      flex: 1, overflow: 'auto', background: k.bg, color: k.text,
      fontFamily: k.fontUI, minWidth: 0,
    }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: isV2 ? '32px 28px' : '28px 24px' }}>
        <h1 style={{
          margin: '0 0 6px', fontSize: isV2 ? 28 : 24, fontWeight: 700,
          fontFamily: isV2 ? k.fontDisplay : k.fontUI,
          fontStyle: isV2 ? 'italic' : 'normal',
        }}>
          {t.settings}
        </h1>
        <p style={{ margin: '0 0 28px', fontSize: 14, color: k.textMuted, lineHeight: 1.5 }}>
          {t.settingsSubtitle}
        </p>

        <section style={{
          background: isV2 ? k.surface : '#fff',
          border: `1px solid ${k.border}`,
          borderRadius: k.radius.card,
          padding: '20px 22px',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10, flexShrink: 0,
              background: k.primarySoft,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: k.primary,
            }}>
              <Icons.Globe size={20} sw={1.6} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
                {t.language}
              </div>
              <p style={{ margin: 0, fontSize: 13, color: k.textMuted, lineHeight: 1.5 }}>
                {t.languageDesc}
                {' '}
                {t.languageHeaderHint || (lang === 'fr'
                  ? 'Utilise le sélecteur FR | EN en haut à droite.'
                  : 'Use the FR | EN toggle in the top bar.')}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
