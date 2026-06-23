/* Kapsul landing — two overall layout directions. */
import { Ic, KMark, Plexus, HeroVideo, Header, BuiltFor } from './LandingAtoms';
import { HowItWorks, Features, Integrations, Security, Roles, FinalCta, Footer } from './LandingSections';

const HeroChecks = ({ t, dark }) => (
  <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', marginTop: 26 }}>
    {t.hero.checks.map((c, i) => (
      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: dark ? 'rgba(255,255,255,.6)' : 'rgba(15,23,42,.55)' }}>
        <Ic n="check" style={{ width: 15, height: 15, color: '#10b981' }} />{c}
      </div>
    ))}
  </div>
);

/* ============================ DIRECTION A — editorial / light ============================ */
const HeroA = ({ t }) => (
  <section style={{ position: 'relative', paddingTop: 40, paddingBottom: 30 }}>
    <div className="lp-wrap">
      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 56, alignItems: 'center' }} className="lp-hero-grid">
        <div className="lp-rise">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', background: 'rgba(255,255,255,.7)', backdropFilter: 'blur(12px)', border: '1px solid rgba(15,23,42,.07)', padding: '6px 14px', borderRadius: 9999, fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 22 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#06b6d4' }}></span>{t.hero.eyebrow}
          </span>
          <h1 style={{ margin: '0 0 20px', fontWeight: 800, fontSize: 'clamp(38px,5.2vw,64px)', lineHeight: 1.04, letterSpacing: '-.03em', color: '#0f172a' }}>
            {t.hero.title_pre}<span className="lp-grad">{t.hero.title_grad}</span>{t.hero.title_post}
          </h1>
          <p style={{ margin: 0, fontSize: 19, color: 'rgba(15,23,42,.65)', lineHeight: 1.6, maxWidth: 540 }}>{t.hero.sub}</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 30 }}>
            <a href="#contact" className="lp-btn lp-btn-primary">{t.cta.demo}<Ic n="arrow-right" /></a>
            <a href="#how" className="lp-btn lp-btn-ghost"><Ic n="play" style={{ width: 14, height: 14 }} />{t.cta.how}</a>
          </div>
          <HeroChecks t={t} />
        </div>

        <div style={{ position: 'relative' }} className="lp-rise lp-hero-visual">
          <div style={{ position: 'absolute', inset: '-14px -14px 14px 14px', background: 'linear-gradient(135deg,rgba(37,99,235,.07),rgba(249,115,22,.07))', border: '1px solid rgba(15,23,42,.06)', borderRadius: 28, padding: 22, zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: '#475569' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }}></span>La matrice connective
            </div>
            <Plexus />
          </div>
          <div style={{ position: 'relative', zIndex: 2, marginTop: 64, marginLeft: 30 }}>
            <HeroVideo />
          </div>
        </div>
      </div>
    </div>
  </section>
);

export const DirectionA = ({ t, lang, setLang }) => (
  <div className="lp-root" id="top" data-screen-label="Direction A — Éditorial" style={{ background: 'linear-gradient(165deg,#FFF1E0 0%,#FAF7F2 38%,#EEF4FE 100%)' }}>
    <div className="lp-bloom b1" style={{ top: '-8%', left: '-6%', width: 600, height: 600, background: 'radial-gradient(circle,#FED7AA 0%,rgba(254,215,170,0) 65%)' }}></div>
    <div className="lp-bloom b2" style={{ top: '24%', right: '-10%', width: 540, height: 540, background: 'radial-gradient(circle,#BFDBFE 0%,rgba(191,219,254,0) 65%)' }}></div>
    <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(15,23,42,.06) 1px, transparent 1px)', backgroundSize: '24px 24px', maskImage: 'linear-gradient(to bottom,#000 0%,transparent 55%)', WebkitMaskImage: 'linear-gradient(to bottom,#000 0%,transparent 55%)', pointerEvents: 'none' }}></div>
    <div style={{ position: 'relative', zIndex: 3 }}>
      <Header t={t} lang={lang} setLang={setLang} tone="light" />
      <HeroA t={t} />
      <BuiltFor t={t} />
      <HowItWorks t={t} />
      <Features t={t} />
      <Integrations t={t} />
      <Security t={t} />
      <Roles t={t} />
      <FinalCta t={t} />
      <Footer t={t} />
    </div>
  </div>
);

/* ============================ DIRECTION B — product-forward / dark hero ============================ */
const HeroB = ({ t }) => (
  <section style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(180deg,#0B1120 0%,#111a2e 55%,#1e293b 100%)', paddingTop: 104, paddingBottom: 90 }}>
    <div className="lp-bloom b1" style={{ top: '-10%', left: '8%', width: 520, height: 520, background: 'radial-gradient(circle,rgba(37,99,235,.4),transparent 62%)' }}></div>
    <div className="lp-bloom b3" style={{ top: '0%', right: '4%', width: 440, height: 440, background: 'radial-gradient(circle,rgba(249,115,22,.28),transparent 62%)' }}></div>
    <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,.05) 1px, transparent 1px)', backgroundSize: '26px 26px', maskImage: 'linear-gradient(to bottom,#000,transparent 70%)', WebkitMaskImage: 'linear-gradient(to bottom,#000,transparent 70%)', pointerEvents: 'none' }}></div>
    <div className="lp-wrap" style={{ position: 'relative', zIndex: 3, textAlign: 'center', maxWidth: 880 }}>
      <span className="lp-rise" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', background: 'rgba(255,255,255,.06)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,.14)', padding: '7px 15px', borderRadius: 9999, fontSize: 12.5, fontWeight: 600, color: 'rgba(255,255,255,.8)', marginBottom: 26 }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22d3ee' }}></span>{t.badge.sovereign}
      </span>
      <h1 className="lp-rise" style={{ margin: '0 auto 22px', fontWeight: 800, fontSize: 'clamp(40px,5.6vw,72px)', lineHeight: 1.03, letterSpacing: '-.03em', color: '#fff', maxWidth: 820 }}>
        {t.hero.title_pre}<span className="lp-grad">{t.hero.title_grad}</span>{t.hero.title_post}
      </h1>
      <p className="lp-rise" style={{ margin: '0 auto', fontSize: 19, color: 'rgba(255,255,255,.66)', lineHeight: 1.6, maxWidth: 600 }}>{t.hero.sub}</p>
      <div className="lp-rise" style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 32 }}>
        <a href="#contact" className="lp-btn lp-btn-brand">{t.cta.demo}<Ic n="arrow-right" /></a>
        <a href="#how" className="lp-btn lp-btn-ghost-dark"><Ic n="play" style={{ width: 14, height: 14 }} />{t.cta.how}</a>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}><HeroChecks t={t} dark /></div>
    </div>
    <div className="lp-wrap" style={{ position: 'relative', zIndex: 3, marginTop: 54, maxWidth: 1000 }}>
      <div className="lp-rise" style={{ boxShadow: '0 50px 100px -30px rgba(0,0,0,.65)', borderRadius: 18 }}>
        <HeroVideo />
      </div>
    </div>
  </section>
);

export const DirectionB = ({ t, lang, setLang }) => (
  <div className="lp-root" id="top" data-screen-label="Direction B — Produit" style={{ background: '#fff' }}>
    <Header t={t} lang={lang} setLang={setLang} tone="dark" overlay={true} />
    <HeroB t={t} />
    <BuiltFor t={t} />
    <Features t={t} />
    <HowItWorks t={t} />
    <Integrations t={t} />
    <Security t={t} />
    <Roles t={t} />
    <FinalCta t={t} />
    <Footer t={t} />
  </div>
);
