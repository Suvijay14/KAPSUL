import { useEffect, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { Card, Button } from '../primitives.jsx';
import { getAuthHeaders } from '../chat-mvp/api.js';
import { buildApiUrl } from '../api-base.js';

export function ProfessorClasses() {
  const { version, lang, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(buildApiUrl('/api/v1/admin/students'), { headers: getAuthHeaders() })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.detail || `HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setStudents(data.students || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setStudents([]);
          setError(err.message || 'Chargement impossible');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, var(--kp-off-white, #fefefe)',
  };

  return (
    <div className="kp-hub-pad" data-screen-label="Classes" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{t.myClasses}</h1>
          <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
            {fr ? 'Liste des apprenants inscrits' : 'Enrolled learners'}
          </p>
        </div>

        <Card k={k} isV2={isV2} style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{fr ? 'Mes apprenants' : 'My learners'}</div>
              <div style={{ fontSize: 12, color: k.textMuted }}>
                {fr ? 'Données issues du registre institutionnel' : 'Data from institutional roster'}
              </div>
            </div>
          </div>

          {loading && (
            <p style={{ margin: 0, fontSize: 13, color: k.textMuted, padding: '24px 0', textAlign: 'center' }}>
              {fr ? 'Chargement…' : 'Loading…'}
            </p>
          )}

          {!loading && error && (
            <p style={{ margin: 0, fontSize: 13, color: k.textMuted, padding: '24px 0', textAlign: 'center' }}>
              {fr
                ? `Aucun apprenant disponible (${error}).`
                : `No learners available (${error}).`}
            </p>
          )}

          {!loading && !error && students.length === 0 && (
            <div style={{ padding: '32px 16px', textAlign: 'center' }}>
              <div style={{
                width: 48, height: 48, borderRadius: 12, margin: '0 auto 12px',
                background: k.primarySoft, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
              >
                <Icons.Users size={20} style={{ color: k.primary }} />
              </div>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{fr ? 'Aucun apprenant inscrit' : 'No enrolled learners'}</p>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: k.textMuted }}>
                {fr
                  ? 'Les apprenants apparaîtront ici dès qu\'ils auront créé un compte étudiant.'
                  : 'Learners will appear here once they create a student account.'}
              </p>
            </div>
          )}

          {!loading && !error && students.length > 0 && (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 640 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${k.border}` }}>
                  {(fr ? ['Nom', 'Email', 'Institution', 'Sessions', 'Statut'] : ['Name', 'Email', 'Institution', 'Sessions', 'Status']).map((h) => (
                    <th key={h} style={{
                      padding: '7px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                      color: k.textFaint, textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap',
                    }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.id} style={{ borderBottom: `1px solid ${k.border}`, background: i % 2 ? (isV2 ? k.surfaceAlt : '#fafbfc') : 'transparent' }}>
                    <td style={{ padding: '10px', fontWeight: 600 }}>{s.full_name || s.email}</td>
                    <td style={{ padding: '10px', color: k.textMuted }}>{s.email}</td>
                    <td style={{ padding: '10px', color: k.textMuted }}>{s.institution || '—'}</td>
                    <td style={{ padding: '10px' }}>{s.session_count ?? '—'}</td>
                    <td style={{ padding: '10px', color: k.textMuted }}>{s.status || 'active'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
