/**
 * Student flashcards — wired to P1 LearningEvent tracker.
 */
import { useState, useCallback } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Button, Pill, SectionHeader } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useEventTracker } from '../useEventTracker.js';
import { seed } from '../../demo/seedData.js';

const ETAT_TONE = { maitrise: 'green', fragile: 'orange', confus: 'red' };
const DEMO_COURSE_ID = 'finance-internationale';

export function StudentFlashcardsScreen() {
  const { version, lang, setScreen } = useKapsul();
  const { demoMode } = useDemoMode();
  const { user } = useAuth();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewStart, setReviewStart] = useState(() => Date.now());

  const { track } = useEventTracker(DEMO_COURSE_ID);

  const cards = demoMode ? seed.flashcards : [];
  const card = cards[idx];

  const recordFlashcardReview = useCallback(async (knewIt) => {
    if (!card || !user?.id || !demoMode) return;
    const timeSpentSec = Math.max(1, Math.round((Date.now() - reviewStart) / 1000));
    await track({
      activityType: 'flashcard',
      targetType: 'notion',
      targetId: card.front.slice(0, 80),
      score: knewIt ? 1 : 0,
      timeSpentSec,
      courseId: DEMO_COURSE_ID,
    });
    setReviewStart(Date.now());
    if (idx < cards.length - 1) {
      setIdx((i) => i + 1);
      setFlipped(false);
    }
  }, [card, user?.id, demoMode, track, reviewStart, idx, cards.length]);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  if (!demoMode || !cards.length) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI }}>
        <Card k={k} isV2={isV2} style={{ maxWidth: 480, margin: '0 auto', textAlign: 'center', padding: 32 }}>
          <p style={{ color: k.textMuted, marginBottom: 16 }}>
            {fr ? 'Aucune flashcard — activez Demo ou lancez une session Révision.' : 'No flashcards — enable Demo or start a Revision session.'}
          </p>
          <Button variant="primary" k={k} isV2={isV2} onClick={() => setScreen('chat')}>
            {fr ? 'Ouvrir le chat' : 'Open chat'}
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div data-screen-label="Flashcards · v3" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>Flashcards</h1>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted }}>
          {cards.length} {fr ? 'cartes · liées aux matières du programme' : 'cards · tied to syllabus subjects'}
        </p>

        <Card k={k} isV2={isV2} style={{ minHeight: 200, display: 'flex', flexDirection: 'column', justifyContent: 'center', cursor: 'pointer' }}
          onClick={() => setFlipped((f) => !f)}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <Pill tone="blue" k={k} isV2={isV2}>{card.subject}</Pill>
            <Pill tone={ETAT_TONE[card.etat] || 'slate'} k={k} isV2={isV2}>{card.etat}</Pill>
          </div>
          <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, marginBottom: 12, textTransform: 'uppercase' }}>
            {flipped ? (fr ? 'Verso' : 'Back') : (fr ? 'Recto' : 'Front')} · {idx + 1}/{cards.length}
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.5, textAlign: 'center' }}>
            {flipped ? card.back : card.front}
          </div>
          <div style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: k.textMuted }}>
            {fr ? 'Prochaine revue' : 'Next review'}: {card.next}
          </div>
        </Card>

        {flipped && user?.id && (
          <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'center' }}>
            <Button variant="secondary" k={k} isV2={isV2} onClick={() => recordFlashcardReview(false)}>
              {fr ? 'À revoir' : 'Need review'}
            </Button>
            <Button variant="primary" k={k} isV2={isV2} onClick={() => recordFlashcardReview(true)}>
              {fr ? 'Je sais' : 'Got it'}
            </Button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <Button variant="secondary" k={k} isV2={isV2} disabled={idx === 0}
            onClick={() => { setIdx((i) => i - 1); setFlipped(false); setReviewStart(Date.now()); }}
          >←</Button>
          <Button variant="secondary" k={k} isV2={isV2} disabled={idx >= cards.length - 1}
            onClick={() => { setIdx((i) => i + 1); setFlipped(false); setReviewStart(Date.now()); }}
          >→</Button>
        </div>

        <Card k={k} isV2={isV2} style={{ marginTop: 24 }}>
          <SectionHeader icon={Icons.Sheet} title={fr ? 'Deck complet' : 'Full deck'} k={k} isV2={isV2} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 8 }}>
            {cards.map((c, i) => (
              <button key={c.front} type="button" onClick={() => { setIdx(i); setFlipped(false); setReviewStart(Date.now()); }} style={{
                textAlign: 'left', padding: 10, borderRadius: 10, cursor: 'pointer',
                border: `1px solid ${idx === i ? k.primary : k.border}`,
                background: idx === i ? k.primarySoft : (isV2 ? k.surfaceAlt : '#fff'),
                fontFamily: 'inherit', fontSize: 12,
              }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{c.front.slice(0, 40)}…</div>
                <div style={{ color: k.textMuted }}>{c.subject} · {c.next}</div>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
