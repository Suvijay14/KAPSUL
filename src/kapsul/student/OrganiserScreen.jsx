import { useCallback, useEffect, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Button, Pill, SegmentedControl } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { seed } from '../../demo/seedData.js';
import { fetchStudentTodos, fetchStudentCalendar, toggleStudentTodo } from '../chat-mvp/api.js';

const COLLAB_SPACES = [
  { name: 'Groupe TD — Contrôle de gestion', members: 6, activity: 'Il y a 2h', docs: 3 },
  { name: 'Projet Marketing L3', members: 4, activity: 'Hier', docs: 7 },
  { name: 'Révisions Finance', members: 8, activity: 'Aujourd\'hui', docs: 12 },
];

function mapTodoRow(row) {
  return {
    id: row.id,
    text: row.text || row.title || row.titre || '',
    src: row.src || row.source || row.matiere || '',
    done: Boolean(row.done),
    due: row.due || row.due_date || '',
    urgent: Boolean(row.urgent),
  };
}

function mapCalendarEvent(row, fr) {
  const dayRaw = row.day || row.date || '';
  const isToday = dayRaw === 'today' || dayRaw === new Date().toISOString().slice(0, 10);
  return {
    id: row.id || `${row.time}-${row.title}`,
    time: row.time || row.start_time || '',
    day: isToday ? 'today' : 'tomorrow',
    dayLabel: isToday ? null : (fr ? 'Demain' : 'Tomorrow'),
    title: row.title || row.name || '',
    loc: row.loc || row.location || '',
  };
}

export function OrganiserScreen({ view = 'todo' }) {
  const { version, lang, t } = useKapsul();
  const { demoMode } = useDemoMode();
  const { user } = useAuth();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const [tab, setTab] = useState(view === 'collab' ? 'collab' : 'todo');
  const [items, setItems] = useState([]);
  const [agenda, setAgenda] = useState([]);
  const [loadingTodos, setLoadingTodos] = useState(false);
  const [loadingAgenda, setLoadingAgenda] = useState(false);

  useEffect(() => {
    if (demoMode) return undefined;
    let cancelled = false;
    setLoadingTodos(true);
    fetchStudentTodos()
      .then((data) => {
        if (cancelled) return;
        setItems((data?.todos || []).map(mapTodoRow));
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoadingTodos(false); });
    return () => { cancelled = true; };
  }, [demoMode, user?.id]);

  useEffect(() => {
    if (demoMode) return undefined;
    let cancelled = false;
    setLoadingAgenda(true);
    fetchStudentCalendar()
      .then((data) => {
        if (cancelled) return;
        setAgenda((data?.events || []).map((ev) => mapCalendarEvent(ev, fr)));
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoadingAgenda(false); });
    return () => { cancelled = true; };
  }, [demoMode, user?.id, fr]);

  const todos = demoMode
    ? seed.todos.map((it, i) => ({
      id: i + 1,
      text: it.titre,
      src: it.matiere,
      done: it.done,
      due: it.due,
      urgent: it.urgent,
    }))
    : items;

  const displayAgenda = demoMode
    ? [
      { id: 'd1', time: '09:00', day: 'today', title: t.event1, loc: t.event1Loc },
      { id: 'd2', time: '14:00', day: 'today', title: t.event2, loc: t.event2Loc },
      { id: 'd3', time: '10:00', day: 'tomorrow', title: t.event3, loc: t.event3Loc },
    ]
    : agenda;

  const collabSpaces = COLLAB_SPACES;

  const toggle = useCallback(async (id) => {
    if (demoMode) return;
    const item = items.find((it) => it.id === id);
    if (!item) return;
    const nextDone = !item.done;
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, done: nextDone } : it)));
    try {
      await toggleStudentTodo(id, nextDone);
    } catch (e) {
      console.error('[todos]', e);
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, done: item.done } : it)));
    }
  }, [demoMode, items]);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div className="kp-hub-pad" style={{ flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>
            {tab === 'todo' ? t.todo : t.collab}
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
            {tab === 'todo'
              ? (fr ? 'Agenda LMS connecté · tâches synchronisées' : 'LMS-connected agenda · synced tasks')
              : (fr ? 'Espaces de travail partagés avec ton équipe' : 'Shared workspaces with your team')}
          </p>
        </div>

        <div style={{ maxWidth: 400, marginBottom: 24 }}>
          <SegmentedControl
            k={k} isV2={isV2} value={tab} onChange={setTab}
            options={[
              { id: 'todo', label: t.todo },
              { id: 'agenda', label: t.agenda },
              { id: 'collab', label: t.collab },
            ]}
          />
        </div>

        {tab === 'todo' && (
          <Card k={k} isV2={isV2}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <Icons.Check size={18} style={{ color: k.primary }} />
              <span style={{ fontWeight: 700, fontSize: 16 }}>{t.todoLabel}</span>
              <Pill tone="blue" k={k} isV2={isV2}>LMS</Pill>
            </div>
            {loadingTodos ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0' }}>{fr ? 'Chargement…' : 'Loading…'}</div>
            ) : !user?.id ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0', lineHeight: 1.5 }}>
                {t.organiserSignInTodos}
              </div>
            ) : !todos.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0', lineHeight: 1.5 }}>
                {t.organiserNoTasks}
              </div>
            ) : todos.map((it) => (
              <div key={it.id} style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0',
                borderTop: `1px solid ${k.border}`, opacity: it.done ? 0.55 : 1,
              }}>
                <button type="button" onClick={() => toggle(it.id)} style={{
                  width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                  border: `2px solid ${it.done ? k.success : k.border}`,
                  background: it.done ? k.success : 'transparent', color: '#fff',
                  cursor: 'pointer', fontSize: 12, fontWeight: 700,
                }}>{it.done ? '✓' : ''}</button>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, textDecoration: it.done ? 'line-through' : 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
                    {it.text}
                    {it.urgent && <Pill tone="red" k={k} isV2={isV2}>Urgent</Pill>}
                  </div>
                  {(it.src || it.due) && (
                    <div style={{ fontSize: 11, color: k.textMuted }}>
                      {[it.src, it.due].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                {it.due && <Pill tone="slate" k={k} isV2={isV2}>{it.due}</Pill>}
              </div>
            ))}
            <Button variant="secondary" size="sm" icon={Icons.Plus} k={k} isV2={isV2} style={{ marginTop: 12 }}>
              {fr ? 'Ajouter une tâche' : 'Add task'}
            </Button>
          </Card>
        )}

        {tab === 'agenda' && (
          <Card k={k} isV2={isV2}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <Icons.Calendar size={18} style={{ color: k.primary }} />
              <span style={{ fontWeight: 700, fontSize: 16 }}>{t.agenda}</span>
              <Pill tone="blue" k={k} isV2={isV2}>Outlook</Pill>
            </div>
            {loadingAgenda ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0' }}>{fr ? 'Chargement…' : 'Loading…'}</div>
            ) : !displayAgenda.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0', lineHeight: 1.5 }}>
                {t.organiserNoEvents}
              </div>
            ) : displayAgenda.map((ev, i) => (
              <div key={ev.id || i} style={{
                display: 'flex', gap: 16, padding: '14px 0', borderTop: i ? `1px solid ${k.border}` : 'none',
              }}>
                <div style={{ width: 56, textAlign: 'center', flexShrink: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: k.primary }}>{ev.time}</div>
                  <div style={{ fontSize: 10, color: k.textFaint }}>
                    {ev.day === 'today' ? t.today : (ev.dayLabel || t.tomorrow)}
                  </div>
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{ev.title}</div>
                  {ev.loc && <div style={{ fontSize: 12, color: k.textMuted }}>{ev.loc}</div>}
                </div>
              </div>
            ))}
          </Card>
        )}

        {tab === 'collab' && (
          demoMode ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {collabSpaces.map((space) => (
              <Card key={space.name} k={k} isV2={isV2}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>{space.name}</div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                  <Pill tone="blue" k={k} isV2={isV2}>{space.members} {fr ? 'membres' : 'members'}</Pill>
                  <Pill tone="green" k={k} isV2={isV2}>{space.docs} docs</Pill>
                </div>
                <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 14 }}>{fr ? 'Dernière activité' : 'Last activity'} : {space.activity}</div>
                <Button variant="secondary" size="sm" k={k} isV2={isV2}>{fr ? 'Ouvrir l\'espace' : 'Open space'}</Button>
              </Card>
            ))}
            <Card k={k} isV2={isV2} style={{
              border: `2px dashed ${k.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
              minHeight: 160, cursor: 'pointer',
            }}>
              <div style={{ textAlign: 'center', color: k.textMuted }}>
                <Icons.Plus size={24} style={{ marginBottom: 8 }} />
                <div style={{ fontWeight: 600 }}>{fr ? 'Nouvel espace' : 'New space'}</div>
              </div>
            </Card>
          </div>
          ) : (
            <Card k={k} isV2={isV2}>
              <div style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.5, padding: '8px 0' }}>
                {fr
                  ? 'Les espaces collaboratifs ne sont pas encore disponibles.'
                  : 'Collaboration spaces are not available yet.'}
              </div>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
