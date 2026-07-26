/* Kapsul landing — shared atoms */
import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import productChatImg from './assets/product-chat.png';
import { refreshLucideIcons } from './landing-lucide';
import { KAPSUL_DEMO_VIDEO_URL } from './landing-demo-video';

/* Re-render Lucide icons after each paint */
export function useLucide() {
  useEffect(() => {
    const id = setTimeout(() => refreshLucideIcons(), 30);
    return () => clearTimeout(id);
  });
}

export const Ic = ({ n, style }) => <i data-lucide={n} style={style}></i>;

/** Primary login / app entry — routes to unified login page. */
export const AppCta = ({ children, className = 'lp-btn lp-btn-brand', to, lang }) => {
  let href = to || '/login';
  if (!to) {
    try {
      const stored = lang || localStorage.getItem('kapsul-lang');
      if (stored === 'en' || stored === 'fr') href = `/login?lang=${stored}`;
    } catch { /* ignore */ }
  }
  return <Link to={href} className={className}>{children}</Link>;
};

export const KMark = ({ size = 38 }) => (
  <div className="lp-kmark" style={{ width: size, height: size, fontSize: size * 0.55, borderRadius: size * 0.29 }}>K</div>
);

/* La Matrice Connective — plexus motif */
export const Plexus = () => {
  const nodes = [[60,40],[120,30],[80,90],[40,140],[100,150],[160,90],[150,160],[200,50],[210,140],[260,110]];
  const edges = [[0,1],[0,2],[1,2],[1,5],[2,3],[2,4],[3,4],[4,6],[5,6],[5,7],[5,9],[6,8],[7,9],[8,9],[1,7],[2,5]];
  return (
    <svg viewBox="0 0 300 200" className="lp-plexus" style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="lp-edge" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" /><stop offset="50%" stopColor="#06b6d4" /><stop offset="100%" stopColor="#f97316" />
        </linearGradient>
      </defs>
      {edges.map((e, i) => (
        <line key={i} x1={nodes[e[0]][0]} y1={nodes[e[0]][1]} x2={nodes[e[1]][0]} y2={nodes[e[1]][1]} stroke="url(#lp-edge)" strokeWidth="1.2" strokeOpacity=".55" />
      ))}
      {nodes.map((n, i) => (
        <circle key={i} cx={n[0]} cy={n[1]} r={i % 3 === 0 ? 5 : 3.5} className="node"
          fill={i === 0 ? '#2563eb' : i === nodes.length - 1 ? '#f97316' : '#0891b2'} style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
    </svg>
  );
};

/* Real product screenshot, cleanly framed (browser chrome + window shadow) */
export const ProductMock = ({ src = productChatImg, alt = 'Kapsul — Chat IA', label = 'Kapsul AI' }) => (
  <div className="lp-shot">
    <div className="lp-shot-bar">
      <div className="dots"><i style={{ background: '#f87171' }}></i><i style={{ background: '#fbbf24' }}></i><i style={{ background: '#34d399' }}></i></div>
      <span className="ttl lp-grad">{label}</span>
      <div style={{ flex: 1 }}></div>
      <span style={{ fontSize: 10, fontWeight: 700, color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }}></span>Privacy Firewall
      </span>
    </div>
    <img src={src} alt={alt} loading="lazy" />
  </div>
);

/* Hero demo video — same Supabase file as /campaign, framed like ProductMock */
export const HeroVideo = ({ src = KAPSUL_DEMO_VIDEO_URL, poster, className = '' }) => {
  const videoRef = useRef(null);
  const playLockRef = useRef(false);

  const tryAutoplay = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.paused || playLockRef.current) return;
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    playLockRef.current = true;
    video.play()
      .then(() => { playLockRef.current = false; })
      .catch(() => { playLockRef.current = false; });
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const onReady = () => tryAutoplay();
    video.addEventListener('loadedmetadata', onReady);
    if (video.readyState >= 1) onReady();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.25) tryAutoplay();
        });
      },
      { threshold: [0, 0.25, 0.5] },
    );
    observer.observe(video);

    return () => {
      video.removeEventListener('loadedmetadata', onReady);
      observer.disconnect();
    };
  }, [tryAutoplay]);

  return (
    <div className={`lp-shot ${className}`}>
      <div className="lp-shot-bar">
        <div className="dots"><i style={{ background: '#f87171' }}></i><i style={{ background: '#fbbf24' }}></i><i style={{ background: '#34d399' }}></i></div>
        <span className="ttl lp-grad">Kapsul AI</span>
        <div style={{ flex: 1 }}></div>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }}></span>
          Privacy Firewall
        </span>
      </div>
      <video
        ref={videoRef}
        src={src}
        autoPlay
        muted
        defaultMuted
        loop
        playsInline
        preload="auto"
        poster={poster}
        className="lp-hero-video"
      >
        <source src={src} type="video/mp4" />
      </video>
    </div>
  );
};

/* Header with FR/EN + nav. tone: 'light' | 'dark' */
export const Header = ({ t, lang, setLang, tone = 'light', overlay = false }) => {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const links = [
    { label: t.nav.how, href: '#how' },
    { label: t.nav.integrations, href: '#integrations' },
    { label: t.nav.security, href: '#security' },
    { label: t.nav.roles, href: '#roles' },
  ];
  const pos = overlay
    ? (scrolled
        ? { position: 'fixed', top: 0, left: 0, right: 0 }
        : { position: 'absolute', top: 0, left: 0, right: 0 })
    : {};
  return (
    <header className={`lp-header ${tone} ${scrolled ? 'scrolled' : ''}`} style={pos}>
      <a href="#top" className="brand"><KMark size={36} /><span className="lp-wordmark">Kapsul</span></a>
      <div className="spacer"></div>
      <nav className="lp-nav">{links.map((l, i) => <a key={i} href={l.href}>{l.label}</a>)}</nav>
      <div className="spacer"></div>
      <div className="lp-header-actions">
        <LangSwitch lang={lang} setLang={setLang} dark={tone === 'dark' && !scrolled} />
        <AppCta lang={lang} className="lp-btn lp-btn-brand lp-btn-sm">{t.cta.demo}</AppCta>
      </div>
    </header>
  );
};

export const LangSwitch = ({ lang, setLang, dark }) => (
  <div className={`lp-seg ${dark ? 'on-dark' : ''}`}>
    {['fr', 'en'].map(l => (
      <button key={l} className={lang === l ? 'active' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
    ))}
  </div>
);

/* Built-for institution-type strip (no client names) */
export const BuiltFor = ({ t }) => (
  <div className="lp-wrap"><div className="lp-builtfor">
    <span className="label">{t.builtFor.label}</span>
    {t.builtFor.items.map((it, i) => <span key={i} className="item">{it}</span>)}
  </div></div>
);
