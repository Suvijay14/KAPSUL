import { useEffect, useMemo, useState } from 'react';
import { fetchIntegrations, fetchRetentionPolicy, fetchRoles } from '../../analytics-api.js';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, GhostBtn, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

const ROLE_STYLE = {
  admin: { color: '#B45309', bg: '#FFFBEB' },
  professor: { color: '#2563EB', bg: '#EFF6FF' },
  student: { color: '#16A34A', bg: '#F0FDF4' },
};

const RETENTION_KEYS = [
  'learning_events',
  'chat_messages',
  'cognitive_load_log',
  'retention_snapshots',
  'analytics_audit_log',
  'campaign_telemetry',
];

const INTEGRATION_STATUS_KEY = {
  Connecté: 'connected',
  Déconnecté: 'disconnected',
  'En attente': 'pending',
  Disponible: 'available',
  connected: 'connected',
  disconnected: 'disconnected',
  pending: 'pending',
  available: 'available',
};

const INTEGRATION_STATUS_STYLE = {
  connected: { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
  disconnected: { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  pending: { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA' },
  available: { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' },
};

const PERM_ROWS = [
  { key: 'fullDashboard', admin: true, prof: true, student: false },
  { key: 'aiRules', admin: true, prof: true, student: false },
  { key: 'userManagement', admin: true, prof: false, student: false },
  { key: 'reportsAccess', admin: true, prof: true, student: false },
  { key: 'integrationsConfig', admin: true, prof: false, student: false },
];

function Tick({ ok }) {
  const { t } = useAdminTranslation();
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
          <span style={{ fontSize: 14, color: '#D1D5DB' }}>{t('common.dash')}</span>
        </div>
      )}
    </div>
  );
}

function useDefaultRoles(t) {
  return useMemo(() => ['admin', 'professor', 'student'].map((key) => ({
    key,
    name: t(`views.administration.roles.defaultRoles.${key}.name`),
    perms: t(`views.administration.roles.defaultRoles.${key}.perms`, { returnObjects: true }),
    ...ROLE_STYLE[key],
  })), [t]);
}

export function RolesView() {
  const { t } = useAdminTranslation();
  const defaultRoles = useDefaultRoles(t);
  const [roles, setRoles] = useState(null);

  useEffect(() => {
    fetchRoles().then((res) => setRoles(res?.roles || null));
  }, []);

  const displayRoles = roles || defaultRoles;
  const matrixColumnKeys = ['permission', 'admin', 'professor', 'student'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.administration.roles.kpi'), value: displayRoles.length, icon: 'shield', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <AdminCard>
          <SectionHeader
            title={t('views.administration.roles.title')}
            subtitle={t('views.administration.roles.subtitle')}
          />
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
                    <div style={{ fontSize: 10, color: '#9CA3AF' }}>{t('common.usersCount')}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard>
          <SectionHeader
            title={t('views.administration.roles.matrixTitle')}
            subtitle={t('views.administration.roles.matrixSubtitle')}
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontSize: 11, color: '#9CA3AF', fontWeight: 700 }}>
                    {t('views.administration.roles.matrixColumns.permission')}
                  </th>
                  {matrixColumnKeys.slice(1).map((h) => (
                    <th key={h} style={{ padding: '6px 8px', textAlign: 'center', fontSize: 11, color: '#6B7280', fontWeight: 600 }}>
                      {t(`views.administration.roles.matrixColumns.${h}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERM_ROWS.map((p, i) => (
                  <tr key={p.key} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                    <td style={{ padding: '8px 10px', color: '#374151', fontWeight: 500 }}>
                      {t(`views.administration.roles.permissions.${p.key}`)}
                    </td>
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
  const { t } = useAdminTranslation();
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
        { label: t('views.administration.integrations.kpi'), value: integrations.length || t('common.dash'), icon: 'cpu', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard>
        <SectionHeader
          title={t('views.administration.integrations.title')}
          subtitle={t('views.administration.integrations.subtitle')}
          action={<PrimaryBtn icon="plus" disabled>{t('views.administration.integrations.connectTool')}</PrimaryBtn>}
        />

        {loading && <EmptyState message={t('common.loading')} />}
        {!loading && integrations.length === 0 && (
          <EmptyState message={t('views.administration.integrations.empty')} />
        )}

        {!loading && integrations.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {integrations.map((it) => {
              const statusKey = INTEGRATION_STATUS_KEY[it.status] || 'available';
              const sc = INTEGRATION_STATUS_STYLE[statusKey] || INTEGRATION_STATUS_STYLE.available;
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
                    <AdminBadge color={sc.color} bg={sc.bg} border={sc.border} dot>
                      {t(`views.administration.integrations.status.${statusKey}`)}
                    </AdminBadge>
                  </div>
                  <div style={{ fontSize: 12, color: '#6B7280' }}>{it.type || t('common.dash')}</div>
                  {it.sync && (
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>
                      {t('common.sync')} : {it.sync}
                    </div>
                  )}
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
  const { t } = useAdminTranslation();
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRetentionPolicy().then((res) => {
      setPolicy(res?.policy || res || null);
      setLoading(false);
    });
  }, []);

  const defaultRetention = useMemo(
    () => Object.fromEntries(RETENTION_KEYS.map((key) => [key, t(`views.administration.params.durations.${key}`)])),
    [t],
  );

  const retention = policy || defaultRetention;
  const paramColumnKeys = ['family', 'duration', 'status'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.administration.params.kpi'), value: Object.keys(retention).length, icon: 'settings', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard>
        <SectionHeader
          title={t('views.administration.params.retentionTitle')}
          subtitle={t('views.administration.params.retentionSubtitle')}
        />
        {loading && <EmptyState message={t('common.loading')} />}
        {!loading && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {paramColumnKeys.map((h) => (
                  <th key={h} style={{
                    padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase',
                  }}
                  >
                    {t(`views.administration.params.columns.${h}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(retention).map(([key, value], i) => (
                <tr key={key} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '12px', fontWeight: 600, color: '#111827' }}>
                    {t(`views.administration.params.families.${key}`, { defaultValue: key })}
                  </td>
                  <td style={{ padding: '12px', color: '#374151' }}>{value || t('common.dash')}</td>
                  <td style={{ padding: '12px' }}>
                    <AdminBadge color="#CA8A04" bg="#FEFCE8" border="#FDE68A" dot>
                      {t('views.administration.params.statusDeclared')}
                    </AdminBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ marginTop: 16, fontSize: 12, color: '#9CA3AF', lineHeight: 1.6 }}>
          {t('views.administration.params.retentionNote')}
        </div>
      </AdminCard>
    </div>
  );
}
