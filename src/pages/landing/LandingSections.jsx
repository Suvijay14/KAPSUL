/* Kapsul landing — shared content sections. tone-aware via className. */
import { useState } from 'react';
import { Ic, ProductMock, KMark } from './LandingAtoms';
import productHubImg from './assets/product-hub.png';
import productChatImg from './assets/product-chat.png';
import productAdminImg from './assets/product-admin.png';

/* HOW IT WORKS */
export const HowItWorks = ({ t }) => (
  <section id="how" className="lp-section">
    <div className="lp-wrap">
      <div className="lp-section-head center">
        <span className="lp-eyebrow"><span className="dot"></span>{t.how.eyebrow}</span>
        <h2 className="lp-h2">{t.how.title}</h2>
        <p className="lp-lead">{t.how.sub}</p>
      </div>
      <div style={{ margin: '52px 0' }}><ProductMock /></div>
      <div className="lp-steps">
        {t.how.steps.map((s, i) => (
          <div className="lp-step" key={i}>
            <div className="num">{s.k}</div>
            <h4>{s.t}</h4>
            <p>{s.d}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

/* FEATURES */
const palette = [
  { c: '#2563eb', bg: '#eff6ff', bd: '#dbeafe' },
  { c: '#0891b2', bg: '#ecfeff', bd: '#a5f3fc' },
  { c: '#ea580c', bg: '#fff7ed', bd: '#fed7aa' },
  { c: '#2563eb', bg: '#eff6ff', bd: '#dbeafe' },
  { c: '#7c3aed', bg: '#f5f3ff', bd: '#ddd6fe' },
  { c: '#059669', bg: '#ecfdf5', bd: '#a7f3d0' },
];
export const Features = ({ t }) => (
  <section id="platform" className="lp-section">
    <div className="lp-wrap">
      <div className="lp-section-head">
        <span className="lp-eyebrow"><span className="dot"></span>{t.features.eyebrow}</span>
        <h2 className="lp-h2">{t.features.title}</h2>
        <p className="lp-lead">{t.features.sub}</p>
      </div>
      <div className="lp-feat-grid">
        {t.features.items.map((f, i) => {
          const p = palette[i % palette.length];
          return (
            <div className="lp-card" key={i}>
              <div className="ico" style={{ background: p.bg, border: `1px solid ${p.bd}`, color: p.c }}><Ic n={f.i} /></div>
              <h3>{f.t}</h3>
              <p>{f.d}</p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);

/* INTEGRATIONS */
const intGlyphs = ['graduation-cap', 'square', 'file-text', 'cloud', 'users', 'book-open', 'message-square', 'presentation'];
export const Integrations = ({ t }) => (
  <section id="integrations" className="lp-section">
    <div className="lp-wrap">
      <div className="lp-section-head center">
        <span className="lp-eyebrow"><span className="dot"></span>{t.integrations.eyebrow}</span>
        <h2 className="lp-h2">{t.integrations.title}</h2>
        <p className="lp-lead">{t.integrations.sub}</p>
      </div>
      <div className="lp-int-grid">
        {t.integrations.tiles.map((name, i) => (
          <div className="lp-int-tile" key={i}>
            <span className="glyph"><Ic n={intGlyphs[i % intGlyphs.length]} /></span>{name}
          </div>
        ))}
      </div>
      <div style={{ textAlign: 'center' }}>
        <span className="lp-int-note"><Ic n="plug" style={{ width: 14, height: 14 }} />{t.integrations.note}</span>
      </div>
    </div>
  </section>
);

/* SECURITY — always dark panel */
export const Security = ({ t }) => (
  <section id="security" className="lp-section lp-dark" style={{ background: 'var(--kp-ink)', borderRadius: 32, margin: '0 16px', overflow: 'hidden', position: 'relative' }}>
    <div className="lp-bloom b1" style={{ top: '-20%', right: '-5%', width: 420, height: 420, background: 'radial-gradient(circle,rgba(37,99,235,.35),transparent 65%)' }}></div>
    <div className="lp-bloom b2" style={{ bottom: '-25%', left: '-5%', width: 380, height: 380, background: 'radial-gradient(circle,rgba(249,115,22,.22),transparent 65%)' }}></div>
    <div className="lp-wrap" style={{ position: 'relative', zIndex: 2 }}>
      <div className="lp-sec-grid">
        <div>
          <span className="lp-eyebrow on-dark"><span className="dot"></span>{t.security.eyebrow}</span>
          <h2 className="lp-h2">{t.security.title}</h2>
          <p className="lp-lead">{t.security.sub}</p>
          <div className="lp-sec-badges">
            {t.hero.checks.map((b, i) => <span className="lp-pill" key={i}><span className="dot"></span>{b}</span>)}
          </div>
        </div>
        <div className="lp-sec-points">
          {t.security.points.map((p, i) => (
            <div className="lp-sec-point" key={i}>
              <div className="ico"><Ic n={p.i} /></div>
              <h4>{p.t}</h4>
              <p>{p.d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  </section>
);

/* ROLES — tabbed, each with its real product screenshot */
const ROLE_SHOTS = [
  { src: productHubImg, label: 'Kapsul Hub', alt: 'Kapsul — Hub étudiant' },
  { src: productChatImg, label: 'Studio de Cours', alt: 'Kapsul — Chat IA & éditeur' },
  { src: productAdminImg, label: 'Learning Pulse', alt: 'Kapsul — tableau de bord administration' },
];
export const Roles = ({ t }) => {
  const [active, setActive] = useState(0);
  const tab = t.roles.tabs[active];
  const shot = ROLE_SHOTS[active];
  return (
    <section id="roles" className="lp-section">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <span className="lp-eyebrow"><span className="dot"></span>{t.roles.eyebrow}</span>
          <h2 className="lp-h2">{t.roles.title}</h2>
        </div>
        <div className="lp-role-tabs">
          {t.roles.tabs.map((r, i) => (
            <button key={i} className={active === i ? 'active' : ''} onClick={() => setActive(i)}>{r.t}</button>
          ))}
        </div>
        <div className="lp-role-panel">
          <div>
            <h3 style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-.02em', margin: '0 0 12px' }}>{tab.t}</h3>
            <p style={{ fontSize: 17, color: 'var(--kp-slate-500)', lineHeight: 1.6, margin: '0 0 22px' }}>{tab.d}</p>
            <ul className="lp-role-list">
              {tab.items.map((it, i) => (
                <li key={i}><span className="chk"><Ic n="check" /></span>{it}</li>
              ))}
            </ul>
          </div>
          <ProductMock src={shot.src} label={shot.label} alt={shot.alt} key={active} />
        </div>
      </div>
    </section>
  );
};

/* FINAL CTA + contacts */
export const FinalCta = ({ t }) => (
  <section id="contact" className="lp-section">
    <div className="lp-wrap">
      <div className="lp-cta-band">
        <div className="bloom" style={{ top: '-30%', left: '-10%', width: 460, height: 460, background: 'radial-gradient(circle,rgba(37,99,235,.45),transparent 65%)' }}></div>
        <div className="bloom" style={{ bottom: '-40%', right: '-5%', width: 420, height: 420, background: 'radial-gradient(circle,rgba(249,115,22,.3),transparent 65%)' }}></div>
        <div className="lp-cta-inner">
          <div>
            <span className="lp-eyebrow on-dark"><span className="dot"></span>{t.finalCta.eyebrow}</span>
            <h2 className="lp-h2" style={{ marginTop: 14 }}>{t.finalCta.title}</h2>
            <p className="lp-lead" style={{ marginBottom: 28 }}>{t.finalCta.sub}</p>
            <a href="#contact" className="lp-btn lp-btn-brand">{t.cta.demo}<Ic n="arrow-right" /></a>
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.1em', color: 'rgba(255,255,255,.5)', marginBottom: 14 }}>{t.finalCta.contactLabel}</div>
            {t.contacts.map((c, i) => (
              <div className="lp-contact-card" key={i}>
                <div className="who">
                  <div className="av">{c.name.split(' ').map(w => w[0]).join('')}</div>
                  <span className="nm">{c.name}</span>
                </div>
                <a className="li" href={c.linkedin} target="_blank" rel="noopener"><Ic n="arrow-up-right" />{t.finalCta.linkedin}</a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </section>
);

/* FOOTER */
export const Footer = ({ t }) => (
  <footer className="lp-footer">
    <div className="lp-wrap">
      <div className="lp-footer-grid">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><KMark size={34} /><span className="lp-wordmark">Kapsul</span></div>
          <p className="tag">{t.footer.tagline}</p>
        </div>
        {t.footer.cols.map((col, i) => (
          <div key={i}>
            <h5>{col.h}</h5>
            <ul>{col.links.map((l, j) => <li key={j}><a href="#">{l}</a></li>)}</ul>
          </div>
        ))}
      </div>
      <div className="lp-footer-bottom">
        <span>© {new Date().getFullYear()} {t.footer.rights}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981' }}></span>Hébergement souverain · France</span>
      </div>
    </div>
  </footer>
);
