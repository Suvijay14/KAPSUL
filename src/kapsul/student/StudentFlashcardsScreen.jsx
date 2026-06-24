import { useEffect, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Button, SectionHeader } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useLearningState } from './useLearningState.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { SEED } from '../../demo/seedData.js';
import { fetchStudentFlashcards } from '../chat-mvp/api.js';

export function StudentFlashcardsScreen() {
  const { version, lang, setScreen } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const { reviews } = useLearningState();
  const { demoMode } = useDemoMode();
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (demoMode) {
      setCards(SEED.flashcards);
      setLoading(false);
      return;
    }
    fetchStudentFlashcards()
      .then((data) => setCards(data.cards || []))
      .finally(() => setLoading(false));
  }, [demoMode]);

  const scheduled = reviews.filter((r) => r.review_type === 'flashcard');
  const allCards = cards.length ? cards : scheduled.map((r) => ({
    recto: r.concept_name,
    verso: fr ? 'Rappel programmé' : 'Scheduled review',
    category: r.scheduled_for,
  }));

  const card = allCards[idx];
  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div data-screen-label="Flashcards" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>Flashcards</h1>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted }}>
          {fr ? `${allCards.length} cartes · dédupliquées par concept` : `${allCards.length} cards · de-duplicated by concept`}
        </p>

        {loading ? (
          <div style={{ height: 200, background: k.border, borderRadius: 16, opacity: 0.4 }} />
        ) : !allCards.length ? (
          <Card k={k} isV2={isV2} style={{ textAlign: 'center', padding: 32 }}>
            <p style={{ margin: '0 0 16px', color: k.textMuted }}>
              {fr ? 'Aucune flashcard — lance une session Révision dans le chat.' : 'No flashcards yet — start a Revision session in chat.'}
            </p>
            <Button variant="primary" k={k} isV2={isV2} onClick={() => setScreen('chat')}>
              {fr ? 'Ouvrir le chat' : 'Open chat'}
            </Button>
          </Card>
        ) : (
          <>
            <Card k={k} isV2={isV2} style={{ minHeight: 220, display: 'flex', flexDirection: 'column', justifyContent: 'center', cursor: 'pointer' }}
              onClick={() => setFlipped((f) => !f)}
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, marginBottom: 12, textTransform: 'uppercase' }}>
                {flipped ? (fr ? 'Verso' : 'Back') : (fr ? 'Recto' : 'Front')} · {idx + 1}/{allCards.length}
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.5, textAlign: 'center' }}>
                {flipped ? (card.verso || card.back) : (card.recto || card.front)}
              </div>
            </Card>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <Button variant="secondary" k={k} isV2={isV2} disabled={idx === 0}
                onClick={() => { setIdx((i) => i - 1); setFlipped(false); }}
              >←</Button>
              <Button variant="secondary" k={k} isV2={isV2} disabled={idx >= allCards.length - 1}
                onClick={() => { setIdx((i) => i + 1); setFlipped(false); }}
              >→</Button>
            </div>
          </>
        )}

        {scheduled.length > 0 && (
          <Card k={k} isV2={isV2} style={{ marginTop: 24 }}>
            <SectionHeader icon={Icons.Clock} title={fr ? 'Programmées' : 'Scheduled'} k={k} isV2={isV2} />
            {scheduled.slice(0, 5).map((r) => (
              <div key={r.id} style={{ fontSize: 13, padding: '8px 0', borderTop: `1px solid ${k.border}` }}>
                {r.concept_name} · {r.scheduled_for}
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
