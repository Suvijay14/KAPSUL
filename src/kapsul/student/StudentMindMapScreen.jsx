import { useEffect, useState } from 'react';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { graph } from '../../demo/seedData.js';
import { KnowledgeMap } from '../chat-mvp/KnowledgeMap.jsx';
import { loadCanonicalCourseGraph } from '../chat-mvp/courseGraphLoader.js';
import { DEFAULT_COURSE_ID } from '../chat-mvp/courseGraphAdapter.js';
import { StudentMindMapDemo } from './StudentMindMapDemo.jsx';

export function StudentMindMapScreen() {
  const { version, lang } = useKapsul();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';

  const [mapData, setMapData] = useState(null);
  const [loading, setLoading] = useState(!demoMode);
  const [error, setError] = useState('');
  const [needsRedeploy, setNeedsRedeploy] = useState(false);

  useEffect(() => {
    if (demoMode) {
      setMapData(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    setNeedsRedeploy(false);
    loadCanonicalCourseGraph(DEFAULT_COURSE_ID)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setMapData(result.mapped);
        } else {
          setError(result.error || (fr ? 'Aucun graphe pour ce cours.' : 'No graph for this course.'));
          setNeedsRedeploy(Boolean(result.needsRedeploy));
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(fr ? 'Impossible de charger le graphe.' : 'Could not load graph.');
          console.error('[mindmap]', e);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [demoMode, fr]);

  if (demoMode) {
    return <StudentMindMapDemo graph={graph} fr={fr} k={k} isV2={isV2} />;
  }

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div data-screen-label="Carte mentale · live" className="kp-hub-pad" style={{
      flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column',
      padding: '20px 28px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ marginBottom: 12 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 24, fontWeight: 800 }}>
          {fr ? 'Carte mentale' : 'Mind map'}
        </h1>
        <p style={{ margin: 0, fontSize: 13, color: k.textMuted }}>
          {fr
            ? 'Graphe canonique Finance Internationale · même source que le panneau Carte du chat'
            : 'Canonical International Finance graph · same source as chat Carte panel'}
        </p>
      </div>

      <div style={{
        flex: 1, minHeight: 0, position: 'relative',
        border: `1px solid ${k.border}`, borderRadius: 16,
        background: isV2 ? k.surfaceAlt : '#fff', overflow: 'hidden',
      }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: k.textMuted }}>
            {fr ? 'Chargement du graphe…' : 'Loading graph…'}
          </div>
        ) : error ? (
          <div style={{ padding: 40, textAlign: 'center', color: k.textMuted }}>
            <div>{error}</div>
            {needsRedeploy && (
              <div style={{ marginTop: 12, fontSize: 12, color: '#DC2626' }}>
                {fr ? '→ Redéployer Render avec le dernier server.py' : '→ Redeploy Render with latest server.py'}
              </div>
            )}
          </div>
        ) : (
          <KnowledgeMap
            mapData={mapData}
            courseId={DEFAULT_COURSE_ID}
            fr={fr}
            detailLayout="drawer"
          />
        )}
      </div>
    </div>
  );
}
