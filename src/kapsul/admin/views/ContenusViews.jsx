import React, { useState } from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader, PrimaryBtn, GhostBtn } from '../design/primitives.jsx';
import { PageKPI } from '../design/PageKPI.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';


// ── DOCUMENTS ────────────────────────────────────────────────────────
const DOCS_DATA = [
  { title: 'Synthèse CM3 — Charge cognitive',  author: 'Sophie Martin',  class: 'L3 Cognitives',  course: 'Charge CM3',       modified: 'Il y a 2h',   suggestions: 4, views: 18, impact: 'Élevé',   shared: true },
  { title: 'Fiche mémoire de travail',          author: 'Amina Toure',   class: 'L3 Cognitives',  course: 'Charge CM3',       modified: 'Hier',          suggestions: 2, views: 9,  impact: 'Moyen',   shared: false },
  { title: 'Notes cours Neurosciences S6',      author: 'Camille Dupont', class: 'Neuro L3',      course: 'Neuro L3',         modified: 'Hier',          suggestions: 6, views: 24, impact: 'Élevé',   shared: true },
  { title: 'Résumé Statistiques ch.4',          author: 'Julie Moreau',  class: 'Statist. L3',    course: 'Statistiques L3',  modified: '27 mai',        suggestions: 1, views: 5,  impact: 'Faible',  shared: false },
  { title: 'Fiches révision Méthodologie',      author: 'Thomas Lebrun', class: 'M1 Méthodo',    course: 'Méthodologie M1',  modified: '25 mai',        suggestions: 3, views: 12, impact: 'Moyen',   shared: false },
  { title: 'Analyse cognitive — plan perso.',   author: 'Lucas Bernard', class: 'L3 Cognitives',  course: 'Charge CM3',       modified: '20 mai',        suggestions: 0, views: 2,  impact: 'Faible',  shared: false },
  { title: 'Synthèse épistémologie M2',         author: 'Mehdi Chafik',  class: 'Épistémo M2',   course: 'Épistémologie',    modified: '18 mai',        suggestions: 5, views: 31, impact: 'Élevé',   shared: true },
  { title: 'Cours socio — résumé partiel',      author: 'Paul Girard',   class: 'Psycho Soc. L2', course: 'Psycho Sociale',  modified: '15 mai',        suggestions: 2, views: 7,  impact: 'Moyen',   shared: false },
];

export function DocumentsView() {
  const { t } = useAdminTranslation();
  const [search, setSearch] = useState('');
  const filtered = DOCS_DATA.filter(d =>
    d.title.toLowerCase().includes(search.toLowerCase()) ||
    d.author.toLowerCase().includes(search.toLowerCase())
  );
  const impactColor = {
    'Élevé': { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0', key: 'high' },
    'Moyen': { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA', key: 'medium' },
    'Faible': { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB', key: 'low' },
  };
  const docColumns = ['title', 'author', 'class', 'course', 'modified', 'aiSuggestions', 'views', 'impact', 'shared', 'actions'];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('contenusPage.documents.kpi.created'), value: '846', icon: 'file-text', iconBg: '#EFF6FF', iconColor: '#2563EB', delta: 1, deltaLabel: '+16% ce mois' },
        { label: t('contenusPage.documents.kpi.active'), value: '512', icon: 'eye', iconBg: '#F0FDF4', iconColor: '#16A34A', sub: t('contenusPage.documents.kpi.activeSub') },
        { label: t('contenusPage.documents.kpi.shared'), value: '184', icon: 'send', iconBg: '#ECFEFF', iconColor: '#0891B2', sub: t('contenusPage.documents.kpi.sharedSub') },
        { label: t('contenusPage.documents.kpi.transformRate'), value: '38%', icon: 'zap', iconBg: '#F5F3FF', iconColor: '#7C3AED', delta: 1, deltaLabel: '+6 pts' },
        { label: t('contenusPage.documents.kpi.enriched'), value: '297', icon: 'lightbulb', iconBg: '#FFF7ED', iconColor: '#F97316', sub: t('contenusPage.documents.kpi.enrichedSub') },
        { label: t('contenusPage.documents.kpi.highImpact'), value: '73', icon: 'trending-up', iconBg: '#F0FDF4', iconColor: '#16A34A', sub: t('contenusPage.documents.kpi.highImpactSub') },
      ]} />

      <AdminCard>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 16, color: '#111827' }}>{t('contenusPage.documents.allDocuments')}</div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder={t('contenusPage.documents.searchPlaceholder')}
              style={{ border: '1px solid #E5E7EB', borderRadius: 10, padding: '8px 14px', fontSize: 13, color: '#111827', background: '#F8FAFC', fontFamily: 'inherit', width: 280, outline: 'none' }}
            />
            <GhostBtn icon="download" small>{t('common.export')}</GhostBtn>
          </div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {docColumns.map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{t(`contenusPage.documents.columns.${h}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((d, i) => {
              const ic = impactColor[d.impact];
              return (
                <tr key={i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '11px 10px', fontWeight: 600, color: '#111827', maxWidth: 200 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <AdminIcon name="file-text" size={14} color="#6B7280" />
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>{d.title}</span>
                    </div>
                  </td>
                  <td style={{ padding: '11px 10px', color: '#6B7280' }}>{d.author}</td>
                  <td style={{ padding: '11px 10px', color: '#6B7280', whiteSpace: 'nowrap' }}>{d.class}</td>
                  <td style={{ padding: '11px 10px', color: '#9CA3AF', fontSize: 12 }}>{d.course}</td>
                  <td style={{ padding: '11px 10px', color: '#9CA3AF', fontSize: 12 }}>{d.modified}</td>
                  <td style={{ padding: '11px 10px', textAlign: 'center' }}>
                    {d.suggestions > 0
                      ? <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE" dot>{d.suggestions}</AdminBadge>
                      : <span style={{ color: '#D1D5DB', fontSize: 12 }}>—</span>}
                  </td>
                  <td style={{ padding: '11px 10px', fontWeight: 600, color: '#374151', textAlign: 'center' }}>{d.views}</td>
                  <td style={{ padding: '11px 10px' }}><AdminBadge color={ic.color} bg={ic.bg} border={ic.border}>{t(`contenusPage.documents.impactLevels.${ic.key}`)}</AdminBadge></td>
                  <td style={{ padding: '11px 10px', textAlign: 'center' }}>
                    {d.shared ? <AdminIcon name="check" size={14} color="#16A34A" /> : <span style={{ color: '#D1D5DB' }}>—</span>}
                  </td>
                  <td style={{ padding: '11px 10px' }}>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <GhostBtn icon="eye" small>{t('common.view')}</GhostBtn>
                      <GhostBtn icon="layers" small>{t('contenusPage.documents.flashcards')}</GhostBtn>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
};

// ── RESSOURCES ───────────────────────────────────────────────────────
const RESSOURCES = [
  { name: 'Cours magistral CM3 — Charge cognitive', type: 'PDF',   course: 'Charge CM3',      views: 284, comprehension: 68, impact: 'Élevé',  questions: 42 },
  { name: 'Vidéo — Mémoire de travail (18 min)',    type: 'Vidéo', course: 'Charge CM3',      views: 196, comprehension: 74, impact: 'Élevé',  questions: 27 },
  { name: 'Slides Statistiques — Ch.4 Régression', type: 'PPT',   course: 'Statistiques L3', views: 142, comprehension: 51, impact: 'Moyen',  questions: 31 },
  { name: 'Article Neurosciences — Hebb (1949)',    type: 'PDF',   course: 'Neuro L3',        views: 87,  comprehension: 83, impact: 'Élevé',  questions: 14 },
  { name: 'Fiche méthodo — dissertation philo',     type: 'PDF',   course: 'Méthodologie M1', views: 213, comprehension: 79, impact: 'Élevé',  questions: 19 },
  { name: 'Exercices Statistiques — série 3',       type: 'PDF',   course: 'Statistiques L3', views: 64,  comprehension: 42, impact: 'Faible', questions: 38 },
];

const typeColor = { 'PDF': { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' }, 'Vidéo': { color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' }, 'PPT': { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA' } };
const impC2 = { 'Élevé': { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' }, 'Moyen': { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA' }, 'Faible': { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' } };

function RessourcesView() {
  const { t } = useAdminTranslation();
  const resourceColumns = ['resource', 'type', 'course', 'views', 'aiQuestions', 'comprehension', 'impact', 'actions'];
  return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <PageKPI items={[
      { label: t('contenusPage.resources.kpi.total'), value: '392', icon: 'book', iconBg: '#EFF6FF', iconColor: '#2563EB', sub: t('contenusPage.resources.kpi.totalSub') },
      { label: t('contenusPage.resources.kpi.consulted'), value: '274', icon: 'eye', iconBg: '#F0FDF4', iconColor: '#16A34A', delta: 1, deltaLabel: '+38 ce mois' },
      { label: t('contenusPage.resources.kpi.consultationRate'), value: '69%', icon: 'bar-chart-2', iconBg: '#ECFEFF', iconColor: '#0891B2', delta: 1, deltaLabel: '+9 pts' },
      { label: t('contenusPage.resources.kpi.lowComprehension'), value: '21', icon: 'alert-triangle', iconBg: '#FEF2F2', iconColor: '#DC2626', sub: t('contenusPage.resources.kpi.lowComprehensionSub') },
      { label: t('contenusPage.resources.kpi.highlyUseful'), value: '54', icon: 'target', iconBg: '#F5F3FF', iconColor: '#7C3AED', sub: t('contenusPage.resources.kpi.highlyUsefulSub') },
      { label: t('contenusPage.resources.kpi.addedThisMonth'), value: '38', icon: 'plus', iconBg: '#FFF7ED', iconColor: '#F97316', sub: t('contenusPage.resources.kpi.addedThisMonthSub') },
    ]} />

    <AdminCard>
      <SectionHeader title={t('contenusPage.supports.libraryTitle')} subtitle={t('contenusPage.supports.librarySub')}
        action={<div style={{ display: 'flex', gap: 8 }}><GhostBtn icon="download" small>{t('common.export')}</GhostBtn><PrimaryBtn icon="plus">{t('contenusPage.supports.addResource')}</PrimaryBtn></div>} />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
            {resourceColumns.map(h => (
              <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{t(`contenusPage.supports.columns.${h}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {RESSOURCES.map((r, i) => {
            const tc = typeColor[r.type] || typeColor['PDF'];
            const ic = impC2[r.impact];
            return (
              <tr key={i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                <td style={{ padding: '12px 10px', fontWeight: 600, color: '#111827', maxWidth: 240 }}>
                  <span style={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }}>{r.name}</span>
                </td>
                <td style={{ padding: '12px 10px' }}><AdminBadge color={tc.color} bg={tc.bg} border={tc.border}>{r.type}</AdminBadge></td>
                <td style={{ padding: '12px 10px', color: '#6B7280', fontSize: 12 }}>{r.course}</td>
                <td style={{ padding: '12px 10px', fontWeight: 600, color: '#374151', textAlign: 'center' }}>{r.views}</td>
                <td style={{ padding: '12px 10px', textAlign: 'center' }}><AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{r.questions}</AdminBadge></td>
                <td style={{ padding: '12px 10px', minWidth: 130 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <div style={{ flex: 1, height: 5, background: '#F1F5F9', borderRadius: 3 }}>
                      <div style={{ width: `${r.comprehension}%`, height: '100%', background: r.comprehension >= 70 ? '#16A34A' : r.comprehension >= 55 ? '#F97316' : '#DC2626', borderRadius: 3 }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: r.comprehension >= 70 ? '#16A34A' : r.comprehension >= 55 ? '#F97316' : '#DC2626' }}>{r.comprehension}%</span>
                  </div>
                </td>
                <td style={{ padding: '12px 10px' }}><AdminBadge color={ic.color} bg={ic.bg} border={ic.border}>{r.impact}</AdminBadge></td>
                <td style={{ padding: '12px 10px' }}>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <GhostBtn icon="eye" small>{t('common.view')}</GhostBtn>
                    <GhostBtn icon="bar-chart-2" small>{t('contenusPage.supports.analytics')}</GhostBtn>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </AdminCard>
  </div>
  );
}

// ── SUPPORTS DE COURS ────────────────────────────────────────────────
const SUPPORTS = [
  { name: 'CM3 — Charge cognitive.pdf',       course: 'Charge CM3',      analyzed: true,  concepts: 18, quizzes: 3, flashcards: 24, quality: 88 },
  { name: 'Slides Neuro S5-S6.pptx',          course: 'Neuro L3',        analyzed: true,  concepts: 24, quizzes: 4, flashcards: 31, quality: 79 },
  { name: 'Poly Statistiques complet.pdf',    course: 'Statistiques L3', analyzed: true,  concepts: 31, quizzes: 5, flashcards: 42, quality: 62 },
  { name: 'Guide Méthodologie M1.docx',       course: 'Méthodologie M1', analyzed: true,  concepts: 14, quizzes: 2, flashcards: 18, quality: 91 },
  { name: 'TD Épistémologie 2026.pdf',        course: 'Épistémologie',   analyzed: false, concepts: 0,  quizzes: 0, flashcards: 0,  quality: null },
  { name: 'Intro Psychologie Sociale.pdf',    course: 'Psycho Sociale',  analyzed: true,  concepts: 11, quizzes: 1, flashcards: 14, quality: 71 },
];

export function CourseMaterialsView() {
  const { t } = useAdminTranslation();
  const supportColumns = ['support', 'course', 'analysis', 'concepts', 'quiz', 'flashcards', 'quality', 'actions'];
  return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <PageKPI items={[
      { label: t('contenusPage.supports.kpi.imported'), value: '186', icon: 'book-open', iconBg: '#EFF6FF', iconColor: '#2563EB', sub: t('contenusPage.supports.kpi.importedSub') },
      { label: t('contenusPage.supports.kpi.analyzed'), value: '142', icon: 'cpu', iconBg: '#F5F3FF', iconColor: '#7C3AED', delta: 1, deltaLabel: '+18 ce mois' },
      { label: t('contenusPage.supports.kpi.concepts'), value: '1 284', icon: 'layers', iconBg: '#ECFEFF', iconColor: '#0891B2', delta: 1, deltaLabel: '+142' },
      { label: t('contenusPage.supports.kpi.toQuiz'), value: '64', icon: 'clipboard-check', iconBg: '#F0FDF4', iconColor: '#16A34A', sub: t('contenusPage.supports.kpi.toQuizSub') },
      { label: t('contenusPage.supports.kpi.toFlashcards'), value: '91', icon: 'repeat', iconBg: '#FFF7ED', iconColor: '#F97316', sub: t('contenusPage.supports.kpi.toFlashcardsSub') },
      { label: t('contenusPage.supports.kpi.toOptimize'), value: '17', icon: 'alert-triangle', iconBg: '#FEF2F2', iconColor: '#DC2626', sub: t('contenusPage.supports.kpi.toOptimizeSub') },
    ]} />

    <AdminCard>
      <SectionHeader title={t('contenusPage.supports.title')} subtitle={t('contenusPage.supports.subtitle')}
        action={<div style={{ display: 'flex', gap: 8 }}><GhostBtn icon="download" small>{t('common.export')}</GhostBtn><PrimaryBtn icon="plus">{t('contenusPage.supports.importSupport')}</PrimaryBtn></div>} />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
            {supportColumns.map(h => (
              <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{t(`contenusPage.supports.columns.${h}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SUPPORTS.map((s, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
              <td style={{ padding: '12px 10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AdminIcon name="file-text" size={14} color="#6B7280" />
                  <span style={{ fontWeight: 600, color: '#111827', fontSize: 13 }}>{s.name}</span>
                </div>
              </td>
              <td style={{ padding: '12px 10px', color: '#6B7280', fontSize: 12 }}>{s.course}</td>
              <td style={{ padding: '12px 10px' }}>
                {s.analyzed
                  ? <AdminBadge color="#16A34A" bg="#F0FDF4" border="#BBF7D0" dot>{t('contenusPage.supports.analysisStatus.analyzed')}</AdminBadge>
                  : <AdminBadge color="#F97316" bg="#FFF7ED" border="#FED7AA" dot>{t('contenusPage.supports.analysisStatus.pending')}</AdminBadge>}
              </td>
              <td style={{ padding: '12px 10px', fontWeight: 700, color: s.concepts > 0 ? '#7C3AED' : '#D1D5DB', textAlign: 'center' }}>{s.concepts || '—'}</td>
              <td style={{ padding: '12px 10px', textAlign: 'center' }}><AdminBadge color="#2563EB" bg="#EFF6FF" border="#BFDBFE">{s.quizzes}</AdminBadge></td>
              <td style={{ padding: '12px 10px', textAlign: 'center' }}><AdminBadge color="#6D28D9" bg="#F5F3FF" border="#DDD6FE">{s.flashcards}</AdminBadge></td>
              <td style={{ padding: '12px 10px', minWidth: 110 }}>
                {s.quality !== null ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ flex: 1, height: 5, background: '#F1F5F9', borderRadius: 3 }}>
                      <div style={{ width: `${s.quality}%`, height: '100%', background: s.quality >= 75 ? '#16A34A' : s.quality >= 60 ? '#F97316' : '#DC2626', borderRadius: 3 }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: s.quality >= 75 ? '#16A34A' : s.quality >= 60 ? '#F97316' : '#DC2626' }}>{s.quality}%</span>
                  </div>
                ) : <span style={{ color: '#D1D5DB', fontSize: 12 }}>—</span>}
              </td>
              <td style={{ padding: '12px 10px' }}>
                <div style={{ display: 'flex', gap: 5 }}>
                  {!s.analyzed && <PrimaryBtn icon="cpu" small>{t('contenusPage.supports.analyze')}</PrimaryBtn>}
                  {s.analyzed && <GhostBtn icon="plus" small>{t('contenusPage.supports.generateQuiz')}</GhostBtn>}
                  <GhostBtn icon="eye" small>{t('common.view')}</GhostBtn>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminCard>
  </div>
  );
}
