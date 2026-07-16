import { describe, expect, it } from 'vitest';
import { deriveConceptState, isHubGap } from '../../src/kapsul/student/conceptState.js';
import { normalizeSubject, buildConceptRows } from '../../src/kapsul/student/normalizeSubject.js';
import { assignSubjectPalette } from '../../src/kapsul/student/subjectPalette.js';
import { formatUpcomingReview, formatLastSeen } from '../../src/kapsul/student/relativeDateLabels.js';
import { KAPSUL_I18N } from '../../src/kapsul/i18n.js';

describe('deriveConceptState', () => {
  it('marks zero-event concepts as nonvu even at 0% score', () => {
    expect(deriveConceptState(0, 0)).toBe('nonvu');
    expect(deriveConceptState(0.1, 0)).toBe('nonvu');
  });

  it('marks low mastery with events as confus', () => {
    expect(deriveConceptState(0.3, 2)).toBe('confus');
    expect(deriveConceptState(0.59, 1)).toBe('confus');
  });

  it('marks mid band as fragile and high as maitrise', () => {
    expect(deriveConceptState(0.6, 1)).toBe('fragile');
    expect(deriveConceptState(0.74, 3)).toBe('fragile');
    expect(deriveConceptState(0.75, 1)).toBe('maitrise');
  });

  it('aligns hub gap helper with score < 0.60 and events', () => {
    expect(isHubGap(0.4, 2)).toBe(true);
    expect(isHubGap(0.4, 0)).toBe(false);
    expect(isHubGap(0.7, 2)).toBe(false);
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
    expect(formatLastSeen(null, true)).toEqual({ label: '—', never: true });
  });
});

describe('normalizeSubject', () => {
  it('sorts topWeak by lowest mastery and filters reviews by course_id', () => {
    const card = {
      courseId: 'finance-internationale',
      name: 'Finance Internationale',
      masteryPct: 56,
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
      { id: 'r1', course_id: 'finance-internationale', concept_name: 'PPP', scheduled_for: '2099-01-01', review_type: 'recall' },
      { id: 'r2', course_id: 'other-course', concept_name: 'X', scheduled_for: '2099-01-02', review_type: 'recall' },
    ];
    const out = normalizeSubject(card, { masteryRows, reviews, fr: true });
    expect(out.pct).toBe(56);
    expect(out.topWeak[0].notion).toBe('New'); // 0% nonvu first
    expect(out.topWeak[1].notion).toBe('PPP');
    expect(out.revisions).toHaveLength(1);
    expect(out.revisions[0].notion).toBe('PPP');
    expect(out.revisions[0].mins).toBeNull();
    expect(out.exam).toBeNull();
    expect(out.recallRate).toBeNull();
  });

  it('builds nonvu from graph concepts with no mastery events', () => {
    const rows = buildConceptRows(
      [{ concept_id: 'seen', concept: 'Seen', mastery_score: 0.2, event_count: 2 }],
      [{ id: 'unseen', name: 'Unseen Notion' }],
      true,
    );
    const unseen = rows.find((c) => c.id === 'unseen');
    expect(unseen.state).toBe('nonvu');
    expect(unseen.pct).toBe(0);
    const seen = rows.find((c) => c.id === 'seen');
    expect(seen.state).toBe('confus');
  });
});

describe('subjects i18n plurals', () => {
  function active(n, lang) {
    const t = KAPSUL_I18N[lang];
    const word = n === 1 ? t.subjectsActiveOne : t.subjectsActiveOther;
    return t.subjectsActiveCount.replace('{n}', String(n)).replace('{word}', word);
  }
  function gaps(n, lang) {
    const t = KAPSUL_I18N[lang];
    const word = n === 1 ? t.subjectsGapNotionOne : t.subjectsGapNotionOther;
    return t.subjectsGapsNotions.replace('{n}', String(n)).replace('{word}', word);
  }
  function notions(n, lang) {
    const t = KAPSUL_I18N[lang];
    const word = n === 1 ? t.subjectsNotionOne : t.subjectsNotionOther;
    return t.subjectsSyllabusCount.replace('{n}', String(n)).replace('{word}', word);
  }

  it('FR plurals at 0, 1, 2', () => {
    expect(active(0, 'fr')).toBe('0 matières actives');
    expect(active(1, 'fr')).toBe('1 matière active');
    expect(active(2, 'fr')).toBe('2 matières actives');
    expect(gaps(0, 'fr')).toBe('0 notions');
    expect(gaps(1, 'fr')).toBe('1 notion');
    expect(gaps(2, 'fr')).toBe('2 notions');
    expect(notions(0, 'fr')).toBe('0 notions au programme');
    expect(notions(1, 'fr')).toBe('1 notion au programme');
    expect(notions(2, 'fr')).toBe('2 notions au programme');
  });

  it('EN plurals at 0, 1, 2', () => {
    expect(active(0, 'en')).toBe('0 active subjects');
    expect(active(1, 'en')).toBe('1 active subject');
    expect(active(2, 'en')).toBe('2 active subjects');
    expect(gaps(0, 'en')).toBe('0 notions');
    expect(gaps(1, 'en')).toBe('1 notion');
    expect(gaps(2, 'en')).toBe('2 notions');
    expect(notions(1, 'en')).toBe('1 notion on syllabus');
    expect(notions(2, 'en')).toBe('2 notions on syllabus');
  });
});
