import { useState, useEffect, useRef, useCallback } from 'react';
import { COURSE_PREVIEWS } from './coursePreviews';
import { KnowledgeGapMap } from './KnowledgeGapMap.jsx';

const KAPSUL_GRADIENT = 'linear-gradient(135deg, #2563EB 0%, #06B6D4 50%, #F97316 100%)';

const DEMO_VIDEO_URL = import.meta.env.VITE_DEMO_VIDEO_URL
  || 'https://kwcysmfpdztrvtfwubwe.supabase.co/storage/v1/object/public/kapsul%20assets/Sequence%2002_1.mp4';

const DEMO_EXAMPLE_CHIPS = {
  fr: [
    "Qu'est-ce que le seuil de rentabilité ?",
    "Explique les 5 forces de Porter",
    'Résume ce cours en 5 points',
  ],
  en: [
    'What is a break-even point?',
    "Explain Porter's Five Forces",
    'Summarize this course in 5 points',
  ],
};

// Campaign API base — must reach the Render backend (not Vercel static hosting)
const API_BASE = (() => {
  const envUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE;
  if (envUrl) return String(envUrl).replace(/\/$/, '');
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return 'http://localhost:8000';
  return 'https://kapsul.onrender.com';
})();

const CAMPAIGN_KEY = import.meta.env.VITE_CAMPAIGN_KEY || '';

async function campaignFetch(path, options = {}) {
  console.log('[campaign] API_BASE:', API_BASE);
  const url = `${API_BASE}${path}`;
  console.log('[campaign] fetching:', url);
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Kapsul-Key': CAMPAIGN_KEY,
      ...(options.headers || {}),
    },
  });
  return res;
}

function useEventTracker(lang) {
  const sessionIdRef = useRef(
    (() => {
      let sid = sessionStorage.getItem('kapsul_sid');
      if (!sid) {
        sid = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem('kapsul_sid', sid);
      }
      return sid;
    })(),
  );
  const startTimeRef = useRef(Date.now());

  const track = useCallback((eventType, eventData = {}) => {
    console.log('[TRACK]', eventType, eventData);
    const payload = {
      session_id: sessionIdRef.current,
      event_type: eventType,
      event_data: eventData,
      page_url: window.location.href,
      user_agent: navigator.userAgent.slice(0, 200),
      language: lang,
    };
    campaignFetch('/campaign/event', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
      .then(r => r.json())
      .then(d => console.log('[TRACK response]', eventType, d))
      .catch(e => console.error('[TRACK error]', eventType, e));
  }, [lang]);

  useEffect(() => {
    const handleUnload = () => {
      const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);
      const blob = new Blob([JSON.stringify({
        session_id: sessionIdRef.current,
        event_type: 'page_exit',
        event_data: { time_spent_seconds: timeSpent },
        page_url: window.location.href,
        language: lang,
      })], { type: 'application/json' });
      navigator.sendBeacon(`${API_BASE}/campaign/event`, blob);
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [lang]);

  return { track, sessionId: sessionIdRef.current };
}

let mermaidReady = false;
let mermaidPromise = null;

function loadMermaid() {
  if (mermaidReady) return Promise.resolve(window.mermaid);
  if (mermaidPromise) return mermaidPromise;
  mermaidPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
    script.onload = () => {
      window.mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        themeVariables: {
          primaryColor: '#EFF6FF',
          primaryTextColor: '#1E293B',
          primaryBorderColor: '#2563EB',
          lineColor: '#94A3B8',
          secondaryColor: '#F8FAFC',
          tertiaryColor: '#F1F5F9',
          fontFamily: 'DM Sans, Inter, sans-serif',
          fontSize: '13px',
          nodeBorder: '1.5px',
          clusterBkg: '#F8FAFC',
          edgeLabelBackground: '#fff',
          mindmapPadding: '10px',
        },
        flowchart: {
          curve: 'basis',
          padding: 16,
          nodeSpacing: 40,
          rankSpacing: 40,
          useMaxWidth: true,
        },
        mindmap: {
          padding: 16,
          useMaxWidth: true,
        },
        pie: {
          useMaxWidth: true,
        },
      });
      mermaidReady = true;
      resolve(window.mermaid);
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return mermaidPromise;
}

function renderMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^### (.*$)/gm, '<h4 style="margin:12px 0 6px;font-size:13px;font-weight:700;color:#111827">$1</h4>')
    .replace(/^## (.*$)/gm, '<h3 style="margin:14px 0 8px;font-size:14px;font-weight:700;color:#111827">$1</h3>')
    .replace(/^\* (.*$)/gm, '<li style="margin:3px 0;font-size:13px;color:#374151;line-height:1.6">$1</li>')
    .replace(/^- (.*$)/gm, '<li style="margin:3px 0;font-size:13px;color:#374151;line-height:1.6">$1</li>')
    .replace(/(<li[^>]*>.*<\/li>\n?)+/g, '<ul style="margin:8px 0;padding-left:20px">$&</ul>')
    .replace(/\[ \]/g, '<span style="display:inline-block;width:14px;height:14px;border:1.5px solid #D1D5DB;border-radius:3px;margin-right:6px;vertical-align:middle"></span>')
    .replace(/\[x\]/gi, '<span style="display:inline-block;width:14px;height:14px;background:#2563EB;border-radius:3px;margin-right:6px;vertical-align:middle;color:white;font-size:10px;text-align:center;line-height:14px">✓</span>')
    .replace(/\n\n/g, '</p><p style="margin:8px 0;font-size:13px;color:#374151;line-height:1.6">')
    .replace(/\n/g, '<br/>');
}

function renderCourseDocument(markdownContent, lang) {
  if (!markdownContent) return [];

  const sections = markdownContent.split(/(?=^## )/m).filter(Boolean);

  return sections.map((section, index) => {
    const lines = section.trim().split('\n');
    const title = lines[0].replace(/^#+\s*/, '').trim();
    const body = lines.slice(1).join('\n').trim();

    const suggestions = {
      fr: [
        `Ajoutez des exemples concrets d'entreprises pour illustrer "${title}"`,
        `Précisez les indicateurs clés de performance liés à "${title}"`,
        `Liez "${title}" à un cas réel étudié en cours`,
        `Ajoutez une définition formelle de "${title}"`,
        `Incluez des données chiffrées pour appuyer "${title}"`,
      ],
      en: [
        `Add concrete company examples to illustrate "${title}"`,
        `Specify key performance indicators related to "${title}"`,
        `Link "${title}" to a real case studied in class`,
        `Add a formal definition of "${title}"`,
        `Include quantitative data to support "${title}"`,
      ],
    };
    const suggestionList = suggestions[lang] || suggestions.en;
    const suggestion = suggestionList[index % suggestionList.length];

    return { title, body, suggestion, index };
  });
}

function mdToHtml(text) {
  if (!text) return '';
  return text
    .replace(/^### (.*$)/gm,
      '<h4 style="margin:14px 0 6px;font-size:14px;font-weight:700;color:#111827;letter-spacing:-0.01em">$1</h4>')
    .replace(/^#### (.*$)/gm,
      '<h5 style="margin:10px 0 4px;font-size:13px;font-weight:700;color:#374151">$1</h5>')
    .replace(/\*\*(.*?)\*\*/g,
      '<strong style="font-weight:700;color:#111827">$1</strong>')
    .replace(/\*(.*?)\*/g,
      '<em>$1</em>')
    .replace(/`(.*?)`/g,
      '<code style="background:#F1F5F9;padding:1px 5px;border-radius:4px;font-size:12px;font-family:monospace;color:#1E293B">$1</code>')
    .replace(/^\| (.*)/gm, (match, content) => {
      const cells = content.split(' | ').map(c =>
        `<td style="padding:6px 10px;border:1px solid #E5E7EB;font-size:12px">${c}</td>`
      ).join('');
      return `<tr>${cells}</tr>`;
    })
    .replace(/(<tr>.*<\/tr>\n?)+/g,
      '<table style="width:100%;border-collapse:collapse;margin:10px 0">$&</table>')
    .replace(/^- (.*$)/gm,
      '<li style="margin:4px 0;font-size:13px;color:#374151;line-height:1.6;padding-left:4px">$1</li>')
    .replace(/^\* (.*$)/gm,
      '<li style="margin:4px 0;font-size:13px;color:#374151;line-height:1.6;padding-left:4px">$1</li>')
    .replace(/^(\d+)\. (.*$)/gm,
      '<li style="margin:4px 0;font-size:13px;color:#374151;line-height:1.6" value="$1">$2</li>')
    .replace(/(<li[^>]*>.*?<\/li>\n?)+/gs,
      '<ul style="margin:8px 0;padding-left:18px;list-style-type:disc">$&</ul>')
    .replace(/^> (.*$)/gm,
      '<blockquote style="margin:10px 0;padding:8px 14px;border-left:3px solid #2563EB;background:#EFF6FF;font-size:13px;color:#1D4ED8;font-style:italic;border-radius:0 6px 6px 0">$1</blockquote>')
    .replace(/\n\n/g,
      '</p><p style="margin:8px 0;font-size:13px;color:#374151;line-height:1.7">')
    .replace(/\n/g, '<br/>');
}

// ── Design tokens ─────────────────────────────────────────────
const C = {
  blue: '#2563EB',
  blueBg: '#EFF6FF',
  blueBorder: '#DBEAFE',
  green: '#22C55E',
  greenBg: '#F0FDF4',
  orange: '#F97316',
  purple: '#7C3AED',
  text: '#111827',
  muted: '#6B7280',
  border: '#E5E7EB',
  surface: '#F8FAFC',
  white: '#FFFFFF',
};

// ── Sub-components ────────────────────────────────────────────

const KapsulLogo = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
    <div style={{
      width: 36, height: 36, borderRadius: 10,
      background: 'linear-gradient(135deg, #2563EB, #06B6D4)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontWeight: 900, fontSize: 18, letterSpacing: '-0.02em',
    }}>K</div>
    <span style={{ fontWeight: 800, fontSize: 22, letterSpacing: '-0.02em', color: C.text }}>
      Kapsul
    </span>
  </div>
);

const LangToggle = ({ lang, setLang }) => (
  <div style={{
    display: 'flex', background: C.surface, border: `1px solid ${C.border}`,
    borderRadius: 8, overflow: 'hidden',
  }}>
    {['FR', 'EN'].map(l => (
      <button key={l} onClick={() => setLang(l.toLowerCase())}
        style={{
          padding: '6px 14px', border: 'none', fontSize: 12, fontWeight: 700,
          fontFamily: 'inherit', cursor: 'pointer', transition: 'all 0.15s',
          background: lang === l.toLowerCase() ? C.blue : 'transparent',
          color: lang === l.toLowerCase() ? '#fff' : C.muted,
        }}>{l}</button>
    ))}
  </div>
);

const TabSwitcher = ({ active, onChange, lang }) => {
  const tabs = [
    { id: 'student', labelFr: '🎓 Je suis étudiant', labelEn: '🎓 I am a student' },
    { id: 'professor', labelFr: '👨‍🏫 Je suis professeur', labelEn: '👨‍🏫 I am a professor' },
  ];
  return (
    <div style={{
      display: 'flex', background: C.surface, border: `1px solid ${C.border}`,
      borderRadius: 14, padding: 4, gap: 4,
    }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)}
          style={{
            flex: 1, padding: '12px 24px', border: 'none', borderRadius: 10,
            fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
            transition: 'all 0.2s',
            background: active === t.id ? C.white : 'transparent',
            color: active === t.id ? C.blue : C.muted,
            boxShadow: active === t.id ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
          }}>
          {lang === 'fr' ? t.labelFr : t.labelEn}
        </button>
      ))}
    </div>
  );
};

// ── Course Picker ─────────────────────────────────────────────
const COURSES = [
  { id: 'strategy', emoji: '♟️', title: 'Strategy', subtitle: 'Stratégie d\'entreprise' },
  { id: 'international_finance', emoji: '💱', title: 'International Finance', subtitle: 'Finance internationale' },
  { id: 'marketing', emoji: '📊', title: 'Marketing Management', subtitle: 'Marketing stratégique' },
];

const DASHBOARD_SCREENSHOTS = [
  '/kapsul_admin_dash.pdf#page=1',
  '/kapsul_admin_dash.pdf#page=2',
];

const CoursePicker = ({ selected, onSelect, lang, onUpload, uploadedCourse, isMobile }) => {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);
  const uploadingRef = useRef(false);

  // Wake Render silently — never touches uploadError
  useEffect(() => {
    fetch(`${API_BASE}/campaign/ping`).catch(() => {});
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target?.files?.[0];
    if (!file || uploadingRef.current) return;

    uploadingRef.current = true;
    setUploading(true);
    setUploadError('');

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE}/campaign/upload`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
        headers: {
          'X-Kapsul-Key': CAMPAIGN_KEY,
        },
      });

      let data;
      try {
        data = await res.json();
      } catch {
        throw new Error(lang === 'fr' ? 'Réponse serveur invalide' : 'Invalid server response');
      }

      if (!res.ok) {
        setUploadError(data?.error || `Upload failed (${res.status})`);
        return;
      }

      if (data.success) {
        onUpload(data);
        onSelect('__uploaded__');
      } else {
        setUploadError(data.error || 'Upload failed');
      }
    } catch (err) {
      if (err?.name === 'AbortError' && Date.now() - startedAt >= 5000) {
        setUploadError(
          lang === 'fr'
            ? 'Délai dépassé — le serveur met trop de temps à répondre. Réessayez dans un instant.'
            : 'Timed out — server took too long. Wait a moment and try again.',
        );
      } else if (err?.name !== 'AbortError') {
        setUploadError(
          err?.message
          || (lang === 'fr' ? 'Erreur de connexion. Réessayez.' : 'Connection error. Try again.'),
        );
      }
    } finally {
      clearTimeout(timeoutId);
      uploadingRef.current = false;
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div>
      <p style={{
        fontSize: 11, fontWeight: 700, color: '#6B7280', marginBottom: 10,
        textTransform: 'uppercase', letterSpacing: '0.06em',
      }}>
        {lang === 'fr' ? 'CHOISISSEZ UN COURS' : 'CHOOSE YOUR COURSE'}
      </p>

      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
        gap: 8,
        marginBottom: 10,
      }}>
        {COURSES.map(c => (
          <button key={c.id} onClick={() => {
            setUploadError('');
            onSelect(c.id);
          }}
            style={{
              padding: '12px 8px',
              border: `2px solid ${selected === c.id ? '#2563EB' : '#E5E7EB'}`,
              borderRadius: 12,
              background: selected === c.id ? '#EFF6FF' : '#fff',
              cursor: 'pointer', textAlign: 'center',
              transition: 'all 0.15s', fontFamily: 'inherit',
            }}>
            <div style={{ fontSize: 20, marginBottom: 5 }}>{c.emoji}</div>
            <div style={{
              fontSize: 11, fontWeight: 700,
              color: selected === c.id ? '#2563EB' : '#1E293B',
            }}>
              {c.title}
            </div>
            <div style={{ fontSize: 10, color: '#94A3B8', marginTop: 2 }}>
              {c.subtitle}
            </div>
          </button>
        ))}
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10,
      }}>
        <div style={{ flex: 1, height: 1, background: '#F1F5F9' }} />
        <span style={{ fontSize: 11, color: '#94A3B8', fontWeight: 600 }}>
          {lang === 'fr' ? 'ou' : 'or'}
        </span>
        <div style={{ flex: 1, height: 1, background: '#F1F5F9' }} />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md"
        onChange={(e) => {
          if (!e.target.files?.length) return;
          handleFileUpload(e);
        }}
        style={{ display: 'none' }}
      />

      {uploadedCourse && selected === '__uploaded__' ? (
        <div style={{
          padding: '10px 14px',
          border: '2px solid #22C55E',
          borderRadius: 12, background: '#F0FDF4',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{ fontSize: 18 }}>📄</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#15803D' }}>
              {uploadedCourse.filename}
            </div>
            <div style={{ fontSize: 11, color: '#6B7280' }}>
              {uploadedCourse.char_count?.toLocaleString()} {lang === 'fr' ? 'caractères extraits' : 'characters extracted'}
            </div>
          </div>
          <button
            onClick={() => {
              onUpload(null);
              onSelect('strategy');
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
            style={{
              background: 'none', border: 'none',
              color: '#94A3B8', cursor: 'pointer', fontSize: 16,
            }}>×</button>
        </div>
      ) : (
        <button
          data-kapsul-upload
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          style={{
            width: '100%', padding: '11px',
            border: '2px dashed #E5E7EB',
            borderRadius: 12, background: uploading ? '#F8FAFC' : '#fff',
            color: '#6B7280', fontSize: 12, fontWeight: 600,
            cursor: uploading ? 'default' : 'pointer',
            fontFamily: 'inherit', transition: 'all 0.15s',
            display: 'flex', alignItems: 'center',
            justifyContent: 'center', gap: 8,
          }}>
          {uploading ? (
            <>
              <div style={{
                width: 14, height: 14, borderRadius: '50%',
                border: '2px solid #E5E7EB',
                borderTopColor: '#2563EB',
                animation: 'spin 0.7s linear infinite',
              }} />
              <span>
                {lang === 'fr' ? 'Traitement...' : 'Processing...'}
                <span style={{ display: 'block', fontSize: 10, fontWeight: 500, color: '#94A3B8', marginTop: 2 }}>
                  {lang === 'fr' ? 'Première requête : ~30s si le serveur dort' : 'First request may take ~30s if server is waking up'}
                </span>
              </span>
            </>
          ) : (
            <>
              📤 {lang === 'fr'
                ? 'Importer votre propre cours (PDF, TXT, MD)'
                : 'Upload your own course (PDF, TXT, MD)'}
            </>
          )}
        </button>
      )}

      {uploadError && (
        <div style={{
          marginTop: 8, padding: '8px 12px',
          background: '#FEF2F2', border: '1px solid #FECACA',
          borderRadius: 8, fontSize: 12, color: '#EF4444',
          display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError('')}
            style={{
              background: 'none', border: 'none',
              color: '#EF4444', cursor: 'pointer',
              fontSize: 16, padding: 0, marginLeft: 8,
            }}
          >×</button>
        </div>
      )}
    </div>
  );
};

// ── Demo Chat ─────────────────────────────────────────────────
const MODES = [
  {
    id: 'explication',
    labelFr: 'Explication',
    labelEn: 'Explanation',
    icon: '📖',
    color: '#2563EB',
    bgColor: '#EFF6FF',
  },
  {
    id: 'socratique',
    labelFr: 'Socratique',
    labelEn: 'Socratic',
    icon: '❓',
    color: '#7C3AED',
    bgColor: '#FAF5FF',
  },
  {
    id: 'entrainement',
    labelFr: 'Entraînement',
    labelEn: 'Training',
    icon: '🏋',
    color: '#F97316',
    bgColor: '#FFF7ED',
  },
  {
    id: 'verification',
    labelFr: 'Vérification',
    labelEn: 'Verification',
    icon: '✅',
    color: '#22C55E',
    bgColor: '#F0FDF4',
  },
  {
    id: 'revision',
    labelFr: 'Révision',
    labelEn: 'Revision',
    icon: '↻',
    color: '#6D28D9',
    bgColor: '#F5F3FF',
  },
];

const SOURCES = [
  {
    id: 'world_bank',
    label: 'World Bank',
    icon: '🌐',
    color: '#0066CC',
    description: 'GDP, inflation, trade data',
  },
  {
    id: 'eurostat',
    label: 'Eurostat',
    icon: '🇪🇺',
    color: '#003399',
    description: 'EU statistics',
  },
  {
    id: 'oecd',
    label: 'OECD',
    icon: '📊',
    color: '#1A6B3C',
    description: 'Economic indicators',
  },
  {
    id: 'ecb',
    label: 'ECB',
    icon: '💶',
    color: '#0066CC',
    description: 'EUR exchange rates',
  },
];

function DiagramModal({ isOpen, onClose, onAddToDoc, suggestionText, courseId, lang, onDiagramGenerated }) {
  const [loading, setLoading] = useState(false);
  const [diagramData, setDiagramData] = useState(null);
  const [svgOutput, setSvgOutput] = useState('');
  const [error, setError] = useState('');
  const [inserting, setInserting] = useState(false);

  const generateDiagram = useCallback(() => {
    if (!suggestionText) return;
    setLoading(true);
    setError('');
    setDiagramData(null);
    setSvgOutput('');

    campaignFetch('/campaign/diagram', {
      method: 'POST',
      body: JSON.stringify({
        course_id: courseId,
        suggestion: suggestionText,
        language: lang,
      }),
    })
      .then(r => r.json())
      .then(async (data) => {
        setDiagramData(data);
        try {
          const mermaid = await loadMermaid();
          const id = `kapsul-diag-${Date.now()}-${Math.random().toString(36).slice(2)}`;

          let src = data.mermaidSrc || '';
          src = src
            .replace(/[àáâãäå]/g, 'a')
            .replace(/[èéêë]/g, 'e')
            .replace(/[ìíîï]/g, 'i')
            .replace(/[òóôõö]/g, 'o')
            .replace(/[ùúûü]/g, 'u')
            .replace(/[ç]/g, 'c')
            .replace(/[ñ]/g, 'n')
            .replace(/[ÀÁÂÃÄÅ]/g, 'A')
            .replace(/[ÈÉÊË]/g, 'E')
            .replace(/[ÌÍÎÏ]/g, 'I')
            .replace(/[ÒÓÔÕÖ]/g, 'O')
            .replace(/[ÙÚÛÜ]/g, 'U')
            .replace(/[Ç]/g, 'C')
            .replace(/[«»""]/g, '"')
            .replace(/['']/g, "'");

          await new Promise(resolve => setTimeout(resolve, 100));

          const { svg } = await mermaid.render(id, src);
          setSvgOutput(svg);
          onDiagramGenerated?.(data);
        } catch (renderErr) {
          console.error('[mermaid render error]', renderErr);
          try {
            const mermaid = await loadMermaid();
            const fallbackId = `kapsul-fallback-${Date.now()}`;
            const fallbackSrc = 'flowchart TD\n  A[Main Concept] --> B[Key Point 1]\n  A --> C[Key Point 2]\n  B --> D[Detail]\n  C --> E[Detail]';
            const { svg } = await mermaid.render(fallbackId, fallbackSrc);
            setSvgOutput(svg);
          } catch {
            setError(lang === 'fr'
              ? 'Rendu du schéma impossible. Cliquez sur Régénérer.'
              : 'Diagram render failed. Click Regenerate.');
          }
        }
      })
      .catch(() => {
        setError(lang === 'fr'
          ? 'Erreur de génération. Réessayez.'
          : 'Generation error. Please retry.');
      })
      .finally(() => setLoading(false));
  }, [suggestionText, courseId, lang, onDiagramGenerated]);

  useEffect(() => {
    if (!isOpen || !suggestionText) return;
    generateDiagram();
  }, [isOpen, suggestionText, generateDiagram]);

  const handleAddToDoc = async () => {
    if (!diagramData || !svgOutput) return;
    setInserting(true);
    await onAddToDoc({
      type: 'diagram',
      title: diagramData.title,
      svgData: svgOutput,
      mermaidSrc: diagramData.mermaidSrc,
      explanation: diagramData.explanation,
      diagramType: diagramData.diagramType,
      sourceText: suggestionText,
    });
    setInserting(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99999,
        background: 'rgba(15,23,42,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
      }}>
      <div style={{
        background: '#ffffff',
        borderRadius: 20,
        width: '100%',
        maxWidth: 660,
        maxHeight: 'calc(100vh - 40px)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 32px 80px rgba(15,23,42,0.25)',
        position: 'relative',
        zIndex: 100000,
      }}>
        <div style={{
          padding: '14px 20px',
          borderBottom: '1px solid #F1F5F9',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{
            fontSize: 10, fontWeight: 800, color: '#2563EB',
            letterSpacing: '0.08em', textTransform: 'uppercase',
          }}>
            ✦ {lang === 'fr' ? 'SCHÉMA KAPSUL' : 'KAPSUL DIAGRAM'}
          </div>
          <div style={{ flex: 1 }} />
          <button onClick={onClose} style={{
            background: '#F8FAFC', border: '1px solid #E5E7EB',
            borderRadius: 8, width: 30, height: 30,
            cursor: 'pointer', fontSize: 16, color: '#6B7280',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>×</button>
        </div>

        {diagramData?.title && (
          <div style={{ padding: '12px 20px 0' }}>
            <h3 style={{
              margin: 0, fontSize: 18, fontWeight: 700, color: '#111827',
            }}>
              {diagramData.title}
            </h3>
          </div>
        )}

        {suggestionText && (
          <div style={{
            margin: '10px 20px 0',
            padding: '8px 14px',
            background: '#EFF6FF',
            border: '1px solid #DBEAFE',
            borderRadius: 8,
          }}>
            <span style={{
              fontSize: 10, fontWeight: 700, color: '#2563EB',
              marginRight: 6,
            }}>
              {lang === 'fr' ? 'Suggestion :' : 'Suggestion:'}
            </span>
            <span style={{ fontSize: 12, color: '#374151' }}>
              {suggestionText}
            </span>
          </div>
        )}

        <div style={{
          flex: 1, overflow: 'auto',
          padding: 20, minHeight: 280,
          display: 'flex', alignItems: 'center',
          justifyContent: 'center',
          background: '#FAFAFE',
        }}>
          {loading && (
            <div style={{ textAlign: 'center' }}>
              <div style={{
                width: 36, height: 36, borderRadius: '50%',
                border: '3px solid #DBEAFE',
                borderTopColor: '#2563EB',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto 12px',
              }} />
              <div style={{ fontSize: 13, color: '#6B7280' }}>
                {lang === 'fr'
                  ? 'Kapsul choisit le type de schéma...'
                  : 'Kapsul is choosing the diagram type...'}
              </div>
            </div>
          )}
          {error && !loading && (
            <div style={{ textAlign: 'center', color: '#E11D48', fontSize: 13 }}>
              {error}
              <button onClick={generateDiagram} style={{
                display: 'block', margin: '10px auto 0',
                padding: '8px 16px', background: '#EFF6FF',
                border: '1px solid #DBEAFE', borderRadius: 8,
                color: '#2563EB', fontWeight: 600,
                cursor: 'pointer', fontSize: 12, fontFamily: 'inherit',
              }}>
                {lang === 'fr' ? 'Réessayer' : 'Retry'}
              </button>
            </div>
          )}
          {svgOutput && !loading && (
            <div
              style={{ width: '100%', maxWidth: 580 }}
              dangerouslySetInnerHTML={{ __html: svgOutput }}
            />
          )}
        </div>

        {diagramData?.explanation && svgOutput && (
          <div style={{
            padding: '0 20px 10px',
            fontSize: 12, color: '#6B7280',
            fontStyle: 'italic', textAlign: 'center',
          }}>
            {diagramData.explanation}
          </div>
        )}

        <div style={{
          display: 'flex', gap: 10,
          padding: '12px 20px 16px',
          borderTop: '1px solid #F1F5F9',
        }}>
          <button onClick={generateDiagram} disabled={loading} style={{
            padding: '10px 16px',
            border: '1px solid #E5E7EB',
            borderRadius: 10, background: '#F8FAFC',
            color: '#374151', fontSize: 13, fontWeight: 600,
            fontFamily: 'inherit',
            cursor: loading ? 'default' : 'pointer',
          }}>
            ↺ {lang === 'fr' ? 'Régénérer' : 'Regenerate'}
          </button>
          <button onClick={onClose} style={{
            padding: '10px 16px',
            border: '1px solid #E5E7EB',
            borderRadius: 10, background: '#F8FAFC',
            color: '#374151', fontSize: 13, fontWeight: 600,
            fontFamily: 'inherit', cursor: 'pointer',
          }}>
            {lang === 'fr' ? 'Annuler' : 'Cancel'}
          </button>
          <button
            onClick={handleAddToDoc}
            disabled={!svgOutput || loading || inserting}
            style={{
              flex: 1, padding: '10px',
              border: 'none', borderRadius: 10,
              background: svgOutput && !loading ? '#2563EB' : '#E5E7EB',
              color: svgOutput && !loading ? '#fff' : '#9CA3AF',
              fontSize: 13, fontWeight: 700,
              fontFamily: 'inherit',
              cursor: svgOutput && !loading ? 'pointer' : 'default',
              transition: 'all 0.2s',
            }}>
            {inserting
              ? (lang === 'fr' ? 'Insertion...' : 'Inserting...')
              : (lang === 'fr' ? '+ Ajouter au document' : '+ Add to document')}
          </button>
        </div>
      </div>
    </div>
  );
}

function downloadDocument(courseTitle, courseSubtitle, docBlocks, lang, courseId) {
  const coursePreview = COURSE_PREVIEWS[courseId]?.[lang]
    || COURSE_PREVIEWS[courseId]?.en
    || '';

  function mdToPdfHtml(text) {
    if (!text) return '';
    return text
      .replace(/^## (.*$)/gm,
        '<h2 style="margin:28px 0 10px;font-size:20px;font-weight:800;color:#111827;letter-spacing:-0.01em;border-bottom:2px solid #F1F5F9;padding-bottom:8px">$1</h2>')
      .replace(/^### (.*$)/gm,
        '<h3 style="margin:20px 0 8px;font-size:16px;font-weight:700;color:#1E293B">$1</h3>')
      .replace(/^#### (.*$)/gm,
        '<h4 style="margin:14px 0 6px;font-size:14px;font-weight:700;color:#374151">$1</h4>')
      .replace(/\*\*(.*?)\*\*/g,
        '<strong style="font-weight:700;color:#111827">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g,
        '<code style="background:#F1F5F9;padding:1px 5px;border-radius:3px;font-size:12px;font-family:monospace;color:#1E293B">$1</code>')
      .replace(/^> (.*$)/gm,
        '<blockquote style="margin:12px 0;padding:10px 16px;border-left:3px solid #2563EB;background:#EFF6FF;font-size:13px;color:#1D4ED8;font-style:italic;border-radius:0 8px 8px 0">$1</blockquote>')
      .replace(/^- (.*$)/gm,
        '<li style="margin:5px 0;font-size:14px;color:#374151;line-height:1.7">$1</li>')
      .replace(/^\* (.*$)/gm,
        '<li style="margin:5px 0;font-size:14px;color:#374151;line-height:1.7">$1</li>')
      .replace(/^(\d+)\. (.*$)/gm,
        '<li style="margin:5px 0;font-size:14px;color:#374151;line-height:1.7" value="$1">$2</li>')
      .replace(/(<li[^>]*>.*?<\/li>\n?)+/gs,
        '<ul style="margin:10px 0;padding-left:20px;list-style-type:disc">$&</ul>')
      .replace(/^\| (.*)/gm, (match, content) => {
        const cells = content.split(' | ').map(c =>
          `<td style="padding:8px 12px;border:1px solid #E5E7EB;font-size:13px;color:#374151">${c}</td>`
        ).join('');
        return `<tr style="border-bottom:1px solid #E5E7EB">${cells}</tr>`;
      })
      .replace(/(<tr[^>]*>.*?<\/tr>\n?)+/gs,
        '<table style="width:100%;border-collapse:collapse;margin:14px 0;border:1px solid #E5E7EB;border-radius:8px;overflow:hidden">$&</table>')
      .replace(/\n\n/g,
        '</p><p style="margin:10px 0;font-size:14px;color:#374151;line-height:1.75">')
      .replace(/\n/g, '<br/>');
  }

  const sections = coursePreview.split(/(?=^## )/m).filter(Boolean);

  const courseHTML = sections.map((section, i) => {
    const lines = section.trim().split('\n');
    const title = lines[0].replace(/^#+\s*/, '').trim();
    const body = lines.slice(1).join('\n').trim();

    const isLastSection = i === sections.length - 1;
    const addedBlocksHTML = isLastSection && docBlocks.length > 0
      ? `<div style="margin-top:32px">
          <h2 style="margin:0 0 16px;font-size:18px;font-weight:800;color:#111827;
            border-bottom:2px solid #F1F5F9;padding-bottom:8px">
            ${lang === 'fr' ? 'Éléments ajoutés' : 'Added Elements'}
          </h2>
          ${docBlocks.map(block => {
            const modeColors = {
              explication: '#2563EB', socratique: '#7C3AED',
              entrainement: '#F97316', verification: '#22C55E',
              revision: '#6D28D9', diagram: '#0EA5E9',
            };
            const color = modeColors[block.type === 'diagram' ? 'diagram' : block.mode] || '#2563EB';
            const label = block.type === 'diagram'
              ? (lang === 'fr' ? 'SCHÉMA' : 'DIAGRAM')
              : (block.mode || 'NOTE').toUpperCase();

            if (block.type === 'diagram') {
              return `
                <div style="margin:20px 0;border:1px solid #E0F2FE;
                  border-left:4px solid ${color};border-radius:10px;
                  overflow:hidden;page-break-inside:avoid">
                  <div style="padding:8px 16px;background:#F0F9FF;
                    border-bottom:1px solid #E0F2FE;display:flex;
                    align-items:center;gap:8px">
                    <span style="font-size:10px;font-weight:800;
                      color:${color};letter-spacing:0.08em;
                      text-transform:uppercase">
                      ✦ ${label}${block.title ? ' — ' + block.title : ''}
                    </span>
                    <span style="margin-left:auto;font-size:10px;color:#9CA3AF">
                      ${block.addedAt || ''}
                    </span>
                  </div>
                  <div style="padding:16px;background:#FAFAFE;
                    text-align:center">
                    ${block.svgData || ''}
                  </div>
                  ${block.explanation ? `
                  <div style="padding:8px 16px;font-size:12px;
                    color:#6B7280;font-style:italic;
                    border-top:1px solid #F1F5F9">
                    ${block.explanation}
                  </div>` : ''}
                </div>`;
            }

            const modeIcons = {
              explication: '📖', socratique: '❓',
              entrainement: '🏋', verification: '✅', revision: '↻',
            };
            const icon = modeIcons[block.mode] || '📝';

            return `
              <div style="margin:16px 0;border:1px solid ${color}20;
                border-left:4px solid ${color};border-radius:10px;
                overflow:hidden;page-break-inside:avoid">
                <div style="padding:8px 16px;background:${color}08;
                  border-bottom:1px solid ${color}15;
                  display:flex;align-items:center;gap:6px">
                  <span>${icon}</span>
                  <span style="font-size:10px;font-weight:800;
                    color:${color};letter-spacing:0.08em;
                    text-transform:uppercase">${label}</span>
                  <span style="margin-left:auto;font-size:10px;
                    color:#9CA3AF">${block.addedAt || ''}</span>
                </div>
                <div style="padding:14px 16px;font-size:13px;
                  line-height:1.7;color:#374151">
                  ${renderMarkdown(block.content || '')}
                </div>
              </div>`;
          }).join('')}
        </div>`
      : '';

    return `
      <h2 style="margin:28px 0 10px;font-size:20px;font-weight:800;
        color:#111827;letter-spacing:-0.01em;
        border-bottom:2px solid #F1F5F9;padding-bottom:8px">
        ${title}
      </h2>
      <div>
        <p style="margin:0;font-size:14px;color:#374151;line-height:1.75">
          ${mdToPdfHtml(body)}
        </p>
      </div>
      ${addedBlocksHTML}`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${courseTitle} — Kapsul</title>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'DM Sans', Inter, system-ui, sans-serif;
      color: #1E293B;
      background: #fff;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      max-width: 800px;
      margin: 0 auto;
      padding: 48px 48px 64px;
    }
    .kapsul-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding-bottom: 24px;
      border-bottom: 2px solid #F1F5F9;
      margin-bottom: 32px;
    }
    .logo {
      width: 40px; height: 40px; border-radius: 12px;
      background: linear-gradient(135deg, #2563EB, #06B6D4);
      display: flex; align-items: center; justify-content: center;
      color: #fff; font-weight: 900; font-size: 20px;
      flex-shrink: 0;
    }
    .course-meta {
      font-size: 10px; font-weight: 700; color: #94A3B8;
      letter-spacing: 0.1em; text-transform: uppercase;
      margin-bottom: 6px;
    }
    .course-title {
      font-size: 32px; font-weight: 800;
      letter-spacing: -0.02em; color: #111827;
      margin: 0 0 4px;
    }
    .course-sub {
      font-size: 14px; color: #64748B; margin: 0;
    }
    svg { max-width: 100%; height: auto; }
    .footer {
      margin-top: 48px;
      padding-top: 16px;
      border-top: 1px solid #F1F5F9;
      font-size: 11px;
      color: #94A3B8;
      text-align: center;
    }
    @media print {
      body { background: #fff !important; }
      .page { padding: 20px 24px; }
      .no-print { display: none !important; }
      h2, h3 { page-break-after: avoid; }
      .page-break { page-break-before: always; }
    }
    .print-btn {
      position: fixed;
      top: 20px; right: 20px;
      display: flex; gap: 8px;
      z-index: 999;
    }
    .print-btn button {
      padding: 10px 20px;
      border: none; border-radius: 10px;
      font-family: 'DM Sans', sans-serif;
      font-size: 13px; font-weight: 700;
      cursor: pointer;
    }
    .btn-pdf {
      background: #2563EB; color: #fff;
      box-shadow: 0 4px 12px rgba(37,99,235,0.3);
    }
    .btn-close {
      background: #F1F5F9; color: #374151;
    }
    @media print {
      .print-btn { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="print-btn no-print">
    <button class="btn-pdf" onclick="window.print()">
      ⬇ Save as PDF
    </button>
    <button class="btn-close" onclick="window.close()">
      Close
    </button>
  </div>

  <div class="page">
    <div class="kapsul-header">
      <div class="logo">K</div>
      <div style="flex:1">
        <div style="font-weight:800;font-size:18px;color:#111827">
          Kapsul
        </div>
        <div style="font-size:11px;color:#64748B">
          ${lang === 'fr' ? 'Document étudiant · IA pédagogique souveraine' : 'Student document · Sovereign Academic AI'}
        </div>
      </div>
      <div style="font-size:11px;color:#94A3B8;text-align:right">
        ${new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
          day: 'numeric', month: 'long', year: 'numeric',
        })}
      </div>
    </div>

    <div class="course-meta">MASTER MD · SESSION RAG</div>
    <h1 class="course-title">${courseTitle}</h1>
    <p class="course-sub">${courseSubtitle}</p>

    <div style="margin-top: 28px">
      ${courseHTML}
    </div>

    <div class="footer">
      ${lang === 'fr'
        ? `Document généré avec Kapsul · IA pédagogique souveraine · ${new Date().getFullYear()}`
        : `Document generated with Kapsul · Sovereign Academic AI · ${new Date().getFullYear()}`}
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const newTab = window.open(url, '_blank');
  if (newTab) {
    newTab.focus();
  } else {
    const a = document.createElement('a');
    a.href = url;
    a.download = `kapsul-${courseTitle.toLowerCase().replace(/\s+/g, '-')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const DEMO_MESSAGE_LIMIT = 5;

function DemoVideoHero({ lang, courseId, track }) {
  const videoRef = useRef(null);
  const feedbackRef = useRef(null);
  const playLockRef = useRef(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const handleVideoEnded = useCallback(() => {
    setVideoEnded(true);
  }, []);

  const ensureMuted = useCallback((video) => {
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', 'true');
    setIsMuted(true);
  }, []);

  const tryAutoplay = useCallback((reason = 'unknown') => {
    const video = videoRef.current;
    if (!video || !video.paused || playLockRef.current) return;

    ensureMuted(video);
    playLockRef.current = true;

    const playPromise = video.play();
    if (!playPromise) {
      playLockRef.current = false;
      return;
    }

    playPromise
      .then(() => {
        console.log('[video] playing via', reason);
        setAutoplayBlocked(false);
        setIsPlaying(true);
        playLockRef.current = false;
      })
      .catch((err) => {
        console.warn('[video] Autoplay blocked via', reason, err);
        setAutoplayBlocked(true);
        setIsPlaying(false);
        playLockRef.current = false;
      });
  }, [ensureMuted]);

  const attachVideoRef = useCallback((node) => {
    videoRef.current = node;
    if (!node) return;
    console.log('[video] ref attached, src:', node.currentSrc || DEMO_VIDEO_URL);
    requestAnimationFrame(() => tryAutoplay('ref-callback'));
  }, [tryAutoplay]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    let fallbackTimer;
    const onLoadedMetadata = () => {
      tryAutoplay('loadedmetadata');
      const duration = video.duration;
      if (duration && Number.isFinite(duration) && duration > 0) {
        fallbackTimer = setTimeout(handleVideoEnded, (duration + 0.5) * 1000);
      }
    };

    video.addEventListener('loadedmetadata', onLoadedMetadata);
    if (video.readyState >= 1) onLoadedMetadata();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
            tryAutoplay('intersection');
          }
        });
      },
      { threshold: [0, 0.25, 0.5] },
    );
    observer.observe(video);

    return () => {
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [handleVideoEnded, tryAutoplay]);

  const handleManualPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    ensureMuted(video);
    playLockRef.current = false;
    video.play()
      .then(() => {
        setAutoplayBlocked(false);
        setIsPlaying(true);
      })
      .catch((err) => console.error('[video] Manual play failed:', err));
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{
        borderRadius: 20, overflow: 'hidden',
        boxShadow: '0 8px 40px rgba(15,23,42,0.15)',
        border: '1px solid rgba(226,232,240,0.8)',
        background: 'linear-gradient(135deg, #F8FAFF 0%, #EFF6FF 50%, #F0F9FF 100%)',
        position: 'relative',
      }}>
        <video
            ref={attachVideoRef}
            src={DEMO_VIDEO_URL}
            autoPlay
            muted
            defaultMuted
            loop={false}
            playsInline
            preload="auto"
            onEnded={handleVideoEnded}
            onPlay={() => {
              console.log('[video] onPlay event');
              setIsPlaying(true);
              setAutoplayBlocked(false);
            }}
            style={{
              width: '100%',
              display: 'block',
              maxHeight: 420,
              objectFit: 'cover',
              background: 'linear-gradient(135deg, #F8FAFF 0%, #EFF6FF 50%, #F0F9FF 100%)',
            }}>
            Your browser does not support the video tag.
          </video>

        <div style={{
          position: 'absolute', top: 14, left: 14,
          display: 'flex', alignItems: 'center', gap: 6,
          background: 'rgba(15,23,42,0.8)',
          backdropFilter: 'blur(8px)',
          borderRadius: 20, padding: '6px 12px',
          pointerEvents: 'none',
        }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: '#22C55E',
            boxShadow: '0 0 0 3px rgba(34,197,94,0.3)',
          }} />
          <span style={{
            fontSize: 11, fontWeight: 700,
            color: '#fff', letterSpacing: '0.05em',
          }}>
            {lang === 'fr' ? 'DÉMO EN DIRECT' : 'LIVE DEMO'}
          </span>
        </div>

        {autoplayBlocked && !isPlaying && (
          <button
            type="button"
            onClick={handleManualPlay}
            aria-label={lang === 'fr' ? 'Lire la vidéo' : 'Play video'}
            style={{
              position: 'absolute', inset: 0, zIndex: 5,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(15,23,42,0.35)',
              border: 'none', cursor: 'pointer',
              fontFamily: 'inherit',
            }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: 'rgba(255,255,255,0.95)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
            }}>
              <div style={{
                width: 0, height: 0,
                borderStyle: 'solid',
                borderWidth: '14px 0 14px 24px',
                borderColor: 'transparent transparent transparent #2563EB',
                marginLeft: 6,
              }} />
            </div>
          </button>
        )}

        <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted
              ? (lang === 'fr' ? 'Activer le son' : 'Unmute video')
              : (lang === 'fr' ? 'Couper le son' : 'Mute video')}
            style={{
              position: 'absolute', bottom: 14, right: 14, zIndex: 10,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 40, height: 40, borderRadius: '50%',
              background: 'rgba(15,23,42,0.75)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff', cursor: 'pointer',
              fontFamily: 'inherit',
              boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
              transition: 'background 0.2s, transform 0.15s',
            }}>
            {isMuted ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </button>
      </div>

      <FeedbackWidget
        lang={lang}
        courseId={courseId}
        track={track}
        videoEnded={videoEnded}
        feedbackRef={feedbackRef}
      />
    </div>
  );
}

const DemoChat = ({ lang, onMessageSent, messageCount, onCourseChange, isMobile, track = () => {}, sessionId }) => {
  const [mobileTab, setMobileTab] = useState('chat');
  const [courseId, setCourseId] = useState('strategy');
  const [uploadedCourse, setUploadedCourse] = useState(null);
  const [uploadSessionId, setUploadSessionId] = useState(null);
  const [activeMode, setActiveMode] = useState('explication');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeSources, setActiveSources] = useState([]);
  const [docBlocks, setDocBlocks] = useState([]);
  const [diagramModal, setDiagramModal] = useState({ open: false, suggestion: '' });
  const [activePanel, setActivePanel] = useState('chat');
  const [uploadedMapData, setUploadedMapData] = useState(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [showMapGuide, setShowMapGuide] = useState(false);
  const [guideShown, setGuideShown] = useState(false);
  const [lastResponseId, setLastResponseId] = useState(null);
  const [showQuality, setShowQuality] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const [currentConcept, setCurrentConcept] = useState('');
  const [masteredConcepts, setMasteredConcepts] = useState([]);
  const [responseTimeStart, setResponseTimeStart] = useState(null);
  const [modeSwitches, setModeSwitches] = useState(0);
  const [rageClicks, setRageClicks] = useState(0);
  const [lastSendTime, setLastSendTime] = useState(0);
  const [hasRated, setHasRated] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [qualityScores, setQualityScores] = useState([]);
  const [showMetacognitionPrompt, setShowMetacognitionPrompt] = useState(false);
  const sessionStartTime = useRef(Date.now());
  const messagesEndRef = useRef(null);
  const sendMessageRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const count = parseInt(sessionStorage.getItem('kapsul_session_count') || '0');
    sessionStorage.setItem('kapsul_session_count', String(count + 1));
  }, []);

  const mode = MODES.find(m => m.id === activeMode);
  const remainingDemoMessages = Math.max(0, DEMO_MESSAGE_LIMIT - messageCount);

  const getCourseName = () => {
    if (courseId === '__uploaded__' && uploadedCourse) {
      return uploadedCourse.filename
        .replace(/\.(pdf|txt|md)$/i, '')
        .replace(/_/g, ' ');
    }
    return COURSES.find(c => c.id === courseId)?.title || 'Strategy';
  };

  useEffect(() => {
    const courseName = getCourseName();
    setMessages([{
      role: 'assistant',
      content: lang === 'fr'
        ? `Bonjour ! J'ai chargé **${courseName}** en mode **${mode?.labelFr}**. ${
            activeMode === 'explication' ? 'Pose-moi une question — je réponds uniquement à partir du contenu de tes professeurs.' :
            activeMode === 'socratique' ? 'Je vais te guider par des questions pour t\'aider à comprendre.' :
            activeMode === 'entrainement' ? 'Dis-moi sur quel concept tu veux t\'entraîner.' :
            activeMode === 'verification' ? 'Sur quel sujet veux-tu tester tes connaissances ?' :
            'Sur quoi veux-tu créer des flashcards ?'
          }`
        : `Hello! I've loaded **${courseName}** in **${mode?.labelEn}** mode. ${
            activeMode === 'explication' ? 'Ask me anything — I only answer from your professors\' actual content.' :
            activeMode === 'socratique' ? 'I\'ll guide you through questions to help you understand.' :
            activeMode === 'entrainement' ? 'Tell me which concept you want to practice.' :
            activeMode === 'verification' ? 'Which topic do you want to test your knowledge on?' :
            'What do you want to create flashcards on?'
          }`,
    }]);
  }, [courseId, activeMode, lang, uploadedCourse]);

  useEffect(() => {
    if (messages.length > 1) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const toggleSource = (sourceId) => {
    setActiveSources(prev =>
      prev.includes(sourceId)
        ? prev.filter(s => s !== sourceId)
        : [...prev, sourceId]
    );
  };

  const sendMessage = async (text) => {
    if (!text.trim() || loading) return;
    if (messageCount >= DEMO_MESSAGE_LIMIT) return;

    track('message_sent', {
      message: text.slice(0, 300),
      course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
      mode: activeMode,
      message_number: messageCount + 1,
    });

    const userMsg = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const responseTimeMs = responseTimeStart
      ? Date.now() - responseTimeStart
      : 10000;
    const copyPasteDetected = text.length > 100 && responseTimeMs < 2000;

    try {
      const res = await campaignFetch('/campaign/chat', {
        method: 'POST',
        body: JSON.stringify({
          course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
          message: text,
          history: messages,
          language: lang,
          active_sources: activeSources,
          mode: activeMode,
          upload_session_id: uploadSessionId,
          session_id: sessionId,
          // ── Phase 2 cognitive signals ──
          response_time_ms: Math.round(responseTimeMs),
          message_length: text.length,
          error_count: errorCount,
          retry_count: retryCount,
          mode_switches: modeSwitches,
          rage_clicks: rageClicks,
          copy_paste_detected: copyPasteDetected,
          quality_scores: qualityScores,
          session_duration_s: Math.round((Date.now() - sessionStartTime.current) / 1000),
          session_count: parseInt(sessionStorage.getItem('kapsul_session_count') || '1'),
          current_concept: currentConcept || '',
          mastered_concepts: masteredConcepts || [],
          abandoned: false,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json();
      if (data.cognitive?.mode_was_changed) {
        console.log('[cognitive] Mode changed by engine:', data.cognitive.decision_source);
        setActiveMode(data.mode);
      }
      if (data.cognitive?.dropout_risk) {
        setShowMetacognitionPrompt(true);
      }
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.answer,
        hadLiveData: data.had_live_data,
        sourcesUsed: data.sources_used || [],
        mode: data.mode || activeMode,
      }]);
      setResponseTimeStart(Date.now());
      setShowQuality(true);
      setTimeout(() => setShowQuality(false), 8000);
      onMessageSent();
      track?.('chat_response', {
        course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
        mode: activeMode,
      });
    } catch (e) {
      clearTimeout(timeoutId);
      setErrorCount(prev => prev + 1);
      setRetryCount(prev => prev + 1);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: lang === 'fr'
          ? 'Erreur de connexion. Réessayez.'
          : 'Connection error. Please retry.',
        mode: activeMode,
      }]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleUnload = () => {
      if (messages.length > 2 && !hasRated) {
        navigator.sendBeacon(
          `${API_BASE}/campaign/event`,
          JSON.stringify({
            session_id: sessionId,
            event_type: 'session_abandoned',
            event_data: {
              message_count: messages.length,
              course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
              last_mode: activeMode,
            },
            language: lang,
          }),
        );
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [messages, hasRated, activeMode, courseId, lang, sessionId]);

  const handleSendClick = () => {
    const now = Date.now();
    if (now - lastSendTime < 2000) {
      setRageClicks(prev => {
        const next = prev + 1;
        if (next >= 3) {
          track('rage_click', {
            count: next,
            course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
          });
        }
        return next;
      });
    } else {
      setRageClicks(1);
    }
    setLastSendTime(now);
    sendMessage(input);
  };

  sendMessageRef.current = sendMessage;

  const handleStudyConcept = useCallback(async (concept) => {
    setCurrentConcept(concept);

    const question = lang === 'fr'
      ? `Explique-moi en détail le concept : "${concept}". Définition claire, explication étape par étape, et exemple concret du cours.`
      : `Explain in detail: "${concept}". Clear definition, step-by-step explanation, concrete course example.`;

    try {
      await campaignFetch('/api/zpd/update', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          concept_id: concept.toLowerCase().replace(/\s+/g, '_'),
          session_score: 0.3,
        }),
      });
    } catch {
      /* silent */
    }

    track?.('map_concept_clicked', {
      concept,
      course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
      from_zone: uploadedMapData ? 'uploaded' : courseId,
    });

    setActivePanel('chat');

    setTimeout(() => {
      if (sendMessageRef.current) {
        sendMessageRef.current(question);
      } else {
        setInput(question);
      }
    }, 300);
  }, [lang, courseId, sessionId, uploadedMapData, track]);

  const addToDoc = (item) => {
    track?.('block_added', {
      type: item.type,
      course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
      block_count: docBlocks.length + 1,
    });
    const timeStr = new Date().toLocaleTimeString(
      lang === 'fr' ? 'fr-FR' : 'en-GB',
      { hour: '2-digit', minute: '2-digit' },
    );
    if (item.type === 'diagram') {
      setDocBlocks(prev => [...prev, {
        id: Date.now(),
        type: 'diagram',
        title: item.title,
        svgData: item.svgData,
        mermaidSrc: item.mermaidSrc,
        explanation: item.explanation,
        addedAt: timeStr,
      }]);
    } else {
      setDocBlocks(prev => [...prev, {
        id: Date.now(),
        type: 'chat',
        content: item.content,
        mode: item.mode,
        addedAt: timeStr,
      }]);
    }
  };

  const exampleChips = DEMO_EXAMPLE_CHIPS[lang] || DEMO_EXAMPLE_CHIPS.en;

  const courseTitle = getCourseName();
  const courseSubtitle = courseId === '__uploaded__'
    ? (lang === 'fr' ? 'Cours importé' : 'Uploaded course')
    : COURSES.find(c => c.id === courseId)?.subtitle;

  const switchPanel = (tabId) => {
    setActivePanel(tabId);
    track?.('panel_switched', {
      panel: tabId,
      course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
    });
    if (tabId === 'map') {
      track?.('map_opened', { course_id: courseId === '__uploaded__' ? 'uploaded' : courseId });
    }
    if (
      tabId === 'map' &&
      courseId === 'strategy' &&
      !guideShown &&
      !uploadedMapData
    ) {
      setTimeout(() => setShowMapGuide(true), 400);
      setGuideShown(true);
    }
    if (
      tabId === 'map' &&
      courseId === '__uploaded__' &&
      uploadSessionId &&
      !uploadedMapData &&
      !mapLoading
    ) {
      setMapLoading(true);
      campaignFetch('/campaign/generate-map', {
        method: 'POST',
        body: JSON.stringify({
          upload_session_id: uploadSessionId,
          language: lang,
        }),
      })
        .then(r => r.json())
        .then(data => {
          if (!data.error) setUploadedMapData(data);
          else console.error('[generate-map]', data.error);
        })
        .catch(e => console.error('[generate-map]', e))
        .finally(() => setMapLoading(false));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <p style={{
        margin: 0,
        textAlign: 'center',
        fontSize: 15,
        fontWeight: 700,
        color: '#2563EB',
        letterSpacing: '-0.01em',
      }}>
        {lang === 'fr'
          ? 'Ou essayez par vous-même sur un vrai cours →'
          : 'Or try it yourself on a real course →'}
      </p>

      <div>
        <CoursePicker
          isMobile={isMobile}
          selected={courseId}
          onSelect={(id) => {
            setCourseId(id);
            setMessages([]);
            track?.('course_selected', { course_id: id });
            if (id !== '__uploaded__') {
              setUploadedCourse(null);
              setUploadSessionId(null);
              setUploadedMapData(null);
            }
            onCourseChange?.(id === '__uploaded__' ? 'uploaded' : id);
          }}
          lang={lang}
          uploadedCourse={uploadedCourse}
          onUpload={(data) => {
            if (data) {
              track?.('course_uploaded', {
                filename: data.filename,
                char_count: data.char_count,
              });
              setUploadedCourse(data);
              setUploadSessionId(data.session_id);
              setUploadedMapData(null);
              setMapLoading(true);
              setTimeout(() => {
                campaignFetch('/campaign/generate-map', {
                  method: 'POST',
                  body: JSON.stringify({
                    upload_session_id: data.session_id,
                    language: lang,
                  }),
                })
                  .then(r => r.json())
                  .then(mapData => {
                    if (!mapData.error) setUploadedMapData(mapData);
                  })
                  .catch((err) => console.error('[generate-map]', err))
                  .finally(() => setMapLoading(false));
              }, 100);
            } else {
              setUploadedCourse(null);
              setUploadSessionId(null);
              setUploadedMapData(null);
            }
          }}
        />
      </div>

      {isMobile && (
        <div style={{
          display: 'flex', background: '#F1F5F9', borderRadius: 12,
          padding: 4, marginBottom: 12, gap: 4,
        }}>
          {[
            { id: 'chat', label: '💬 Chat' },
            { id: 'map', label: '🗺 Knowledge Map' },
            { id: 'doc', label: '📄 Document' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMobileTab(tab.id);
                if (tab.id === 'chat' || tab.id === 'map') switchPanel(tab.id);
                if (tab.id === 'doc') track?.('panel_switched', { panel: 'doc', course_id: courseId });
              }}
              style={{
                flex: 1, padding: '8px 4px', border: 'none', borderRadius: 8,
                fontFamily: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                background: mobileTab === tab.id ? '#fff' : 'transparent',
                color: mobileTab === tab.id ? '#2563EB' : '#6B7280',
                boxShadow: mobileTab === tab.id ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                transition: 'all 0.15s',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div style={{
        display: isMobile ? 'block' : 'grid',
        gridTemplateColumns: activePanel === 'map' ? '1fr' : '1fr 1fr',
        gap: 16,
        minHeight: 600,
        padding: 20,
        background: 'transparent',
        border: 'none',
        borderRadius: 0,
        overflow: 'visible',
        boxShadow: 'none',
        transition: 'grid-template-columns 0.3s ease',
      }}>

        {/* LEFT PANEL — Chat or Knowledge Map */}
        <div style={{
          display: isMobile && mobileTab === 'doc' ? 'none' : 'flex',
          flexDirection: 'column',
        }}>
          <div style={{
            display: isMobile ? 'none' : 'flex',
            gap: 4, padding: 4,
            background: '#F1F5F9', borderRadius: 12,
            marginBottom: 10,
          }}>
            {[
              { id: 'chat', fr: '💬 AI Chat', en: '💬 AI Chat' },
              {
                id: 'map',
                fr: mapLoading ? '🔄 Génération...' : '🗺 Carte de maîtrise ✦',
                en: mapLoading ? '🔄 Generating...' : '🗺 Knowledge Map ✦',
              },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchPanel(tab.id)}
                style={{
                  flex: 1, padding: '10px',
                  border: 'none', borderRadius: 10,
                  background: activePanel === tab.id
                    ? tab.id === 'map' ? 'linear-gradient(135deg,#1e3a8a,#2563eb)' : '#fff'
                    : 'transparent',
                  color: activePanel === tab.id
                    ? tab.id === 'map' ? '#fff' : '#2563EB'
                    : '#64748B',
                  fontSize: 13,
                  fontWeight: activePanel === tab.id ? 700 : 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: activePanel === tab.id
                    ? tab.id === 'map'
                      ? '0 4px 12px rgba(37,99,235,0.3)'
                      : '0 1px 4px rgba(0,0,0,0.08)'
                    : 'none',
                  transition: 'all 0.2s',
                }}>
                {lang === 'fr' ? tab.fr : tab.en}
                {tab.id === 'map' && activePanel !== 'map' && !mapLoading && (
                  <span style={{
                    marginLeft: 6, fontSize: 9,
                    background: '#EF4444', color: '#fff',
                    padding: '2px 5px', borderRadius: 4,
                    fontWeight: 800, letterSpacing: '0.04em',
                  }}>NEW</span>
                )}
              </button>
            ))}
          </div>

        {(isMobile ? mobileTab === 'chat' : activePanel === 'chat') ? (
        <div
          style={{
          display: isMobile && mobileTab !== 'chat' ? 'none' : 'flex',
          flexDirection: 'column',
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 16, overflow: 'hidden',
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
        }}>

          <div style={{
            display: 'flex', gap: 0,
            borderBottom: `1px solid ${C.border}`,
            overflowX: 'auto', padding: '0 4px',
            scrollbarWidth: 'none',
          }}>
            {MODES.map(m => {
              const isActive = activeMode === m.id;
              return (
                <button key={m.id}
                  onClick={() => {
                    setActiveMode(m.id);
                    setModeSwitches(prev => prev + 1);
                    track?.('mode_changed', {
                      mode: m.id,
                      course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
                    });
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    padding: '10px 12px',
                    border: 'none',
                    borderBottom: isActive
                      ? `2px solid ${m.color}`
                      : '2px solid transparent',
                    background: 'transparent',
                    color: isActive ? m.color : C.muted,
                    fontSize: 12, fontWeight: isActive ? 700 : 600,
                    cursor: 'pointer', fontFamily: 'inherit',
                    whiteSpace: 'nowrap', transition: 'all 0.15s',
                    flexShrink: 0,
                  }}>
                  <span style={{ fontSize: 12 }}>{m.icon}</span>
                  {lang === 'fr' ? m.labelFr : m.labelEn}
                </button>
              );
            })}
          </div>

          <div style={{
            padding: '10px 14px', borderBottom: `1px solid ${C.border}`,
            display: 'flex', alignItems: 'center', gap: 10,
            background: C.surface,
          }}>
            <div style={{
              width: 28, height: 28, borderRadius: 8,
              background: 'linear-gradient(135deg,#2563EB,#06B6D4)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontWeight: 900, fontSize: 13,
            }}>K</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>Kapsul</div>
              <div style={{ fontSize: 10, color: C.green, fontWeight: 600 }}>
                ● RAG active on {courseTitle}
              </div>
            </div>
            <div style={{
              fontSize: 10, fontWeight: 600,
              background: mode?.bgColor, color: mode?.color,
              padding: '3px 8px', borderRadius: 6,
            }}>
              {lang === 'fr' ? mode?.labelFr : mode?.labelEn}
            </div>
            <div style={{ fontSize: 11, color: C.muted }}>
              {remainingDemoMessages} {lang === 'fr' ? 'restantes' : 'left'}
            </div>
          </div>

          <div style={{
            flex: 1, overflowY: 'auto', padding: 14,
            display: 'flex', flexDirection: 'column', gap: 12,
            minHeight: 300, maxHeight: 400,
          }}>
            {showMetacognitionPrompt && (
              <div style={{
                margin: '8px 14px',
                padding: '8px 12px',
                background: '#F5F3FF',
                border: '1px solid #DDD6FE',
                borderRadius: 10,
                fontSize: 12,
                color: '#6D28D9',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}>
                <span>
                  {lang === 'fr'
                    ? 'Tu sembles bloqué — qu\'est-ce qui te pose problème en ce moment ?'
                    : 'You seem stuck — what is blocking you right now?'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowMetacognitionPrompt(false)}
                  style={{
                    background: 'none', border: 'none',
                    cursor: 'pointer', color: '#7C3AED',
                    fontSize: 16, lineHeight: 1,
                  }}>
                  ×
                </button>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} style={{
                display: 'flex', gap: 8,
                flexDirection: m.role === 'user' ? 'row-reverse' : 'row',
              }}>
                <div style={{
                  width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
                  background: m.role === 'user'
                    ? '#7C3AED'
                    : 'linear-gradient(135deg,#2563EB,#06B6D4)',
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff', fontSize: 10, fontWeight: 700,
                }}>
                  {m.role === 'user' ? '👤' : 'K'}
                </div>
                <div style={{ maxWidth: '80%' }}>
                  {m.hadLiveData && (
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      background: C.greenBg,
                      border: `1px solid ${C.green}30`,
                      borderRadius: 5, padding: '2px 7px',
                      marginBottom: 5, fontSize: 10,
                      fontWeight: 700, color: C.green,
                    }}>
                      ● Live data · {m.sourcesUsed?.join(', ')}
                    </div>
                  )}
                  <div style={{
                    padding: '10px 13px', borderRadius: 12,
                    background: m.role === 'user' ? C.surface : C.white,
                    border: `1px solid ${m.role === 'user' ? C.border : C.blueBorder}`,
                    fontSize: 13, lineHeight: 1.6, color: C.text,
                  }}
                    dangerouslySetInnerHTML={{
                      __html: m.role === 'assistant'
                        ? `<p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:#374151">${renderMarkdown(m.content)}</p>`
                        : m.content,
                    }}
                  />
                  {m.role === 'assistant' && i > 0 && (
                    <button
                      onClick={() => addToDoc(m)}
                      style={{
                        marginTop: 5, padding: '4px 10px',
                        background: 'transparent',
                        border: `1px solid ${C.border}`,
                        borderRadius: 6, fontSize: 11,
                        color: C.muted, cursor: 'pointer',
                        fontFamily: 'inherit', fontWeight: 600,
                        display: 'flex', alignItems: 'center', gap: 4,
                      }}>
                      + {lang === 'fr' ? 'Ajouter au document' : 'Add to document'}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <div style={{
                  width: 26, height: 26, borderRadius: '50%',
                  background: 'linear-gradient(135deg,#2563EB,#06B6D4)',
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center', color: '#fff',
                  fontSize: 10, fontWeight: 700, flexShrink: 0,
                }}>K</div>
                <div style={{
                  padding: '10px 13px', borderRadius: 12,
                  background: mode?.bgColor || C.white,
                  border: `1px solid ${mode?.color}30`,
                  fontSize: 12, color: mode?.color,
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <div style={{
                    width: 14, height: 14, borderRadius: '50%',
                    border: `2px solid ${mode?.color}40`,
                    borderTopColor: mode?.color,
                    animation: 'spin 0.7s linear infinite',
                  }} />
                  {lang === 'fr'
                    ? `Kapsul analyse en mode ${mode?.labelFr}...`
                    : `Kapsul analyzing in ${mode?.labelEn} mode...`}
                </div>
              </div>
            )}
            {showQuality && messages.length > 0 && (
              <div style={{
                display: 'flex', gap: 6, alignItems: 'center',
                padding: '6px 12px',
                background: '#F8FAFC',
                borderRadius: 20,
                border: '1px solid #E5E7EB',
                width: 'fit-content',
                margin: '4px 0 8px 48px',
                fontSize: 11, color: '#94A3B8',
              }}>
                <span>{lang === 'fr' ? 'Utile ?' : 'Helpful?'}</span>
                {[
                  { quality: 5, emoji: '🟢', label: lang === 'fr' ? 'Parfait' : 'Perfect' },
                  { quality: 3, emoji: '🟡', label: lang === 'fr' ? 'Correct' : 'Got it' },
                  { quality: 1, emoji: '🔴', label: lang === 'fr' ? 'Perdu' : 'Lost' },
                ].map(q => (
                  <button
                    key={q.quality}
                    onClick={async () => {
                      setShowQuality(false);
                      setQualityScores(prev => [...prev, q.quality]);
                      setHasRated(true);
                      track('quality_rated', { quality: q.quality, mode: activeMode });
                      if (courseId && activeMode) {
                        try {
                          await campaignFetch('/campaign/review', {
                            method: 'POST',
                            body: JSON.stringify({
                              session_id: sessionId,
                              concept_id: `${courseId === '__uploaded__' ? 'uploaded' : courseId}_session`,
                              quality: q.quality,
                            }),
                          });
                          await campaignFetch('/api/zpd/update', {
                            method: 'POST',
                            body: JSON.stringify({
                              session_id: sessionId,
                              concept_id: currentConcept || `${courseId === '__uploaded__' ? 'uploaded' : courseId}_session`,
                              session_score: q.quality / 5,
                            }),
                          }).catch(() => {});
                        } catch(err) { /* silent */ }
                      }
                    }}
                    style={{
                      background: 'none', border: 'none',
                      cursor: 'pointer', fontSize: 14,
                      display: 'flex', alignItems: 'center',
                      gap: 3, padding: '2px 6px',
                      borderRadius: 6,
                      fontFamily: 'inherit',
                    }}>
                    {q.emoji}
                    <span style={{ fontSize: 10, color: '#64748B' }}>
                      {q.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div style={{ borderTop: `1px solid ${C.border}` }}>
            <div style={{
              padding: '8px 14px 0',
              display: 'flex', alignItems: 'center',
              gap: 5, flexWrap: 'wrap',
            }}>
              <span style={{
                fontSize: 9, fontWeight: 700, color: C.muted,
                letterSpacing: '0.08em', textTransform: 'uppercase',
                marginRight: 3, flexShrink: 0,
              }}>SOURCES:</span>
              {SOURCES.map(source => {
                const isActive = activeSources.includes(source.id);
                return (
                  <button key={source.id}
                    onClick={() => toggleSource(source.id)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '3px 8px',
                      border: `1.5px solid ${isActive ? source.color : C.border}`,
                      borderRadius: 20,
                      background: isActive ? `${source.color}12` : C.white,
                      color: isActive ? source.color : C.muted,
                      fontSize: 10, fontWeight: isActive ? 700 : 600,
                      cursor: 'pointer', fontFamily: 'inherit',
                      transition: 'all 0.15s',
                    }}>
                    <span style={{ fontSize: 10 }}>{source.icon}</span>
                    {source.label}
                    {isActive && (
                      <span style={{
                        width: 5, height: 5, borderRadius: '50%',
                        background: source.color, flexShrink: 0,
                      }} />
                    )}
                  </button>
                );
              })}
              {activeSources.length > 0 && (
                <span style={{ fontSize: 9, color: C.green, fontWeight: 700 }}>
                  {activeSources.length} active(s)
                </span>
              )}
            </div>

            {remainingDemoMessages > 0 && (
              <div style={{
                padding: '8px 14px 0',
                display: 'flex', gap: 6, flexWrap: 'wrap',
              }}>
                {exampleChips.map((q, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setInput(q);
                      inputRef.current?.focus();
                    }}
                    style={{
                      padding: '6px 12px',
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 20,
                      fontSize: 11,
                      color: '#475569',
                      fontWeight: 600,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      transition: 'all 0.15s',
                    }}>
                    {q}
                  </button>
                ))}
              </div>
            )}

            <div style={{ padding: '8px 14px 12px', display: 'flex', gap: 8 }}>
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendClick()}
                placeholder={
                  remainingDemoMessages === 0
                    ? (lang === 'fr' ? 'Limite de démo atteinte' : 'Demo limit reached')
                    : (lang === 'fr'
                      ? `${mode?.icon} Mode ${mode?.labelFr} — pose ta question...`
                      : `${mode?.icon} ${mode?.labelEn} mode — ask your question...`)
                }
                disabled={remainingDemoMessages === 0}
                style={{
                  flex: 1, padding: '9px 12px',
                  border: `1px solid ${activeMode !== 'explication' ? mode?.color + '60' : C.border}`,
                  borderRadius: 10, fontSize: 12,
                  fontFamily: 'inherit', outline: 'none',
                  background: remainingDemoMessages === 0 ? C.surface : C.white,
                }}
              />
              <button
                onClick={handleSendClick}
                disabled={!input.trim() || loading || remainingDemoMessages === 0}
                style={{
                  width: 36, height: 36, borderRadius: 10,
                  border: 'none',
                  background: input.trim() && !loading && remainingDemoMessages > 0
                    ? mode?.color
                    : C.border,
                  color: '#fff', cursor: input.trim() && remainingDemoMessages > 0 ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: 14,
                }}>↑</button>
            </div>
          </div>
        </div>
        ) : (
        <div style={{
          display: isMobile && mobileTab !== 'map' ? 'none' : 'block',
          background: C.white,
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
          height: 600,
          position: 'relative',
          flex: 1,
        }}>
          <KnowledgeGapMap
            lang={lang}
            courseId={courseId}
            uploadedMapData={uploadedMapData}
            mapLoading={mapLoading}
            onStudyConcept={handleStudyConcept}
            showGuide={showMapGuide && courseId === 'strategy'}
            onGuideStudy={(concept) => {
              setShowMapGuide(false);
              handleStudyConcept(concept);
            }}
            onGuideDismiss={() => setShowMapGuide(false)}
          />
        </div>
        )}
        </div>

        {/* RIGHT PANEL — Live course document */}
        {((isMobile && mobileTab === 'doc') || (!isMobile && activePanel === 'chat')) && (
        <div
          style={{
          display: isMobile && mobileTab !== 'doc' ? 'none' : 'flex',
          flexDirection: 'column',
          background: C.white, border: `1px solid ${C.border}`,
          borderRadius: 16, overflow: 'hidden',
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
        }}>

          <div style={{
            padding: '10px 16px', borderBottom: `1px solid ${C.border}`,
            display: 'flex', alignItems: 'center', gap: 8,
            background: C.white,
          }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '5px 10px',
              border: `1px solid ${C.blue}`,
              borderRadius: 8, fontSize: 12,
              fontWeight: 700, color: C.blue,
              background: C.white,
            }}>
              <span style={{ fontSize: 12 }}>✦</span>
              Kapsul Publisher
              <span style={{
                width: 6, height: 6, borderRadius: '50%',
                background: C.blue,
              }} />
            </div>
            <div style={{ flex: 1 }} />
            <div style={{
              fontSize: 11, color: C.green, fontWeight: 700,
              display: 'flex', alignItems: 'center', gap: 5,
            }}>
              <span style={{
                width: 6, height: 6, borderRadius: '50%',
                background: C.green,
              }} />
              {lang === 'fr' ? 'Auto-sauvegardé' : 'Auto-saved'}
            </div>
          </div>

          <div style={{
            flex: 1, overflowY: 'auto',
            padding: '20px 24px',
            maxHeight: 560,
          }}>

            <div style={{
              fontSize: 10, fontWeight: 700, color: C.muted,
              letterSpacing: '0.08em', textTransform: 'uppercase',
              marginBottom: 12,
            }}>
              MASTER MD · SESSION RAG
            </div>

            <h1 style={{
              margin: '0 0 4px', fontSize: 22,
              fontWeight: 800, letterSpacing: '-0.02em', color: C.text,
            }}>
              {courseTitle}
            </h1>
            <p style={{
              margin: '0 0 20px', fontSize: 12, color: C.muted,
            }}>
              {courseSubtitle}
            </p>

            {(() => {
              const preview = courseId === '__uploaded__' && uploadedCourse
                ? `## ${courseTitle}\n\n${uploadedCourse.preview || ''}`
                : (COURSE_PREVIEWS[courseId]?.[lang]
                  || COURSE_PREVIEWS[courseId]?.en
                  || '');
              const sections = renderCourseDocument(preview, lang);

              return sections.map(({ title: rawTitle, body, suggestion, index: i }) => (
                  <div key={i}>
                    <h2 style={{
                      margin: '20px 0 8px', fontSize: 17,
                      fontWeight: 800, color: C.text,
                      letterSpacing: '-0.01em',
                    }}>
                      {rawTitle}
                    </h2>

                    <div
                      style={{ marginBottom: 16 }}
                      dangerouslySetInnerHTML={{
                        __html: `<div style="font-size:13px;line-height:1.7;color:#374151">${mdToHtml(body)}</div>`,
                      }}
                    />

                    <div style={{
                      border: `1px solid ${C.blueBorder}`,
                      borderLeft: `3px solid ${C.blue}`,
                      borderRadius: 10, padding: 14,
                      background: C.blueBg, marginBottom: 20,
                    }}>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        marginBottom: 8,
                      }}>
                        <div style={{
                          width: 20, height: 20, borderRadius: 6,
                          background: C.blue,
                          display: 'flex', alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff', fontSize: 11,
                        }}>✦</div>
                        <span style={{
                          fontSize: 9, fontWeight: 800, color: C.blue,
                          letterSpacing: '0.08em', textTransform: 'uppercase',
                        }}>
                          {lang === 'fr' ? 'SUGGESTION KAPSUL' : 'KAPSUL SUGGESTION'}
                        </span>
                      </div>
                      <p style={{
                        margin: '0 0 10px', fontSize: 12,
                        color: '#1D4ED8', lineHeight: 1.5,
                      }}>
                        {suggestion}
                      </p>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button style={{
                          padding: '5px 12px', background: C.blue,
                          color: '#fff', border: 'none', borderRadius: 6,
                          fontSize: 11, fontWeight: 700,
                          cursor: 'pointer', fontFamily: 'inherit',
                        }}>
                          {lang === 'fr' ? '+ Ajouter' : '+ Add'}
                        </button>
                        <button
                          onClick={() => setDiagramModal({ open: true, suggestion })}
                          style={{
                          padding: '5px 12px',
                          border: `1px solid ${C.blueBorder}`,
                          background: 'transparent',
                          borderRadius: 6, fontSize: 11,
                          color: C.blue, fontWeight: 600,
                          cursor: 'pointer', fontFamily: 'inherit',
                          display: 'flex', alignItems: 'center', gap: 4,
                        }}>
                          ✦ {lang === 'fr' ? 'Transformer en schéma' : 'Transform into diagram'}
                        </button>
                        <button style={{
                          padding: '5px 10px', background: 'transparent',
                          border: 'none', color: C.muted,
                          fontSize: 11, cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}>
                          {lang === 'fr' ? 'Ignorer' : 'Ignore'}
                        </button>
                      </div>
                    </div>

                    {docBlocks
                      .filter((_, bi) => bi === i)
                      .map(block => {
                        if (block.type === 'diagram') {
                          return (
                            <div key={block.id} style={{
                              marginBottom: 16,
                              border: '1px solid #E0F2FE',
                              borderLeft: '3px solid #0EA5E9',
                              borderRadius: 10, overflow: 'hidden',
                            }}>
                              <div style={{
                                padding: '7px 12px',
                                background: '#F0F9FF',
                                display: 'flex', alignItems: 'center', gap: 6,
                                borderBottom: '1px solid #E0F2FE',
                              }}>
                                <span style={{ fontSize: 12 }}>✦</span>
                                <span style={{
                                  fontSize: 10, fontWeight: 700, color: '#0EA5E9',
                                  textTransform: 'uppercase', letterSpacing: '0.05em',
                                }}>
                                  {lang === 'fr' ? 'SCHÉMA' : 'DIAGRAM'} — {block.title}
                                </span>
                                <span style={{ marginLeft: 'auto', fontSize: 9, color: C.muted }}>
                                  {block.addedAt}
                                </span>
                                <button
                                  onClick={() => setDocBlocks(prev => prev.filter(b => b.id !== block.id))}
                                  style={{
                                    background: 'none', border: 'none',
                                    color: C.muted, cursor: 'pointer', fontSize: 13,
                                  }}>×</button>
                              </div>
                              <div
                                style={{ padding: 12, background: '#FAFAFE', textAlign: 'center' }}
                                dangerouslySetInnerHTML={{ __html: block.svgData }}
                              />
                              {block.explanation && (
                                <div style={{
                                  padding: '6px 12px',
                                  fontSize: 11, color: '#6B7280',
                                  fontStyle: 'italic',
                                  borderTop: '1px solid #F1F5F9',
                                }}>
                                  {block.explanation}
                                </div>
                              )}
                            </div>
                          );
                        }

                        const bMode = MODES.find(m => m.id === block.mode);
                        return (
                          <div key={block.id} style={{
                            marginBottom: 14,
                            border: `1px solid ${bMode?.color}20`,
                            borderLeft: `3px solid ${bMode?.color}`,
                            borderRadius: 8, overflow: 'hidden',
                          }}>
                            <div style={{
                              padding: '6px 12px',
                              background: bMode?.bgColor,
                              display: 'flex', alignItems: 'center', gap: 6,
                              borderBottom: `1px solid ${bMode?.color}20`,
                            }}>
                              <span style={{ fontSize: 11 }}>{bMode?.icon}</span>
                              <span style={{
                                fontSize: 10, fontWeight: 700,
                                color: bMode?.color,
                                textTransform: 'uppercase', letterSpacing: '0.05em',
                              }}>
                                {lang === 'fr' ? bMode?.labelFr : bMode?.labelEn}
                              </span>
                              <span style={{
                                marginLeft: 'auto', fontSize: 9, color: C.muted,
                              }}>{block.addedAt}</span>
                              <button
                                onClick={() => setDocBlocks(prev =>
                                  prev.filter(b => b.id !== block.id)
                                )}
                                style={{
                                  background: 'none', border: 'none',
                                  color: C.muted, cursor: 'pointer', fontSize: 13,
                                }}>×</button>
                            </div>
                            <div style={{ padding: '10px 12px' }}
                              dangerouslySetInnerHTML={{
                                __html: `<div style="font-size:12px;line-height:1.6;color:#374151">${renderMarkdown(block.content)}</div>`,
                              }}
                            />
                          </div>
                        );
                      })}
                  </div>
              ));
            })()}
          </div>

          <div style={{
            padding: '10px 14px',
            borderTop: `1px solid ${C.border}`,
            display: 'flex', gap: 8,
          }}>
            <button
              onClick={() => {
                track?.('document_downloaded', {
                  course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
                  block_count: docBlocks.length,
                });
                const course = COURSES.find(c => c.id === courseId);
                downloadDocument(
                  course?.title || 'Document',
                  course?.subtitle || '',
                  docBlocks,
                  lang,
                  courseId,
                );
              }}
              style={{
                flex: 1, padding: '10px',
                background: C.blue,
                color: '#fff',
                border: 'none', borderRadius: 10,
                fontSize: 13, fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit', transition: 'all 0.2s',
                display: 'flex', alignItems: 'center',
                justifyContent: 'center', gap: 6,
              }}>
              {docBlocks.length > 0
                ? (lang === 'fr'
                    ? `⬇ Télécharger en PDF (${docBlocks.length} ajout${docBlocks.length > 1 ? 's' : ''})`
                    : `⬇ Download as PDF (${docBlocks.length} addition${docBlocks.length > 1 ? 's' : ''})`)
                : (lang === 'fr'
                    ? '⬇ Télécharger en PDF'
                    : '⬇ Download as PDF')}
            </button>
            {docBlocks.length > 0 && (
              <button
                onClick={() => setDocBlocks([])}
                style={{
                  padding: '10px 14px',
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 10, fontSize: 12,
                  color: C.muted, cursor: 'pointer',
                  fontFamily: 'inherit',
                }}>
                {lang === 'fr' ? 'Effacer' : 'Clear'}
              </button>
            )}
          </div>
        </div>
        )}

        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>

      <DiagramModal
        isOpen={diagramModal.open}
        onClose={() => setDiagramModal({ open: false, suggestion: '' })}
        onAddToDoc={addToDoc}
        suggestionText={diagramModal.suggestion}
        courseId={courseId}
        lang={lang}
        onDiagramGenerated={(diagramData) => {
          track?.('diagram_generated', {
            course_id: courseId === '__uploaded__' ? 'uploaded' : courseId,
            diagram_type: diagramData?.diagramType,
          });
        }}
      />
    </div>
  );
};

function FeedbackWidget({ lang, courseId, track, videoEnded = false, feedbackRef }) {
  const [step, setStep] = useState(0);
  const [reaction, setReaction] = useState(null);
  const [feedbackSentiment, setFeedbackSentiment] = useState(null);
  const [comment, setComment] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [emojiSaving, setEmojiSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (videoEnded && feedbackRef?.current) {
      feedbackRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [videoEnded, feedbackRef]);

  const REACTIONS = [
    { emoji: '🤩', label: lang === 'fr' ? 'Impressionné' : 'Impressed', sentiment: 'impressed', rating: 5 },
    { emoji: '👍', label: lang === 'fr' ? 'Bien' : 'Looks good', sentiment: 'looks_good', rating: 4 },
    { emoji: '🤔', label: lang === 'fr' ? 'Pas sûr' : 'Not sure', sentiment: 'not_sure', rating: 3 },
    { emoji: '👎', label: lang === 'fr' ? 'Pas convaincu' : 'Not convinced', sentiment: 'not_convinced', rating: 2 },
  ];

  const handleEmojiClick = async (r) => {
    setReaction(r);
    setFeedbackSentiment(r.sentiment);
    setStep(2);
    setEmojiSaving(true);
    setSaveError('');

    try {
      const res = await campaignFetch('/campaign/feedback', {
        method: 'POST',
        body: JSON.stringify({
          sentiment: r.sentiment,
          feedback: `${r.emoji} ${r.label}`,
          source: 'emoji_feedback',
          rating: r.rating,
          course_used: courseId,
          language: lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save feedback');
      console.log(`Feedback saved: ${r.sentiment}`, data);
      track?.('feedback_submitted', {
        sentiment: r.sentiment,
        source: 'emoji_feedback',
        rating: r.rating,
        has_comment: false,
        has_email: false,
      });
    } catch (err) {
      console.error('Feedback error:', err);
      setSaveError(lang === 'fr'
        ? 'Enregistrement impossible. Réessayez.'
        : 'Could not save feedback. Please try again.');
    } finally {
      setEmojiSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!comment.trim() && !email.trim()) {
      setStep(4);
      return;
    }
    setLoading(true);
    setSaveError('');
    try {
      const payload = {
        sentiment: reaction?.sentiment || feedbackSentiment,
        feedback: `${reaction?.emoji} ${reaction?.label}${comment ? ` — ${comment}` : ''}`,
        source: 'emoji_feedback_followup',
        rating: reaction?.rating,
        course_used: courseId,
        language: lang,
      };
      if (comment.trim()) payload.message = comment.trim();
      if (email.trim()) payload.name = email.trim();

      const res = await campaignFetch('/campaign/feedback', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save feedback');
      }
      track?.('feedback_submitted', {
        sentiment: reaction?.sentiment || feedbackSentiment,
        has_comment: comment.length > 0,
        has_email: email.length > 0,
        source: 'emoji_feedback_followup',
      });
      setStep(4);
    } catch (e) {
      console.error('Feedback follow-up error:', e);
      setSaveError(lang === 'fr'
        ? 'Enregistrement impossible. Réessayez.'
        : 'Could not save feedback. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (step === 0) {
    return (
      <div ref={feedbackRef} style={{ textAlign: 'center', padding: '14px 0 4px' }}>
        <button
          type="button"
          onClick={() => setStep(1)}
          style={videoEnded ? {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            width: '100%',
            maxWidth: 560,
            padding: '18px 28px',
            background: KAPSUL_GRADIENT,
            border: 'none',
            borderRadius: 16,
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: 'clamp(14px, 2.5vw, 16px)',
            fontWeight: 800,
            color: '#fff',
            boxShadow: '0 8px 32px rgba(37,99,235,0.4)',
            animation: 'kapsulFeedbackPulse 2s ease-in-out infinite',
            transition: 'transform 0.2s',
          } : {
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '12px 24px',
            background: '#fff',
            border: '2px solid #E5E7EB',
            borderRadius: 40, cursor: 'pointer',
            fontFamily: 'inherit', fontSize: 14,
            fontWeight: 700, color: '#374151',
            boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
            transition: 'all 0.2s',
          }}>
          {videoEnded
            ? (lang === 'fr'
                ? 'Vous avez vu Kapsul en action — dites-nous ce que vous en pensez →'
                : "You've seen Kapsul in action — tell us what you think →")
            : (lang === 'fr' ? '💬 Donnez votre avis — 20 sec' : '💬 Leave feedback — 20 sec')}
        </button>
        {videoEnded && (
          <style>{`
            @keyframes kapsulFeedbackPulse {
              0%, 100% {
                transform: scale(1);
                box-shadow: 0 8px 32px rgba(37,99,235,0.4);
              }
              50% {
                transform: scale(1.04);
                box-shadow: 0 12px 48px rgba(37,99,235,0.55), 0 0 0 8px rgba(37,99,235,0.12);
              }
            }
          `}</style>
        )}
      </div>
    );
  }

  if (step === 4) {
    return (
      <div style={{
        textAlign: 'center', padding: '24px',
        background: '#F0FDF4',
        border: '1px solid #BBF7D0',
        borderRadius: 16, margin: '16px 0',
      }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>🎉</div>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#15803D' }}>
          {lang === 'fr' ? 'Merci !' : 'Thank you!'}
        </div>
        <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>
          {lang === 'fr'
            ? 'Votre avis nous aide vraiment.'
            : 'Your feedback genuinely helps us.'}
        </div>
      </div>
    );
  }

  return (
    <div style={{
      background: '#fff',
      border: '1px solid #E5E7EB',
      borderRadius: 16, padding: 20,
      margin: '16px 0',
      boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
    }}>

      <div style={{
        display: 'flex', gap: 4, marginBottom: 16,
        justifyContent: 'center',
      }}>
        {[1, 2, 3].map(i => (
          <div key={i} style={{
            width: i <= step ? 20 : 6, height: 6,
            borderRadius: 3,
            background: i <= step ? '#2563EB' : '#E5E7EB',
            transition: 'all 0.3s',
          }} />
        ))}
      </div>

      {step === 1 && (
        <>
          <div style={{
            fontSize: 14, fontWeight: 700,
            color: '#111827', marginBottom: 14,
            textAlign: 'center',
          }}>
            {lang === 'fr'
              ? 'Comment trouvez-vous Kapsul ?'
              : 'What do you think of Kapsul?'}
          </div>
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(4,1fr)',
            gap: 8,
          }}>
            {REACTIONS.map(r => (
              <button
                key={r.sentiment}
                type="button"
                disabled={emojiSaving}
                onClick={() => handleEmojiClick(r)}
                style={{
                  padding: '12px 8px',
                  border: feedbackSentiment === r.sentiment
                    ? '2px solid #2563EB'
                    : '1.5px solid #E5E7EB',
                  borderRadius: 12, cursor: emojiSaving ? 'wait' : 'pointer',
                  background: feedbackSentiment === r.sentiment ? '#EFF6FF' : '#F8FAFC',
                  fontFamily: 'inherit',
                  transition: 'all 0.15s',
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', gap: 4,
                  boxShadow: feedbackSentiment === r.sentiment
                    ? '0 0 0 3px rgba(37,99,235,0.2)'
                    : 'none',
                }}>
                <span style={{ fontSize: 24 }}>{r.emoji}</span>
                <span style={{
                  fontSize: 10, fontWeight: 600,
                  color: '#475569',
                }}>{r.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div style={{
            fontSize: 14, fontWeight: 700,
            color: '#111827', marginBottom: 4,
            textAlign: 'center',
          }}>
            {reaction?.emoji} {reaction?.label}
          </div>
          <div style={{
            fontSize: 12, color: '#6B7280',
            textAlign: 'center', marginBottom: 14,
          }}>
            {lang === 'fr'
              ? 'Une phrase sur ce que vous avez pensé ? (optionnel)'
              : 'One sentence about what you thought? (optional)'}
          </div>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            rows={2}
            placeholder={lang === 'fr'
              ? 'Ex: "Le mode Socratique est vraiment utile..."'
              : 'e.g. "The Knowledge Map is really useful..."'}
            style={{
              width: '100%', padding: '10px 12px',
              border: '1px solid #E5E7EB', borderRadius: 8,
              fontSize: 13, fontFamily: 'inherit',
              resize: 'none', outline: 'none',
              boxSizing: 'border-box', marginBottom: 10,
            }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setStep(3)} style={{
              flex: 1, padding: '10px',
              background: '#2563EB', color: '#fff',
              border: 'none', borderRadius: 8,
              fontSize: 13, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>
              {lang === 'fr' ? 'Continuer →' : 'Continue →'}
            </button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div style={{
            fontSize: 14, fontWeight: 700,
            color: '#111827', marginBottom: 4,
            textAlign: 'center',
          }}>
            {lang === 'fr'
              ? 'Votre email ? (pour vous tenir au courant)'
              : 'Your email? (to keep you posted)'}
          </div>
          <div style={{
            fontSize: 11, color: '#94A3B8',
            textAlign: 'center', marginBottom: 14,
          }}>
            {lang === 'fr' ? 'Optionnel — aucun spam.' : 'Optional — no spam.'}
          </div>
          <input
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="vous@institution.fr"
            type="email"
            style={{
              width: '100%', padding: '10px 12px',
              border: '1px solid #E5E7EB', borderRadius: 8,
              fontSize: 13, fontFamily: 'inherit',
              outline: 'none', boxSizing: 'border-box',
              marginBottom: 10,
            }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={handleSubmit} disabled={loading} style={{
              flex: 1, padding: '10px',
              background: '#2563EB', color: '#fff',
              border: 'none', borderRadius: 8,
              fontSize: 13, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>
              {loading
                ? '...'
                : lang === 'fr' ? 'Envoyer →' : 'Submit →'}
            </button>
            <button type="button" onClick={() => setStep(4)} disabled={loading} style={{
              padding: '10px 14px',
              background: '#F8FAFC',
              border: '1px solid #E5E7EB',
              borderRadius: 8, fontSize: 12,
              color: '#94A3B8', cursor: 'pointer',
              fontFamily: 'inherit',
            }}>
              {lang === 'fr' ? 'Passer' : 'Skip'}
            </button>
          </div>
          {saveError && (
            <div style={{ marginTop: 10, fontSize: 12, color: '#DC2626', textAlign: 'center' }}>
              {saveError}
            </div>
          )}
        </>
      )}
      {saveError && step === 1 && (
        <div style={{ marginTop: 10, fontSize: 12, color: '#DC2626', textAlign: 'center' }}>
          {saveError}
        </div>
      )}
    </div>
  );
}

function ProfessorResultScreen({ lang, score, surveyAnswers, onBack }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeImg, setActiveImg] = useState(0);

  const handleSubmit = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await campaignFetch('/campaign/lead', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim() || null,
          institution: institution.trim() || null,
          role: 'professor',
          language: lang,
          page1_score: score,
          page2_answers: surveyAnswers,
        }),
      });
      setSubmitted(true);
    } catch (e) {
      console.error('[prof lead]', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{
        background: score < 50
          ? 'linear-gradient(135deg, #FEF2F2, #FFF7ED)'
          : 'linear-gradient(135deg, #EFF6FF, #F0FDF4)',
        border: `1px solid ${score < 50 ? '#FECACA' : '#DBEAFE'}`,
        borderRadius: 16, padding: 24, textAlign: 'center',
      }}>
        <div style={{
          fontSize: 52, fontWeight: 800,
          color: score < 40 ? '#EF4444' : score < 70 ? '#F97316' : '#22C55E',
          lineHeight: 1, marginBottom: 8,
        }}>
          {score}%
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, color: '#1E293B', marginBottom: 8 }}>
          {lang === 'fr'
            ? score < 50
              ? 'Visibilité insuffisante sur l\'IA dans vos cours'
              : 'Visibilité partielle — Kapsul peut compléter ce manque'
            : score < 50
              ? 'Insufficient visibility into AI in your courses'
              : 'Partial visibility — Kapsul can fill the gap'}
        </div>
        <p style={{ margin: 0, fontSize: 13, color: '#6B7280' }}>
          {lang === 'fr'
            ? 'Voici ce que Kapsul permettrait à votre institution de voir et de contrôler :'
            : 'Here is what Kapsul would allow your institution to see and control:'}
        </p>
      </div>

      <div>
        <div style={{
          fontSize: 11, fontWeight: 700, color: '#94A3B8',
          letterSpacing: '0.08em', textTransform: 'uppercase',
          marginBottom: 12,
        }}>
          {lang === 'fr'
            ? '📊 Le tableau de bord que vous auriez avec Kapsul'
            : '📊 The dashboard you would have with Kapsul'}
        </div>

        <div style={{
          border: '1px solid #E5E7EB', borderRadius: 14,
          overflow: 'hidden',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
        }}>
          <object
            data={DASHBOARD_SCREENSHOTS[activeImg]}
            type="application/pdf"
            style={{
              width: '100%',
              height: 520,
              display: 'block',
              border: 'none',
            }}>
            <div style={{
              height: 520,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#F8FAFC',
              gap: 12,
            }}>
              <span style={{ fontSize: 32 }}>📊</span>
              <p style={{
                margin: 0, fontSize: 13,
                color: '#6B7280', textAlign: 'center',
              }}>
                {lang === 'fr'
                  ? 'Aperçu du tableau de bord Kapsul'
                  : 'Kapsul dashboard preview'}
              </p>
              <a
                href="/kapsul_admin_dash.pdf"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '8px 16px',
                  background: '#2563EB', color: '#fff',
                  borderRadius: 8, fontSize: 12,
                  fontWeight: 700, textDecoration: 'none',
                }}>
                {lang === 'fr' ? 'Voir le PDF →' : 'View PDF →'}
              </a>
            </div>
          </object>
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          {[
            { fr: 'Page 1 — Vue d\'ensemble', en: 'Page 1 — Overview' },
            { fr: 'Page 2 — Maîtrise & Alertes', en: 'Page 2 — Mastery & Alerts' },
          ].map((label, i) => (
            <button
              key={i}
              onClick={() => setActiveImg(i)}
              style={{
                flex: 1, padding: '8px',
                border: `1.5px solid ${activeImg === i ? '#2563EB' : '#E5E7EB'}`,
                borderRadius: 8,
                background: activeImg === i ? '#EFF6FF' : '#fff',
                color: activeImg === i ? '#2563EB' : '#6B7280',
                fontSize: 12, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'inherit',
                transition: 'all 0.15s',
              }}>
              {lang === 'fr' ? label.fr : label.en}
            </button>
          ))}
        </div>

        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 10, marginTop: 14,
        }}>
          {[
            { value: '284', label: lang === 'fr' ? 'Utilisateurs actifs' : 'Active users', color: '#2563EB' },
            { value: '76%', label: lang === 'fr' ? 'Taux d\'engagement' : 'Engagement rate', color: '#22C55E' },
            { value: '12 480', label: lang === 'fr' ? 'Interactions IA' : 'AI interactions', color: '#7C3AED' },
          ].map((metric, i) => (
            <div key={i} style={{
              background: '#F8FAFC', border: '1px solid #F1F5F9',
              borderRadius: 10, padding: '12px 10px', textAlign: 'center',
            }}>
              <div style={{
                fontSize: 20, fontWeight: 800,
                color: metric.color, marginBottom: 4,
              }}>{metric.value}</div>
              <div style={{
                fontSize: 10, color: '#6B7280', fontWeight: 600,
              }}>{metric.label}</div>
            </div>
          ))}
        </div>
      </div>

      {!submitted ? (
        <div style={{
          background: '#fff', border: '2px solid #2563EB',
          borderRadius: 16, padding: 22,
        }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700 }}>
            {lang === 'fr'
              ? 'Accès prioritaire au pilote SKEMA — Septembre 2026'
              : 'Priority access to SKEMA pilot — September 2026'}
          </h3>
          <p style={{ margin: '0 0 16px', fontSize: 12, color: '#6B7280' }}>
            {lang === 'fr'
              ? 'Rejoignez les premiers professeurs à piloter Kapsul. Déploiement en 1 semaine.'
              : 'Join the first professors to pilot Kapsul. Deployed in 1 week.'}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { val: name, set: setName, ph: lang === 'fr' ? 'Votre nom' : 'Your name', req: false },
              { val: email, set: setEmail, ph: lang === 'fr' ? 'Email institutionnel *' : 'Institutional email *', req: true },
              { val: institution, set: setInstitution, ph: lang === 'fr' ? 'Votre institution (SKEMA, HEC...)' : 'Your institution (SKEMA, HEC...)', req: false },
            ].map((f, i) => (
              <input
                key={i}
                value={f.val}
                onChange={e => f.set(e.target.value)}
                placeholder={f.ph}
                style={{
                  padding: '11px 14px',
                  border: `1px solid ${f.req && !f.val && email ? '#EF4444' : '#E5E7EB'}`,
                  borderRadius: 10, fontSize: 13,
                  fontFamily: 'inherit', outline: 'none',
                  width: '100%', boxSizing: 'border-box',
                }}
              />
            ))}
            <button
              onClick={handleSubmit}
              disabled={!email.trim() || loading}
              style={{
                padding: '13px',
                background: email.trim() && !loading ? '#2563EB' : '#E5E7EB',
                color: email.trim() && !loading ? '#fff' : '#9CA3AF',
                border: 'none', borderRadius: 10,
                fontSize: 14, fontWeight: 700,
                cursor: email.trim() && !loading ? 'pointer' : 'default',
                fontFamily: 'inherit', transition: 'all 0.2s',
              }}>
              {loading
                ? (lang === 'fr' ? 'Envoi...' : 'Sending...')
                : (lang === 'fr'
                    ? 'Demander l\'accès pilote →'
                    : 'Request pilot access →')}
            </button>
          </div>
          <p style={{
            margin: '10px 0 0', fontSize: 10,
            color: '#9CA3AF', textAlign: 'center',
          }}>
            {lang === 'fr'
              ? '🔒 Données stockées en Europe · RGPD compliant · Aucun spam'
              : '🔒 Data stored in Europe · GDPR compliant · No spam'}
          </p>
        </div>
      ) : (
        <div style={{
          padding: 24, textAlign: 'center',
          background: 'linear-gradient(135deg, #F0FDF4, #ECFDF5)',
          border: '1px solid #BBF7D0', borderRadius: 16,
        }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>✅</div>
          <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700 }}>
            {lang === 'fr' ? 'Vous êtes sur la liste !' : 'You\'re on the list!'}
          </h3>
          <p style={{ margin: 0, fontSize: 13, color: '#6B7280' }}>
            {lang === 'fr'
              ? 'Nous vous contacterons pour le pilote de septembre 2026.'
              : 'We\'ll reach out for the September 2026 pilot.'}
          </p>
        </div>
      )}

      <button
        onClick={onBack}
        style={{
          background: 'none', border: 'none',
          color: '#94A3B8', fontSize: 12, cursor: 'pointer',
          fontFamily: 'inherit', textAlign: 'center',
          padding: '4px 0',
        }}>
        {lang === 'fr' ? '← Refaire le diagnostic' : '← Redo the diagnostic'}
      </button>
    </div>
  );
}

// ── Professor Survey ──────────────────────────────────────────
const SURVEY_PAGE1 = {
  fr: [
    { id: 'ai_usage', q: "Savez-vous quels outils IA vos étudiants utilisent aujourd'hui ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
    { id: 'questions', q: "Connaissez-vous les questions que vos étudiants posent à l'IA sur votre cours ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
    { id: 'struggles', q: "Savez-vous quels concepts vos étudiants comprennent le moins bien ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
    { id: 'data_exposure', q: "Savez-vous si les données de votre cours sont exposées à des serveurs non-européens ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
  ],
  en: [
    { id: 'ai_usage', q: "Do you know which AI tools your students use today?", options: ["Yes, exactly", "Partially", "No idea"] },
    { id: 'questions', q: "Do you know what questions your students ask AI about your course?", options: ["Yes, exactly", "Partially", "No idea"] },
    { id: 'struggles', q: "Do you know which concepts your students understand least?", options: ["Yes, exactly", "Partially", "No idea"] },
    { id: 'data_exposure', q: "Do you know if your course data is exposed to non-European servers?", options: ["Yes, exactly", "Partially", "No idea"] },
  ],
};

const SURVEY_PAGE2 = {
  fr: [
    { id: 'fail_exam', q: "Un étudiant échoue à un examen malgré une présence régulière en cours", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
    { id: 'no_data', q: "Vous manquez de données sur les difficultés réelles de vos étudiants avant l'examen", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
    { id: 'chatgpt', q: "Des étudiants utilisent ChatGPT pour votre cours sans que vous le sachiez", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
    { id: 'wish_data', q: "Vous souhaiteriez avoir des données pédagogiques exploitables avant le prochain cours", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
  ],
  en: [
    { id: 'fail_exam', q: "A student fails an exam despite attending all classes", options: ["Never", "Sometimes", "Often", "Very often"] },
    { id: 'no_data', q: "You lack data on students' real difficulties before the exam", options: ["Never", "Sometimes", "Often", "Very often"] },
    { id: 'chatgpt', q: "Students use ChatGPT for your course without you knowing", options: ["Never", "Sometimes", "Often", "Very often"] },
    { id: 'wish_data', q: "You wish you had actionable learning data before the next class", options: ["Never", "Sometimes", "Often", "Very often"] },
  ],
};

const ProfessorSurvey = ({ lang }) => {
  const [page, setPage] = useState(1);
  const [answers1, setAnswers1] = useState({});
  const [answers2, setAnswers2] = useState({});
  const [score, setScore] = useState(null);
  const [showResults, setShowResults] = useState(false);

  const questions1 = SURVEY_PAGE1[lang];
  const questions2 = SURVEY_PAGE2[lang];

  const calcScore = (answers) => {
    const vals = Object.values(answers);
    const scoreMap = { 0: 100, 1: 50, 2: 0 };
    const total = vals.reduce((s, v) => s + (scoreMap[v] ?? 0), 0);
    return Math.round(total / vals.length);
  };

  const goToPage2 = () => {
    if (Object.keys(answers1).length < questions1.length) return;
    const s = calcScore(answers1);
    setScore(s);
    setPage(2);
  };

  const finish = () => {
    setShowResults(true);
  };

  const scoreColor = score !== null
    ? score >= 70 ? C.green : score >= 40 ? C.orange : '#EF4444'
    : C.blue;

  const scoreLabel = score !== null
    ? score >= 70
      ? (lang === 'fr' ? 'Bonne visibilité' : 'Good visibility')
      : score >= 40
        ? (lang === 'fr' ? 'Visibilité partielle' : 'Partial visibility')
        : (lang === 'fr' ? 'Visibilité insuffisante' : 'Low visibility')
    : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {!showResults && (
      <>
      {/* Page indicator */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {[1, 2].map(p => (
          <div key={p} style={{
            height: 4, flex: 1, borderRadius: 2,
            background: p <= page ? C.blue : C.border,
            transition: 'background 0.3s',
          }} />
        ))}
        <span style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>
          {page}/2
        </span>
      </div>

      {page === 1 && (
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700, color: C.text }}>
            {lang === 'fr' ? 'Diagnostic : votre visibilité' : 'Diagnostic: your visibility'}
          </h3>
          <p style={{ margin: '0 0 20px', fontSize: 13, color: C.muted }}>
            {lang === 'fr'
              ? 'Répondez honnêtement — il n\'y a pas de bonnes ou mauvaises réponses.'
              : 'Answer honestly — there are no right or wrong answers.'}
          </p>
          {questions1.map((q, qi) => (
            <div key={q.id} style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 12, padding: 16, marginBottom: 12,
            }}>
              <p style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600, color: C.text }}>
                {qi + 1}. {q.q}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {q.options.map((opt, oi) => (
                  <button key={oi} onClick={() => setAnswers1(prev => ({ ...prev, [q.id]: oi }))}
                    style={{
                      padding: '8px 16px', border: `2px solid ${answers1[q.id] === oi ? C.blue : C.border}`,
                      borderRadius: 8, background: answers1[q.id] === oi ? C.blueBg : C.white,
                      color: answers1[q.id] === oi ? C.blue : C.text,
                      fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                      transition: 'all 0.15s',
                    }}>{opt}</button>
                ))}
              </div>
            </div>
          ))}
          <button
            onClick={goToPage2}
            disabled={Object.keys(answers1).length < questions1.length}
            style={{
              width: '100%', padding: '14px', border: 'none', borderRadius: 12,
              background: Object.keys(answers1).length < questions1.length ? C.border : C.blue,
              color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit', transition: 'all 0.2s',
            }}>
            {lang === 'fr' ? 'Voir mon score →' : 'See my score →'}
          </button>
        </div>
      )}

      {page === 2 && (
        <div>
          {/* Score reveal */}
          <div style={{
            background: C.white, border: `2px solid ${scoreColor}20`,
            borderRadius: 16, padding: 20, marginBottom: 20, textAlign: 'center',
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: '0.06em',
              textTransform: 'uppercase', marginBottom: 8 }}>
              {lang === 'fr' ? 'VOTRE SCORE DE VISIBILITÉ' : 'YOUR VISIBILITY SCORE'}
            </div>
            <div style={{ fontSize: 56, fontWeight: 800, color: scoreColor, lineHeight: 1 }}>
              {score}%
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: scoreColor, marginTop: 4 }}>
              {scoreLabel}
            </div>
            <p style={{ margin: '12px 0 0', fontSize: 13, color: C.muted }}>
              {score < 50
                ? (lang === 'fr'
                    ? 'Vos étudiants utilisent l\'IA sans que vous ayez de visibilité. Kapsul résout exactement ce problème.'
                    : 'Your students use AI without your visibility. Kapsul solves exactly this.')
                : (lang === 'fr'
                    ? 'Vous avez une visibilité partielle. Kapsul peut vous donner une vue complète en temps réel.'
                    : 'You have partial visibility. Kapsul can give you a complete real-time view.')}
            </p>
          </div>

          {/* Page 2 questions */}
          <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>
            {lang === 'fr' ? 'Cela vous arrive-t-il ?' : 'Does this happen to you?'}
          </h3>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: C.muted }}>
            {lang === 'fr' ? 'Fréquence de ces situations dans votre cours' : 'Frequency of these situations in your course'}
          </p>
          {questions2.map((q, qi) => (
            <div key={q.id} style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 12, padding: 16, marginBottom: 12,
            }}>
              <p style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600, color: C.text }}>
                {qi + 1}. {q.q}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {q.options.map((opt, oi) => {
                  const isHigh = oi >= 2;
                  const isSelected = answers2[q.id] === oi;
                  return (
                    <button key={oi}
                      onClick={() => setAnswers2(prev => ({ ...prev, [q.id]: oi }))}
                      style={{
                        padding: '8px 14px',
                        border: `2px solid ${isSelected ? (isHigh ? '#EF4444' : C.blue) : C.border}`,
                        borderRadius: 8,
                        background: isSelected ? (isHigh ? '#FEF2F2' : C.blueBg) : C.white,
                        color: isSelected ? (isHigh ? '#EF4444' : C.blue) : C.text,
                        fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                        transition: 'all 0.15s',
                      }}>{opt}</button>
                  );
                })}
              </div>
            </div>
          ))}
          <button
            onClick={finish}
            disabled={Object.keys(answers2).length < questions2.length}
            style={{
              width: '100%', padding: '14px', border: 'none', borderRadius: 12,
              background: Object.keys(answers2).length < questions2.length ? C.border : C.blue,
              color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit',
            }}>
            {lang === 'fr' ? 'Voir comment Kapsul résout ceci →' : 'See how Kapsul solves this →'}
          </button>
        </div>
      )}
      </>
      )}

      {showResults && (
        <ProfessorResultScreen
          lang={lang}
          score={score}
          surveyAnswers={{ page1: answers1, page2: answers2 }}
          onBack={() => setShowResults(false)}
        />
      )}
    </div>
  );
};

// ── Email Capture ─────────────────────────────────────────────
const EmailCapture = ({ lang, role, score, surveyData }) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await campaignFetch('/campaign/lead', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim() || null,
          institution: institution.trim() || null,
          role,
          language: lang,
          ...(role === 'professor' && score != null
            ? { page1_score: score, page2_answers: surveyData }
            : {}),
        }),
      });
      setSubmitted(true);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div style={{
        background: C.greenBg, border: `1px solid ${C.green}30`,
        borderRadius: 16, padding: 24, textAlign: 'center',
      }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
        <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: C.text }}>
          {lang === 'fr' ? 'Vous êtes sur la liste !' : 'You\'re on the list!'}
        </h3>
        <p style={{ margin: 0, fontSize: 13, color: C.muted }}>
          {lang === 'fr'
            ? 'Nous vous contacterons dès que le pilote SKEMA sera ouvert. Merci !'
            : 'We\'ll reach out as soon as the SKEMA pilot opens. Thank you!'}
        </p>
      </div>
    );
  }

  return (
    <div style={{
      background: C.white, border: `2px solid ${C.blue}`,
      borderRadius: 16, padding: 24,
    }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700, color: C.text }}>
        {lang === 'fr' ? 'Accès anticipé — Pilote SKEMA' : 'Early Access — SKEMA Pilot'}
      </h3>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: C.muted }}>
        {lang === 'fr'
          ? 'Rejoignez les 100 premiers utilisateurs du pilote de septembre 2026.'
          : 'Join the first 100 users of the September 2026 pilot.'}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[
          { key: name, setter: setName, ph: lang === 'fr' ? 'Votre nom' : 'Your name' },
          { key: email, setter: setEmail, ph: lang === 'fr' ? 'Votre email institutionnel' : 'Your institutional email' },
          { key: institution, setter: setInstitution, ph: lang === 'fr' ? 'Votre institution (ex: SKEMA, HEC...)' : 'Your institution (e.g. SKEMA, HEC...)' },
        ].map((f, i) => (
          <input key={i}
            value={f.key}
            onChange={e => f.setter(e.target.value)}
            placeholder={f.ph}
            style={{
              padding: '12px 14px', border: `1px solid ${C.border}`, borderRadius: 10,
              fontSize: 14, fontFamily: 'inherit', outline: 'none',
            }}
          />
        ))}
        <button onClick={handleSubmit} disabled={!email.trim() || loading}
          style={{
            padding: '14px', border: 'none', borderRadius: 12,
            background: email.trim() ? C.blue : C.border,
            color: '#fff', fontSize: 15, fontWeight: 700,
            cursor: email.trim() ? 'pointer' : 'default', fontFamily: 'inherit',
          }}>
          {loading
            ? (lang === 'fr' ? 'Envoi...' : 'Sending...')
            : (lang === 'fr' ? 'Demander l\'accès anticipé →' : 'Request early access →')}
        </button>
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 11, color: C.muted, textAlign: 'center' }}>
        {lang === 'fr'
          ? 'Aucun spam. Données stockées en Europe. RGPD compliant.'
          : 'No spam. Data stored in Europe. GDPR compliant.'}
      </p>
    </div>
  );
};

function FoundersSection({ lang }) {
  return (
    <div style={{
      maxWidth: 860, margin: '0 auto',
      padding: '0 24px 64px',
    }}>

      <div style={{
        display: 'flex', alignItems: 'center', gap: 16,
        marginBottom: 40,
      }}>
        <div style={{ flex: 1, height: 1, background: 'rgba(226,232,240,0.6)' }} />
        <span style={{
          fontSize: 11, fontWeight: 700, color: '#94A3B8',
          letterSpacing: '0.1em', textTransform: 'uppercase',
        }}>
          {lang === 'fr' ? 'L\'équipe fondatrice' : 'The founding team'}
        </span>
        <div style={{ flex: 1, height: 1, background: 'rgba(226,232,240,0.6)' }} />
      </div>

      <div style={{ textAlign: 'center', marginBottom: 36 }}>
        <h2 style={{
          margin: '0 0 12px',
          fontSize: 'clamp(24px, 3vw, 32px)',
          fontWeight: 800, letterSpacing: '-0.02em',
          color: '#111827',
        }}>
          {lang === 'fr'
            ? 'Construit par deux étudiants SKEMA'
            : 'Built by two SKEMA students'}
        </h2>
        <p style={{
          margin: 0, fontSize: 15, color: '#64748B',
          lineHeight: 1.7, maxWidth: 520,
          marginLeft: 'auto', marginRight: 'auto',
        }}>
          {lang === 'fr'
            ? 'Pas depuis un bureau. Depuis les mêmes amphis, les mêmes examens, les mêmes frustrations que vous.'
            : 'Not from a boardroom. From the same lecture halls, the same exams, the same frustrations as you.'}
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: 20,
      }}>

        <div style={{
          background: 'rgba(255,255,255,0.8)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(226,232,240,0.8)',
          borderRadius: 20, padding: 28,
          transition: 'all 0.2s',
        }}>
          <img
            src="/founder-suvijay.png"
            alt="Suvijay"
            style={{
              width: 52, height: 52, borderRadius: 16,
              objectFit: 'cover', marginBottom: 16,
              boxShadow: '0 4px 12px rgba(37,99,235,0.25)',
            }}
          />

          <div style={{ marginBottom: 12 }}>
            <div style={{
              fontSize: 18, fontWeight: 800,
              color: '#111827', marginBottom: 4,
              letterSpacing: '-0.01em',
            }}>
              Suvijay
            </div>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              flexWrap: 'wrap',
            }}>
              <span style={{
                fontSize: 11, fontWeight: 700,
                color: '#2563EB', background: '#EFF6FF',
                padding: '3px 8px', borderRadius: 6,
              }}>
                SKEMA Paris
              </span>
              <span style={{
                fontSize: 11, fontWeight: 600,
                color: '#94A3B8',
              }}>
                MSc Entrepreneurship and Innovation
              </span>
            </div>
          </div>

          <p style={{
            margin: '0 0 16px', fontSize: 13,
            color: '#374151', lineHeight: 1.7,
          }}>
            {lang === 'fr'
              ? 'Étudiant à SKEMA Paris en MS Entrepreneuriat & Innovation, j\'ai construit Kapsul de A à Z — le pipeline RAG, les modes pédagogiques, toute la plateforme. Avant Kapsul, j\'étais Software Intern chez LTIMindtree (solutions IA générative pour Lloyd\'s Bank) et Technical Lead chez Google Developer Student Clubs. Je dirige aussi Cut The Chaos. J\'ai construit Kapsul parce que j\'ai vécu ce problème chaque semestre.'
              : 'I\'m a student at SKEMA Paris in MS Entrepreneurship & Innovation. I built Kapsul from scratch — the RAG pipeline, the learning modes, the full platform. Before Kapsul, I was a Software Intern at LTIMindtree building generative AI solutions for Lloyd\'s Bank, and Technical Lead at Google Developer Student Clubs. I also run Cut The Chaos. I built Kapsul because I lived the problem every semester.'}
          </p>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['MS Entrepreneuriat', 'LTIMindtree · AI', 'Google DSC', 'Full-Stack · RAG'].map(tag => (
              <span key={tag} style={{
                fontSize: 11, fontWeight: 600,
                color: '#475569', background: '#F1F5F9',
                padding: '4px 9px', borderRadius: 6,
              }}>{tag}</span>
            ))}
          </div>

          <a
            href="https://www.linkedin.com/in/suvijay-mahendru-a96932230/"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              marginTop: 16, fontSize: 12, fontWeight: 700,
              color: '#2563EB', textDecoration: 'none',
            }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="#2563EB">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
            </svg>
            LinkedIn →
          </a>
        </div>

        <div style={{
          background: 'rgba(255,255,255,0.8)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(226,232,240,0.8)',
          borderRadius: 20, padding: 28,
          transition: 'all 0.2s',
        }}>
          <img
            src="/founder-victor.png"
            alt="Victor Haquin"
            style={{
              width: 52, height: 52, borderRadius: 16,
              objectFit: 'cover', marginBottom: 16,
              boxShadow: '0 4px 12px rgba(124,58,237,0.25)',
            }}
          />

          <div style={{ marginBottom: 12 }}>
            <div style={{
              fontSize: 18, fontWeight: 800,
              color: '#111827', marginBottom: 4,
              letterSpacing: '-0.01em',
            }}>
              Victor Haquin
            </div>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              flexWrap: 'wrap',
            }}>
              <span style={{
                fontSize: 11, fontWeight: 700,
                color: '#7C3AED', background: '#FAF5FF',
                padding: '3px 8px', borderRadius: 6,
              }}>
                SKEMA Lille
              </span>
              <span style={{
                fontSize: 11, fontWeight: 600,
                color: '#94A3B8',
              }}>
                PGE · Track ECA
              </span>
            </div>
          </div>

          <p style={{
            margin: '0 0 16px', fontSize: 13,
            color: '#374151', lineHeight: 1.7,
          }}>
            {lang === 'fr'
              ? 'Étudiant à SKEMA Lille en PGE Track Expertise Comptable et Audit, j\'ai conçu l\'expérience utilisateur et la vision produit de Kapsul. Passé par la Prépa HEC (mathématiques approfondies, géopolitique), incubé chez EuraTechnologies — Top 30 hub d\'innovation européen — et auteur publié. J\'ai rejoint Kapsul parce que j\'ai vu à quel point l\'expérience étudiante avec l\'IA était vraiment cassée.'
              : 'I\'m a student at SKEMA Lille in PGE Track Accounting & Audit. I designed the experience and product vision for Kapsul. I came through HEC preparatory classes in advanced mathematics and geopolitics, was incubated at EuraTechnologies — Europe\'s Top 30 innovation hub — and I\'m also a published author. I joined Kapsul because I saw how broken the student experience with AI really was.'}
          </p>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['PGE · Track ECA', 'EuraTechnologies', 'Prépa HEC', 'Product · UX'].map(tag => (
              <span key={tag} style={{
                fontSize: 11, fontWeight: 600,
                color: '#475569', background: '#F1F5F9',
                padding: '4px 9px', borderRadius: 6,
              }}>{tag}</span>
            ))}
          </div>

          <a
            href="https://www.linkedin.com/in/victor-haquin-hv2/"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              marginTop: 16, fontSize: 12, fontWeight: 700,
              color: '#7C3AED', textDecoration: 'none',
            }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="#7C3AED">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
            </svg>
            LinkedIn →
          </a>
        </div>
      </div>

      <div style={{
        marginTop: 32, padding: '20px 28px',
        background: 'rgba(255,255,255,0.6)',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(226,232,240,0.6)',
        borderRadius: 16, textAlign: 'center',
      }}>
        <p style={{
          margin: 0, fontSize: 14,
          color: '#374151', lineHeight: 1.7,
          fontStyle: 'italic',
        }}>
          {lang === 'fr'
            ? '"Nous n\'avons pas construit Kapsul dans un incubateur. Nous l\'avons construit dans les mêmes amphis que vous, avec les mêmes frustrations que vous."'
            : '"We didn\'t build Kapsul in an incubator. We built it in the same lecture halls as you, with the same frustrations as you."'}
        </p>
        <div style={{
          marginTop: 10, fontSize: 12,
          fontWeight: 700, color: '#94A3B8',
        }}>
          — Suvijay & Victor, SKEMA · Paris & Lille
        </div>
      </div>
    </div>
  );
}

// ── Main Campaign Page ────────────────────────────────────────
export default function CampaignPage() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [lang, setLang] = useState('fr');
  const [tab, setTab] = useState('student');
  const { track, sessionId } = useEventTracker(lang);
  const [messageCount, setMessageCount] = useState(0);
  const [studentCourseId, setStudentCourseId] = useState('strategy');
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackName, setFeedbackName] = useState('');
  const [feedbackSchool, setFeedbackSchool] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  useEffect(() => {
    track('page_visit', { referrer: document.referrer, tab: 'student' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const browserLang = navigator.language?.toLowerCase();
    if (browserLang && !browserLang.startsWith('fr')) setLang('en');
  }, []);

  useEffect(() => {
    if (messageCount >= DEMO_MESSAGE_LIMIT) {
      const timer = setTimeout(() => setShowFeedbackModal(true), 800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [messageCount]);

  const T = {
    hero: {
      badge: { fr: 'SKEMA Business School · Paris · Lille', en: 'SKEMA Business School · Paris · Lille' },
      title1: { fr: 'Sovereign Academic', en: 'Sovereign Academic' },
      title2: { fr: 'AI', en: 'AI' },
      sub: {
        fr: 'Kapsul connecte vos cours, vos étudiants et vos professeurs dans une seule plateforme — souveraine, pédagogique, mesurable.',
        en: 'Kapsul connects your courses, students, and professors in one platform — sovereign, pedagogical, measurable.',
      },
    },
    roles: {
      student: {
        title: { fr: 'Je suis étudiant', en: 'I am a student' },
        sub: { fr: 'Apprendre, réviser, progresser', en: 'Learn, revise, progress' },
      },
      professor: {
        title: { fr: 'Je suis professeur', en: 'I am a professor' },
        sub: { fr: 'Préparer, publier, mesurer', en: 'Prepare, publish, measure' },
      },
    },
  };

  return (
    <div style={{
      minHeight: '100vh',
      fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif",
      color: '#1E293B',
      overflowX: 'hidden',
    }}>

      <div style={{
        position: 'fixed', inset: 0, zIndex: 0,
        background: 'linear-gradient(135deg, #FAF7FF 0%, #F0F4FF 30%, #FFF5F0 60%, #F0F9FF 100%)',
        pointerEvents: 'none',
      }}>
        <div style={{
          position: 'absolute', top: -200, left: -200,
          width: 600, height: 600, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)',
        }} />
        <div style={{
          position: 'absolute', top: 100, right: -100,
          width: 500, height: 500, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(249,115,22,0.10) 0%, transparent 70%)',
        }} />
        <div style={{
          position: 'absolute', bottom: 0, left: '30%',
          width: 400, height: 400, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(6,182,212,0.08) 0%, transparent 70%)',
        }} />
      </div>

      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(255,255,255,0.75)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(226,232,240,0.6)',
        padding: '0 40px', height: 60,
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 50%, #F97316 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 900, fontSize: 18,
            letterSpacing: '-0.02em',
            boxShadow: '0 4px 12px rgba(37,99,235,0.3)',
          }}>K</div>
          <span style={{
            fontWeight: 800, fontSize: 20,
            letterSpacing: '-0.03em', color: '#111827',
          }}>Kapsul</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <LangToggle lang={lang} setLang={setLang} />
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: '#F0FDF4', border: '1px solid #BBF7D0',
            borderRadius: 20, padding: '5px 12px',
            fontSize: 12, fontWeight: 700, color: '#15803D',
          }}>
            <span style={{
              width: 6, height: 6, borderRadius: '50%',
              background: '#22C55E',
            }} />
            SecNumCloud
          </div>
        </div>
      </nav>

      <div style={{ position: 'relative', zIndex: 1 }}>

        {tab === 'student' && (
        <div style={{
          maxWidth: 1200, margin: '0 auto',
          padding: '24px 24px 48px',
        }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <h2 style={{
              margin: '0 0 12px',
              fontSize: 'clamp(28px, 4vw, 40px)',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: '#111827',
            }}>
              {lang === 'fr'
                ? <>Essayez Kapsul sur un <span style={{ color: '#F97316' }}>vrai cours</span></>
                : <>Try Kapsul on a <span style={{ color: '#F97316' }}>real course</span></>}
            </h2>
            <p style={{
              margin: 0, fontSize: 16, color: '#64748B',
              lineHeight: 1.7, maxWidth: 580,
              marginLeft: 'auto', marginRight: 'auto',
            }}>
              {lang === 'fr'
                ? 'Regardez la démo, donnez votre avis, puis essayez Kapsul sur un vrai cours.'
                : 'Watch the demo, leave feedback, then try Kapsul on a real course.'}
            </p>
          </div>

          <DemoVideoHero
            lang={lang}
            courseId={studentCourseId}
            track={track}
          />

          <div style={{
            background: 'rgba(255,255,255,0.7)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(226,232,240,0.7)',
            borderRadius: 24,
            padding: 4,
            boxShadow: '0 8px 40px rgba(15,23,42,0.08)',
          }}>
            <DemoChat
              lang={lang}
              isMobile={isMobile}
              track={track}
              sessionId={sessionId}
              messageCount={messageCount}
              onMessageSent={() => setMessageCount(prev => prev + 1)}
              onCourseChange={setStudentCourseId}
            />
          </div>
        </div>
        )}

        <div style={{
          maxWidth: 960, margin: '0 auto',
          padding: tab === 'student' ? '40px 24px 60px' : '80px 24px 60px',
          textAlign: 'center',
        }}>

          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'rgba(255,255,255,0.8)',
            border: '1px solid rgba(226,232,240,0.8)',
            borderRadius: 20, padding: '6px 16px',
            marginBottom: 28,
            fontSize: 12, fontWeight: 700, color: '#475569',
            backdropFilter: 'blur(8px)',
          }}>
            <span style={{
              width: 6, height: 6, borderRadius: '50%',
              background: '#2563EB',
            }} />
            {T.hero.badge[lang]}
          </div>

          <h1 style={{
            margin: '0 0 20px',
            fontSize: 'clamp(40px, 6vw, 72px)',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            lineHeight: 1.05,
            color: '#111827',
          }}>
            {T.hero.title1[lang]}{' '}
            <span style={{
              background: 'linear-gradient(135deg, #2563EB, #06B6D4, #F97316)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              {T.hero.title2[lang]}
            </span>
          </h1>

          <p style={{
            margin: '0 0 36px', fontSize: 18, color: '#64748B',
            lineHeight: 1.7, maxWidth: 600,
            marginLeft: 'auto', marginRight: 'auto',
          }}>
            {T.hero.sub[lang]}
          </p>

          <div style={{
            display: 'flex', justifyContent: 'center',
            gap: 10, flexWrap: 'wrap', marginBottom: 52,
          }}>
            {[
              { icon: '🇫🇷', label: 'Mistral AI' },
              { icon: '🔒', label: 'RGPD' },
              { icon: '☁️', label: 'OVHcloud' },
              { icon: '🎓', label: 'SKEMA' },
            ].map(item => (
              <div key={item.label} style={{
                display: 'flex', alignItems: 'center', gap: 7,
                background: 'rgba(255,255,255,0.8)',
                border: '1px solid rgba(226,232,240,0.8)',
                borderRadius: 20, padding: '7px 14px',
                fontSize: 13, fontWeight: 600, color: '#374151',
                backdropFilter: 'blur(8px)',
              }}>
                <span style={{ fontSize: 14 }}>{item.icon}</span>
                {item.label}
              </div>
            ))}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 16, maxWidth: 600,
            margin: '0 auto',
          }}>
            {[
              {
                id: 'student',
                icon: '🎓',
                iconBg: '#EFF6FF',
              },
              {
                id: 'professor',
                icon: '💬',
                iconBg: '#F8FAFC',
                arrow: true,
              },
            ].map(role => {
              const isActive = tab === role.id;
              return (
                <button
                  key={role.id}
                  onClick={() => {
                    setTab(role.id);
                    track('tab_switched', { tab: role.id });
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    padding: '18px 20px',
                    background: isActive
                      ? 'rgba(255,255,255,0.95)'
                      : 'rgba(255,255,255,0.6)',
                    border: isActive
                      ? '2px solid #2563EB'
                      : '2px solid rgba(226,232,240,0.7)',
                    borderRadius: 16,
                    cursor: 'pointer', fontFamily: 'inherit',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    boxShadow: isActive
                      ? '0 4px 20px rgba(37,99,235,0.12)'
                      : 'none',
                  }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 12,
                    background: isActive ? '#EFF6FF' : role.iconBg,
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: 18,
                    flexShrink: 0,
                  }}>
                    {role.icon}
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{
                      fontSize: 15, fontWeight: 700,
                      color: isActive ? '#2563EB' : '#1E293B',
                      marginBottom: 2,
                    }}>
                      {T.roles[role.id].title[lang]}
                    </div>
                    <div style={{
                      fontSize: 12, color: '#94A3B8', fontWeight: 500,
                    }}>
                      {T.roles[role.id].sub[lang]}
                    </div>
                  </div>
                  {role.arrow && (
                    <span style={{ color: '#CBD5E1', fontSize: 16 }}>→</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {tab !== 'student' && (
        <div style={{
          maxWidth: 1200, margin: '0 auto',
          padding: '0 24px 80px',
        }}>

          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <h2 style={{
              margin: '0 0 12px',
              fontSize: 'clamp(28px, 4vw, 40px)',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: '#111827',
            }}>
              {lang === 'fr'
                ? <>Avez-vous le <span style={{ color: '#2563EB' }}>contrôle</span> sur l'IA ?</>
                : <>Do you have <span style={{ color: '#2563EB' }}>control</span> over AI?</>}
            </h2>
            <p style={{
              margin: 0, fontSize: 16, color: '#64748B',
              lineHeight: 1.7, maxWidth: 580,
              marginLeft: 'auto', marginRight: 'auto',
            }}>
              {lang === 'fr'
                ? '4 questions pour mesurer votre visibilité réelle sur l\'usage de l\'IA par vos étudiants.'
                : '4 questions to measure your real visibility into your students\' AI usage.'}
            </p>
          </div>

          <div style={{
            background: 'rgba(255,255,255,0.7)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(226,232,240,0.7)',
            borderRadius: 24,
            padding: 4,
            boxShadow: '0 8px 40px rgba(15,23,42,0.08)',
          }}>
            <div style={{ padding: 20 }}>
              <ProfessorSurvey lang={lang} />
            </div>
          </div>
        </div>
        )}

        <FoundersSection lang={lang} />

        <div style={{
          borderTop: '1px solid rgba(226,232,240,0.6)',
          padding: '28px 40px',
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(255,255,255,0.5)',
          backdropFilter: 'blur(10px)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 28, height: 28, borderRadius: 8,
              background: 'linear-gradient(135deg,#2563EB,#06B6D4)',
              display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: '#fff',
              fontWeight: 900, fontSize: 14,
            }}>K</div>
            <span style={{
              fontWeight: 700, fontSize: 16,
              color: '#111827', letterSpacing: '-0.01em',
            }}>Kapsul</span>
          </div>
          <p style={{
            margin: 0, fontSize: 12, color: '#94A3B8',
          }}>
            © 2026 Kapsul ·{' '}
            <a href="mailto:contact@kapsul.ai"
              style={{ color: '#2563EB', textDecoration: 'none' }}>
              contact@kapsul.ai
            </a>
          </p>
        </div>
      </div>

      {showFeedbackModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(15,23,42,0.6)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'fadeIn 0.3s ease forwards',
        }}>
          <div style={{
            background: '#fff', borderRadius: 24, padding: 32,
            maxWidth: 480, width: 'calc(100% - 48px)',
            boxShadow: '0 24px 60px rgba(15,23,42,0.25)',
            border: '1px solid rgba(226,232,240,0.8)',
            animation: 'kgmFadeUp 0.35s ease forwards',
            position: 'relative',
          }}>

            {feedbackSubmitted && (
              <button
                type="button"
                onClick={() => setShowFeedbackModal(false)}
                style={{
                  position: 'absolute', top: 16, right: 16,
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: '#9CA3AF', fontSize: 20, lineHeight: 1,
                }}
              >×</button>
            )}

            {!feedbackSubmitted ? (
              <>
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>✨</div>
                  <h3 style={{ fontSize: 20, fontWeight: 700, color: '#111827', margin: '0 0 6px' }}>
                    {lang === 'fr' ? 'Votre expérience avec Kapsul' : 'Your experience with Kapsul'}
                  </h3>
                  <p style={{ fontSize: 14, color: '#6B7280', margin: 0 }}>
                    {lang === 'fr'
                      ? 'Vous avez utilisé vos 5 messages gratuits. Aidez-nous à nous améliorer — 60 secondes.'
                      : "You've used your 5 free messages. Help us improve — takes 60 seconds."}
                  </p>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
                    {lang === 'fr' ? 'Note globale' : 'Overall rating'}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFeedbackRating(star)}
                        style={{
                          background: 'none', border: 'none', cursor: 'pointer',
                          fontSize: 28, padding: 0,
                          color: star <= feedbackRating ? '#F59E0B' : '#D1D5DB',
                          transition: 'color 0.15s, transform 0.15s',
                          transform: star <= feedbackRating ? 'scale(1.1)' : 'scale(1)',
                        }}
                      >★</button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
                      {lang === 'fr' ? 'Prénom (optionnel)' : 'First name (optional)'}
                    </div>
                    <input
                      value={feedbackName}
                      onChange={e => setFeedbackName(e.target.value)}
                      placeholder="Marie"
                      style={{
                        width: '100%', padding: '10px 12px', border: '1px solid #E5E7EB',
                        borderRadius: 8, fontFamily: 'inherit', fontSize: 13,
                        outline: 'none', boxSizing: 'border-box',
                        transition: 'border-color 0.15s',
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
                      {lang === 'fr' ? 'École / Université' : 'School / University'}
                    </div>
                    <input
                      value={feedbackSchool}
                      onChange={e => setFeedbackSchool(e.target.value)}
                      placeholder="SKEMA, HEC, Sorbonne…"
                      style={{
                        width: '100%', padding: '10px 12px', border: '1px solid #E5E7EB',
                        borderRadius: 8, fontFamily: 'inherit', fontSize: 13,
                        outline: 'none', boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
                    {lang === 'fr' ? 'Votre retour *' : 'Your feedback *'}
                  </div>
                  <textarea
                    value={feedbackText}
                    onChange={e => setFeedbackText(e.target.value)}
                    placeholder={lang === 'fr'
                      ? 'Qu\'avez-vous aimé ? Que pourrait-on améliorer ? Comment utiliseriez-vous Kapsul dans vos études ?'
                      : 'What did you like? What could be improved? How would you use Kapsul in your studies?'}
                    style={{
                      width: '100%', minHeight: 100, padding: '10px 12px',
                      border: '1px solid #E5E7EB', borderRadius: 8,
                      fontFamily: 'inherit', fontSize: 13, resize: 'none',
                      outline: 'none', boxSizing: 'border-box', lineHeight: 1.5,
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    if (!feedbackText.trim()) return;
                    try {
                      await campaignFetch('/campaign/feedback', {
                        method: 'POST',
                        body: JSON.stringify({
                          feedback: feedbackText.trim(),
                          rating: feedbackRating || null,
                          name: feedbackName.trim() || null,
                          school: feedbackSchool.trim() || null,
                          role: 'student',
                          course_used: studentCourseId,
                          language: lang,
                        }),
                      });
                    } catch (e) { /* silent */ }
                    track('feedback_submitted', {
                      rating: feedbackRating,
                      has_comment: feedbackText.trim().length > 0,
                      has_email: feedbackName.trim().length > 0,
                      source: 'modal',
                    });
                    setFeedbackSubmitted(true);
                  }}
                  style={{
                    width: '100%', padding: '13px 24px',
                    background: feedbackText.trim() ? 'linear-gradient(135deg, #2563EB, #0EA5E9)' : '#E5E7EB',
                    color: feedbackText.trim() ? '#fff' : '#9CA3AF',
                    border: 'none', borderRadius: 10,
                    fontWeight: 600, fontSize: 15, cursor: feedbackText.trim() ? 'pointer' : 'default',
                    fontFamily: 'inherit', transition: 'all 0.2s',
                  }}
                >
                  {lang === 'fr' ? 'Envoyer mon avis →' : 'Send my feedback →'}
                </button>

                <div style={{ textAlign: 'center', marginTop: 12 }}>
                  <button
                    type="button"
                    onClick={() => setShowFeedbackModal(false)}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: '#9CA3AF', fontSize: 13, fontFamily: 'inherit',
                    }}
                  >
                    {lang === 'fr' ? 'Passer pour l\'instant' : 'Skip for now'}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
                <h3 style={{ fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 8 }}>
                  {lang === 'fr' ? 'Merci !' : 'Thank you!'}
                </h3>
                <p style={{ fontSize: 14, color: '#6B7280', marginBottom: 24 }}>
                  {lang === 'fr'
                    ? 'Votre retour nous aide à construire la meilleure plateforme d\'apprentissage pour les étudiants.'
                    : 'Your feedback helps us build the best learning platform for students.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(false)}
                  style={{
                    padding: '12px 32px',
                    background: 'linear-gradient(135deg, #2563EB, #0EA5E9)',
                    color: '#fff', border: 'none', borderRadius: 10,
                    fontWeight: 600, fontSize: 14, cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {lang === 'fr' ? 'Continuer à explorer Kapsul' : 'Continue exploring Kapsul'}
                </button>
              </div>
            )}
          </div>
          <style>{`
            @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
            @keyframes kgmFadeUp {
              from { opacity: 0; transform: translateY(12px) }
              to { opacity: 1; transform: translateY(0) }
            }
          `}</style>
        </div>
      )}
    </div>
  );
}
