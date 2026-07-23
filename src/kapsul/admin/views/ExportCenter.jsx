import React, { useState } from 'react';
import { AdminBadge, AdminCard, SectionHeader, PrimaryBtn } from '../design/primitives.jsx';

import { AUDIT_LEARNERS } from './AuditPedagogique.jsx';

// Kapsul Admin — Centre d'export : /export-center
// Génération de paquets d'audit au format OpenXML (docx/xlsx), scellés et horodatés,
// à des fins de gouvernance responsable et de justification externe (RGPD, conseil pédagogique).

const EXPORT_HISTORY_SEED = [
  { id: 'PKG-2026-0071', scope: 'APR-2026-0417 · Audit complet', dims: 11, format: 'DOCX (OpenXML)', created: '18/07/2026 17:02', by: 'Marie Aubert', status: 'Généré' },
  { id: 'PKG-2026-0070', scope: 'L3 Sciences Cognitives · Tableau pédagogique', dims: 5, format: 'XLSX (OpenXML)', created: '15/07/2026 11:20', by: 'Marie Aubert', status: 'Généré' },
  { id: 'PKG-2026-0069', scope: 'APR-2026-0592 · Dimensions + Trajectoire', dims: 7, format: 'DOCX (OpenXML)', created: '12/07/2026 09:45', by: 'J. Petit (RGPD)', status: 'Généré' },
];

const DIM_OPTIONS = ['Synthèse', 'Niveau initial', 'Progression', 'Maîtrise', 'Rétention', 'Transfert', 'Réponse à l\'aide', 'Charge cognitive', 'Métacognition', 'Autorégulation', 'Feedback', 'Recherche d\'aide', 'Trajectoire', 'Validations'];

export const ExportCenter = () => {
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
      setHistory(h => [{ id: `PKG-2026-${String(1000 + h.length).slice(-4)}`, scope: scope === 'learner' ? `${target} · Audit ciblé` : 'L3 Sciences Cognitives · Tableau pédagogique', dims: dims.length, format, created, by: 'Marie Aubert', status: 'Généré' }, ...h]);
      setGenerating(false);
    }, 700);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ fontSize: 12, color: '#6B7280', background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6 }}>
        Tout paquet exporté conserve la preuve, la date et la fonctionnalité source de chaque mesure — aucun agrégat ne quitte le système sans sa justification. Chaque génération est journalisée avec l'identité de l'émetteur.
      </div>

      <AdminCard>
        <SectionHeader title="Nouveau paquet d'audit" subtitle="Sélectionnez le périmètre, le format et les dimensions à inclure" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 4, background: '#F1F5F9', borderRadius: 10, padding: 4, width: 'fit-content' }}>
            {[{ id: 'learner', label: 'Apprenant individuel' }, { id: 'class', label: 'Classe (agrégé)' }].map(o => (
              <button key={o.id} onClick={() => setScope(o.id)} style={{
                padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                fontFamily: 'inherit', fontWeight: 600, fontSize: 12.5, transition: 'all 150ms',
                background: scope === o.id ? '#fff' : 'transparent',
                color: scope === o.id ? '#1D4ED8' : '#6B7280',
                boxShadow: scope === o.id ? '0 1px 4px rgba(15,23,42,.08)' : 'none',
              }}>{o.label}</button>
            ))}
          </div>

          {scope === 'learner' && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Code d'audit</div>
              <select value={target} onChange={e => setTarget(e.target.value)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontFamily: 'ui-monospace, monospace', fontSize: 12.5, minWidth: 220 }}>
                {(AUDIT_LEARNERS || []).map(l => <option key={l.id} value={l.id}>{l.id} — {l.class}</option>)}
              </select>
            </div>
          )}

          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Dimensions incluses</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {DIM_OPTIONS.map(d => (
                <button key={d} onClick={() => toggleDim(d)} style={{
                  padding: '6px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 600,
                  border: dims.includes(d) ? '1px solid #BFDBFE' : '1px solid #E5E7EB',
                  background: dims.includes(d) ? '#EFF6FF' : '#fff',
                  color: dims.includes(d) ? '#1D4ED8' : '#6B7280',
                }}>{d}</button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Format</div>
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
            <PrimaryBtn icon="download" onClick={generate}>{generating ? 'Génération…' : 'Générer le paquet d\'audit'}</PrimaryBtn>
          </div>
        </div>
      </AdminCard>

      <AdminCard>
        <SectionHeader title="Historique des exports" subtitle="Paquets générés, scellés et horodatés" />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {['Paquet', 'Périmètre', 'Dimensions', 'Format', 'Généré le', 'Par'].map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.map(p => (
              <tr key={p.id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                <td style={{ padding: '9px 10px', fontWeight: 700, color: '#111827', fontFamily: 'ui-monospace, monospace' }}>{p.id}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{p.scope}</td>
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
