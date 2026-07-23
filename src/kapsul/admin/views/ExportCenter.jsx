import React, { useState } from 'react';
import { AdminBadge, AdminCard, SectionHeader, PrimaryBtn } from '../design/primitives.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

import { AUDIT_LEARNERS } from './AuditPedagogique.jsx';

// Kapsul Admin — Centre d'export : /export-center
// Génération de paquets d'audit au format OpenXML (docx/xlsx), scellés et horodatés,
// à des fins de gouvernance responsable et de justification externe (RGPD, conseil pédagogique).

const EXPORT_HISTORY_SEED = [
  { id: 'PKG-2026-0071', scopeKey: 'fullAudit', scopeParams: { id: 'APR-2026-0417' }, dims: 11, format: 'DOCX (OpenXML)', created: '18/07/2026 17:02', by: 'Marie Aubert' },
  { id: 'PKG-2026-0070', scopeKey: 'classPedagogy', dims: 5, format: 'XLSX (OpenXML)', created: '15/07/2026 11:20', by: 'Marie Aubert' },
  { id: 'PKG-2026-0069', scopeKey: 'dimensionsTrajectory', scopeParams: { id: 'APR-2026-0592' }, dims: 7, format: 'DOCX (OpenXML)', created: '12/07/2026 09:45', by: 'J. Petit (RGPD)' },
];

const DIM_OPTIONS = [
  { seedLabel: 'Synthèse', key: 'synthesis' },
  { seedLabel: 'Les 11 dimensions', key: 'elevenDimensions' },
  { seedLabel: 'Niveau initial', key: 'initialLevel' },
  { seedLabel: 'Progression', key: 'progression' },
  { seedLabel: 'Maîtrise', key: 'mastery' },
  { seedLabel: 'Rétention', key: 'retention' },
  { seedLabel: 'Transfert', key: 'transfer' },
  { seedLabel: 'Réponse à l\'aide', key: 'aidResponse' },
  { seedLabel: 'Charge cognitive', key: 'cognitiveLoad' },
  { seedLabel: 'Métacognition', key: 'metacognition' },
  { seedLabel: 'Autorégulation', key: 'selfRegulation' },
  { seedLabel: 'Feedback', key: 'feedback' },
  { seedLabel: 'Recherche d\'aide', key: 'helpSeeking' },
  { seedLabel: 'Trajectoire', key: 'trajectory' },
  { seedLabel: 'Validations', key: 'validations' },
];

const HISTORY_COLUMN_KEYS = ['package', 'scope', 'dimensions', 'format', 'created', 'by'];

export const ExportCenter = () => {
  const { t } = useAdminTranslation();
  const [scope, setScope] = useState('learner');
  const [target, setTarget] = useState(AUDIT_LEARNERS?.[0]?.id || 'APR-2026-0417');
  const [format, setFormat] = useState('DOCX (OpenXML)');
  const [dims, setDims] = useState(['Synthèse', 'Les 11 dimensions']);
  const [history, setHistory] = useState(EXPORT_HISTORY_SEED);
  const [generating, setGenerating] = useState(false);

  const toggleDim = (d) => setDims(ds => ds.includes(d) ? ds.filter(x => x !== d) : [...ds, d]);

  const generate = () => {
    setGenerating(true);
    setTimeout(() => {
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const created = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
      setHistory(h => [{
        id: `PKG-2026-${String(1000 + h.length).slice(-4)}`,
        scopeKey: scope === 'learner' ? 'targetedAudit' : 'classPedagogy',
        scopeParams: scope === 'learner' ? { target } : undefined,
        dims: dims.length,
        format,
        created,
        by: 'Marie Aubert',
      }, ...h]);
      setGenerating(false);
    }, 700);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ fontSize: 12, color: '#6B7280', background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6 }}>
        {t('exportPage.intro')}
      </div>

      <AdminCard>
        <SectionHeader title={t('exportPage.newPackage')} subtitle={t('exportPage.newPackageSub')} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 4, background: '#F1F5F9', borderRadius: 10, padding: 4, width: 'fit-content' }}>
            {[{ id: 'learner', labelKey: 'exportPage.scopeLearner' }, { id: 'class', labelKey: 'exportPage.scopeClass' }].map(o => (
              <button key={o.id} onClick={() => setScope(o.id)} style={{
                padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                fontFamily: 'inherit', fontWeight: 600, fontSize: 12.5, transition: 'all 150ms',
                background: scope === o.id ? '#fff' : 'transparent',
                color: scope === o.id ? '#1D4ED8' : '#6B7280',
                boxShadow: scope === o.id ? '0 1px 4px rgba(15,23,42,.08)' : 'none',
              }}>{t(o.labelKey)}</button>
            ))}
          </div>

          {scope === 'learner' && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{t('exportPage.auditCode')}</div>
              <select value={target} onChange={e => setTarget(e.target.value)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontFamily: 'ui-monospace, monospace', fontSize: 12.5, minWidth: 220 }}>
                {(AUDIT_LEARNERS || []).map(l => <option key={l.id} value={l.id}>{l.id} — {l.class}</option>)}
              </select>
            </div>
          )}

          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{t('exportPage.dimensionsIncluded')}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {DIM_OPTIONS.map(d => (
                <button key={d.seedLabel} onClick={() => toggleDim(d.seedLabel)} style={{
                  padding: '6px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 600,
                  border: dims.includes(d.seedLabel) ? '1px solid #BFDBFE' : '1px solid #E5E7EB',
                  background: dims.includes(d.seedLabel) ? '#EFF6FF' : '#fff',
                  color: dims.includes(d.seedLabel) ? '#1D4ED8' : '#6B7280',
                }}>{t(`exportPage.dimOptions.${d.key}`)}</button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{t('exportPage.format')}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {['DOCX (OpenXML)', 'XLSX (OpenXML)'].map(f => (
                <button key={f} onClick={() => setFormat(f)} style={{
                  padding: '7px 14px', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
                  border: format === f ? '1px solid #BFDBFE' : '1px solid #E5E7EB',
                  background: format === f ? '#EFF6FF' : '#fff',
                  color: format === f ? '#1D4ED8' : '#6B7280',
                }}>{f}</button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <PrimaryBtn icon="download" onClick={generate}>{generating ? t('exportPage.generating') : t('exportPage.generatePackage')}</PrimaryBtn>
          </div>
        </div>
      </AdminCard>

      <AdminCard>
        <SectionHeader title={t('exportPage.historyTitle')} subtitle={t('exportPage.historySub')} />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {HISTORY_COLUMN_KEYS.map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t(`exportPage.columns.${h}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.map(p => (
              <tr key={p.id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                <td style={{ padding: '9px 10px', fontWeight: 700, color: '#111827', fontFamily: 'ui-monospace, monospace' }}>{p.id}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{t(`exportPage.historyScopes.${p.scopeKey}`, p.scopeParams || {})}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{p.dims}</td>
                <td style={{ padding: '9px 10px' }}><AdminBadge color="#475569" bg="#F1F5F9" border="#E2E8F0">{p.format}</AdminBadge></td>
                <td style={{ padding: '9px 10px', color: '#6B7280' }}>{p.created}</td>
                <td style={{ padding: '9px 10px', color: '#6B7280' }}>{p.by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
};
