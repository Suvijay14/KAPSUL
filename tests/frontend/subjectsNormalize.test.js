import { describe, expect, it, beforeAll } from 'vitest';
import { deriveConceptState, isHubGap, DISPLAY_MIN_MASTERY_EVENTS } from '../../src/kapsul/student/conceptState.js';
import { normalizeSubject, buildConceptRows } from '../../src/kapsul/student/normalizeSubject.js';
import { assignSubjectPalette } from '../../src/kapsul/student/subjectPalette.js';
import { formatUpcomingReview, formatLastSeen } from '../../src/kapsul/i18n/relativeDates.js';
import { initI18n, i18n } from '../../src/kapsul/i18n/index.js';

beforeAll(async () => {
  await initI18n('fr');
});

describe('deriveConceptState', () => {
  it('marks zero-event concepts as nonvu even at 0% score', () => {
    expect(deriveConceptState(0, 0)).toBe('nonvu');
    expect(deriveConceptState(0.1, 0)).toBe('nonvu');
  });

  it('marks sub-threshold event counts as nonvu even with a score', () => {
    expect(deriveConceptState(0.3, 2)).toBe('nonvu');
    expect(deriveConceptState(0.59, 1)).toBe('nonvu');
    expect(deriveConceptState(0.75, DISPLAY_MIN_MASTERY_EVENTS - 1)).toBe('nonvu');
  });

  it('marks bands once display gate is met', () => {
    expect(deriveConceptState(0.3, DISPLAY_MIN_MASTERY_EVENTS)).toBe('confus');
    expect(deriveConceptState(0.6, DISPLAY_MIN_MASTERY_EVENTS)).toBe('fragile');
    expect(deriveConceptState(0.74, DISPLAY_MIN_MASTERY_EVENTS + 2)).toBe('fragile');
    expect(deriveConceptState(0.75, DISPLAY_MIN_MASTERY_EVENTS)).toBe('maitrise');
  });

  it('aligns hub gap helper with score < 0.60 and displayable events', () => {
    expect(isHubGap(0.4, DISPLAY_MIN_MASTERY_EVENTS)).toBe(true);
    expect(isHubGap(0.4, 2)).toBe(false);
    expect(isHubGap(0.7, DISPLAY_MIN_MASTERY_EVENTS)).toBe(false);
  });
});

describe('assignSubjectPalette', () => {
  it('is deterministic for the same course id', () => {
    expect(assignSubjectPalette('finance-internationale'))
      .toEqual(assignSubjectPalette('finance-internationale'));
  });
});

describe('relative dates', () => {
  it('flags today and overdue without relying on label string compare', () => {
    const today = new Date();
    const ymd = today.toISOString().slice(0, 10);
    const info = formatUpcomingReview(ymd, true);
    expect(info.isToday).toBe(true);
    expect(info.isOverdue).toBe(false);

    const past = new Date(today.getTime() - 2 * 86400000).toISOString().slice(0, 10);
    const overdue = formatUpcomingReview(past, true);
    expect(overdue.isOverdue).toBe(true);
    expect(overdue.label).not.toMatch(/^-/);
  });

  it('formats lastSeen never as em dash', () => {
    expect(formatLastSeen(null, true)).toEqual({ label: '—', never: true, isToday: false });
  });
});

describe('normalizeSubject', () => {
  it('sorts topWeak by lowest mastery and filters reviews by course_id', () => {
    const card = {
      courseId: 'finance-internationale',
      name: 'Finance Internationale',
      masteryPct: 56,
      eventCount: 11,
      gaps: 2,
      recallRate: null,
      documents: [],
    };
    const masteryRows = [
      { concept_id: 'a', concept: 'VAN', mastery_score: 0.9, event_count: 3, course_id: 'finance-internationale' },
      { concept_id: 'b', concept: 'PPP', mastery_score: 0.2, event_count: 4, course_id: 'finance-internationale' },
      { concept_id: 'c', concept: 'Forward', mastery_score: 0.45, event_count: 1, course_id: 'finance-internationale' },
      { concept_id: 'd', concept: 'New', mastery_score: 0, event_count: 0, course_id: 'finance-internationale' },
    ];
    const reviews = [
      { id: 'r1', course_id: 'finance-internationale', concept_id: 'ppp-id', concept_name: 'PPP', scheduled_for: '2099-01-01', review_type: 'recall' },
      { id: 'r2', course_id: 'other-course', concept_name: 'X', scheduled_for: '2099-01-02', review_type: 'recall' },
    ];
    const out = normalizeSubject(card, { masteryRows, reviews, fr: true });
    expect(out.pct).toBe(56);
    expect(out.masteryDisplay.phase).toBe('displayable');
    expect(out.topWeak[0].notion).toBe('New');
    expect(out.topWeak[1].notion).toBe('PPP');
    expect(out.revisions).toHaveLength(1);
    expect(out.revisions[0].notion).toBe('PPP');
    expect(out.revisions[0].conceptId).toBe('ppp-id');
    expect(out.revisions[0].mins).toBeNull();
    expect(out.exam).toBeNull();
    expect(out.recallRate).toBeNull();
  });

  it('builds nonvu from graph concepts with no mastery events', () => {
    const rows = buildConceptRows(
      [{ concept_id: 'seen', concept: 'Seen', mastery_score: 0.2, event_count: DISPLAY_MIN_MASTERY_EVENTS }],
      [{ id: 'unseen', name: 'Unseen Notion' }],
      true,
    );
    const unseen = rows.find((c) => c.id === 'unseen');
    expect(unseen.state).toBe('nonvu');
    expect(unseen.pct).toBeNull();
    const seen = rows.find((c) => c.id === 'seen');
    expect(seen.state).toBe('confus');
    expect(seen.pct).toBe(20);
  });
});

describe('ICU plurals (hub)', () => {
  it('FR activeCourses at 0, 1, 2 — CLDR one={0,1}', () => {
    i18n.changeLanguage('fr');
    expect(i18n.t('hub:activeCourses', { count: 0 })).toBe('0 cours actif');
    expect(i18n.t('hub:activeCourses', { count: 1 })).toBe('1 cours actif');
    expect(i18n.t('hub:activeCourses', { count: 2 })).toBe('2 cours actifs');
  });

  it('EN activeCourses at 0, 1, 2 — CLDR one={1}', () => {
    i18n.changeLanguage('en');
    expect(i18n.t('hub:activeCourses', { count: 0 })).toBe('0 active courses');
    expect(i18n.t('hub:activeCourses', { count: 1 })).toBe('1 active course');
    expect(i18n.t('hub:activeCourses', { count: 2 })).toBe('2 active courses');
  });

  it('FR priorityConcepts — noun + adjective agreement', () => {
    i18n.changeLanguage('fr');
    expect(i18n.t('hub:priorityConcepts', { count: 0 })).toBe('0 notion prioritaire');
    expect(i18n.t('hub:priorityConcepts', { count: 1 })).toBe('1 notion prioritaire');
    expect(i18n.t('hub:priorityConcepts', { count: 2 })).toBe('2 notions prioritaires');
  });
});
