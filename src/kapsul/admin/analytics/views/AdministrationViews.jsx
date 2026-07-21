import { useEffect, useState } from 'react';
import { fetchIntegrations, fetchRetentionPolicy, fetchRoles } from '../../analytics-api.js';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, GhostBtn, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';

const DEFAULT_ROLES = [
  { name: 'Administrateur', perms: ['Tout accès', 'Gestion rôles', 'Données'], color: '#B45309', bg: '#FFFBEB' },
  { name: 'Professeur', perms: ['Ses classes', 'Alertes', 'Règles IA', 'Rapports'], color: '#2563EB', bg: '#EFF6FF' },
  { name: 'Étudiant', perms: ['Chat IA', 'Documents perso', 'Révisions'], color: '#16A34A', bg: '#F0FDF4' },
];

const DEFAULT_RETENTION = {
  learning_events: '24 mois',
  chat_messages: '12 mois',
  cognitive_load_log: '12 mois',
  retention_snapshots: '24 mois',
  analytics_audit_log: '36 mois',
  campaign_telemetry: '6 mois',
};

const statusIntColor = {
  Connecté: { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
  Déconnecté: { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  'En attente': { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA' },
  Disponible: { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' },
};

function Tick({ ok }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      {ok ? (
        <div style={{
          width: 20, height: 20, borderRadius: 6, background: '#F0FDF4',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
        >
          <AdminIcon name="check" size={12} color="#16A34A" />
        </div>
      ) : (
        <div style={{
          width: 20, height: 20, borderRadius: 6, background: '#F9FAFB',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
        >
          <span style={{ fontSize: 14, color: '#D1D5DB' }}>—</span>
        </div>
      )}
    </div>
  );
}

const PERM_MATRIX = [
  { perm: 'Tableau de bord complet', admin: true, prof: true, student: false },
  { perm: 'Créer/modifier règles IA', admin: true, prof: true, student: false },
  { perm: 'Gestion des utilisateurs', admin: true, prof: false, student: false },
  { perm: 'Accès rapports', admin: true, prof: true, student: false },
  { perm: 'Configurer intégrations', admin: true, prof: false, student: false },
];

export function RolesView() {
  const [roles, setRoles] = useState(null);

  useEffect(() => {
    fetchRoles().then((res) => setRoles(res?.roles || null));
  }, []);

  const displayRoles = roles || DEFAULT_ROLES;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Rôles définis', value: displayRoles.length, icon: 'shield', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <AdminCard>
          <SectionHeader title="Rôles et permissions" subtitle="Lecture seule — matrice de référence" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {displayRoles.map((r) => (
              <div
                key={r.name}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
                  background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10,
                }}
              >
                <div style={{
                  width: 36, height: 36, borderRadius: 10, background: r.bg,
                  border: `1px solid ${r.color}33`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}
                >
                  <AdminIcon name="shield" size={16} color={r.color} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>{r.name}</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                    {(r.perms || []).slice(0, 3).map((p) => (
                      <span
                        key={p}
                        style={{
                          fontSize: 10, background: r.bg, color: r.color,
                          border: `1px solid ${r.color}44`, padding: '2px 6px',
                          borderRadius: 9999, fontWeight: 600,
                        }}
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
                {r.users != null && (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, fontSize: 18, color: r.color }}>{r.users}</div>
                    <div style={{ fontSize: 10, color: '#9CA3AF' }}>utilisateurs</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard>
          <SectionHeader title="Matrice des permissions" subtitle="Vue croisée rôle × droit" />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontSize: 11, color: '#9CA3AF', fontWeight: 700 }}>Permission</th>
                  {['Admin', 'Prof.', 'Étudiant'].map((h) => (
                    <th key={h} style={{ padding: '6px 8px', textAlign: 'center', fontSize: 11, color: '#6B7280', fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERM_MATRIX.map((p, i) => (
                  <tr key={p.perm} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                    <td style={{ padding: '8px 10px', color: '#374151', fontWeight: 500 }}>{p.perm}</td>
                    <Tick ok={p.admin} />
                    <Tick ok={p.prof} />
                    <Tick ok={p.student} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      </div>
    </div>
  );
}

export function IntegrationsView() {
  const [integrations, setIntegrations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchIntegrations().then((res) => {
      setIntegrations(res?.integrations || res?.items || []);
      setLoading(false);
    });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Intégrations', value: integrations.length || '—', icon: 'cpu', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard>
        <SectionHeader
          title="Intégrations"
          subtitle="Connecteurs actifs et disponibles"
          action={<PrimaryBtn icon="plus" disabled>Connecter un outil</PrimaryBtn>}
        />

        {loading && <EmptyState message="Chargement…" />}
        {!loading && integrations.length === 0 && (
          <EmptyState message="Aucune intégration configurée pour l'instant." />
        )}

        {!loading && integrations.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {integrations.map((it) => {
              const sc = statusIntColor[it.status] || statusIntColor.Disponible;
              return (
                <div
                  key={it.id || it.name}
                  style={{
                    border: '1px solid #E5E7EB', borderRadius: 12, padding: '16px',
                    background: '#fff',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <AdminIcon name={it.icon || 'cpu'} size={18} color={it.color || '#2563EB'} />
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{it.name}</div>
                    </div>
                    <AdminBadge color={sc.color} bg={sc.bg} border={sc.border} dot>{it.status}</AdminBadge>
                  </div>
                  <div style={{ fontSize: 12, color: '#6B7280' }}>{it.type || '—'}</div>
                  {it.sync && <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>Sync : {it.sync}</div>}
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>
    </div>
  );
}

export function ParametresView() {
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRetentionPolicy().then((res) => {
      setPolicy(res?.policy || res || null);
      setLoading(false);
    });
  }, []);

  const retention = policy || DEFAULT_RETENTION;
  const labels = {
    learning_events: 'Événements d\'apprentissage',
    chat_messages: 'Messages de chat',
    cognitive_load_log: 'Journal charge cognitive',
    retention_snapshots: 'Snapshots de rétention',
    analytics_audit_log: 'Journal d\'audit analytics',
    campaign_telemetry: 'Télémétrie campagnes',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Familles de données', value: Object.keys(retention).length, icon: 'settings', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard>
        <SectionHeader
          title="Politique de rétention"
          subtitle="Durées déclarées par famille de données (Doc 2 §9.3)"
        />
        {loading && <EmptyState message="Chargement…" />}
        {!loading && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {['Famille', 'Durée de rétention', 'Statut'].map((h) => (
                  <th key={h} style={{
                    padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase',
                  }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(retention).map(([key, value], i) => (
                <tr key={key} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '12px', fontWeight: 600, color: '#111827' }}>{labels[key] || key}</td>
                  <td style={{ padding: '12px', color: '#374151' }}>{value || '—'}</td>
                  <td style={{ padding: '12px' }}>
                    <AdminBadge color="#CA8A04" bg="#FEFCE8" border="#FDE68A" dot>Déclarée</AdminBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ marginTop: 16, fontSize: 12, color: '#9CA3AF', lineHeight: 1.6 }}>
          Les jobs de suppression automatique sont planifiés pour une version ultérieure.
        </div>
      </AdminCard>
    </div>
  );
}
