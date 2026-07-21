import { useEffect, useState } from 'react';
import { fetchTeacherClasses } from '../teacher-analytics-api.js';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, GhostBtn, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';

function CreateModal({ title, fields, onClose, onSubmit }) {
  const [values, setValues] = useState({});

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      <div style={{
        width: '100%', maxWidth: 420, background: '#fff', borderRadius: 16,
        padding: 24, boxShadow: '0 16px 60px rgba(15,23,42,.15)',
      }}
      >
        <div style={{ fontWeight: 700, fontSize: 17, color: '#111827', marginBottom: 16 }}>{title}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
          {fields.map((f) => (
            <div key={f.key}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 }}>{f.label}</div>
              <input
                value={values[f.key] || ''}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                style={{
                  width: '100%', border: '1px solid #E5E7EB', borderRadius: 10,
                  padding: '9px 12px', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box',
                }}
              />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <GhostBtn onClick={onClose}>Annuler</GhostBtn>
          <PrimaryBtn icon="plus" onClick={() => onSubmit(values)}>Créer</PrimaryBtn>
        </div>
      </div>
    </div>
  );
}

function ClassCard({ c }) {
  const { openRuleModal } = useAdminShell();
  const atRisk = c.at_risk ?? c.atRisk;

  return (
    <AdminCard hover style={{ cursor: 'default' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{c.name || c.label}</div>
          <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>
            {c.students != null ? `${c.students} étudiants` : '—'}
          </div>
        </div>
        {atRisk != null && (
          <AdminBadge
            color={atRisk > 0 ? '#B45309' : '#16A34A'}
            bg={atRisk > 0 ? '#FFFBEB' : '#F0FDF4'}
            border={atRisk > 0 ? '#FDE68A' : '#BBF7D0'}
            dot
          >
            {atRisk} à accompagner
          </AdminBadge>
        )}
      </div>
      <div style={{ display: 'flex', gap: 7 }}>
        <GhostBtn icon="eye" small disabled>Voir détail</GhostBtn>
        <GhostBtn icon="flag" small onClick={openRuleModal}>Règle IA</GhostBtn>
      </div>
    </AdminCard>
  );
}

export function ClassesView() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchTeacherClasses()
      .then((res) => {
        if (!cancelled) setClasses(res?.classes || res?.items || []);
      })
      .catch(() => {
        if (!cancelled) setClasses([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const handleCreate = (values) => {
    if (values.name) {
      setClasses((prev) => [...prev, { id: `local-${Date.now()}`, name: values.name, students: 0, at_risk: 0 }]);
    }
    setModalOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Classes actives', value: classes.length || '—', icon: 'graduation-cap', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <GhostBtn icon="download" small disabled>Exporter</GhostBtn>
        <PrimaryBtn icon="plus" onClick={() => setModalOpen(true)}>Créer une classe</PrimaryBtn>
      </div>

      {loading && <EmptyState message="Chargement…" />}
      {!loading && classes.length === 0 && (
        <EmptyState message="Aucune classe disponible pour l'instant." action={<PrimaryBtn icon="plus" onClick={() => setModalOpen(true)}>Créer une classe</PrimaryBtn>} />
      )}
      {!loading && classes.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {classes.map((c) => <ClassCard key={c.id || c.name} c={c} />)}
        </div>
      )}

      {modalOpen && (
        <CreateModal
          title="Créer une classe"
          fields={[{ key: 'name', label: 'Nom de la classe', placeholder: 'Ex : L3 Sciences cognitives' }]}
          onClose={() => setModalOpen(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}

export function GroupesView() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchTeacherClasses()
      .then((res) => {
        if (!cancelled) setGroups(res?.groups || []);
      })
      .catch(() => {
        if (!cancelled) setGroups([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const handleCreate = (values) => {
    if (values.name) {
      setGroups((prev) => [...prev, {
        id: `local-${Date.now()}`,
        name: values.name,
        class: values.class || '—',
        n: 0,
        status: 'Actif',
      }]);
    }
    setModalOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Groupes actifs', value: groups.length || '—', icon: 'layers', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard>
        <SectionHeader
          title="Tous les groupes"
          subtitle="Comparaison et performance par sous-groupe"
          action={(
            <div style={{ display: 'flex', gap: 8 }}>
              <GhostBtn icon="download" small disabled>CSV</GhostBtn>
              <PrimaryBtn icon="plus" onClick={() => setModalOpen(true)}>Créer un groupe</PrimaryBtn>
            </div>
          )}
        />

        {loading && <EmptyState message="Chargement…" />}
        {!loading && groups.length === 0 && (
          <EmptyState message="Aucun groupe disponible pour l'instant." />
        )}

        {!loading && groups.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {['Nom du groupe', 'Classe', 'Étudiants', 'Statut', 'Actions'].map((h) => (
                  <th key={h} style={{
                    padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em',
                  }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g, i) => (
                <tr key={g.id || g.name} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#111827' }}>{g.name}</td>
                  <td style={{ padding: '12px', color: '#6B7280' }}>{g.class || '—'}</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{g.n ?? g.students ?? '—'}</td>
                  <td style={{ padding: '12px' }}>
                    <AdminBadge
                      color={g.status === 'À risque' ? '#B45309' : '#16A34A'}
                      bg={g.status === 'À risque' ? '#FFFBEB' : '#F0FDF4'}
                      border={g.status === 'À risque' ? '#FDE68A' : '#BBF7D0'}
                      dot
                    >
                      {g.status || 'Actif'}
                    </AdminBadge>
                  </td>
                  <td style={{ padding: '12px' }}>
                    <GhostBtn icon="eye" small disabled>Détail</GhostBtn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCard>

      {modalOpen && (
        <CreateModal
          title="Créer un groupe"
          fields={[
            { key: 'name', label: 'Nom du groupe', placeholder: 'Ex : Groupe A' },
            { key: 'class', label: 'Classe associée', placeholder: 'Ex : L3 Sciences cognitives' },
          ]}
          onClose={() => setModalOpen(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}
