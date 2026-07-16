import { describe, expect, it } from 'vitest';
import {
  DISPLAY_MIN_MASTERY_EVENTS,
  computeCourseMasteryPct,
  courseEventTotal,
  deriveMasteryDisplayState,
} from '../../src/kapsul/student/masteryDisplayPolicy.js';
import { normalizeSubject } from '../../src/kapsul/student/normalizeSubject.js';

describe('deriveMasteryDisplayState', () => {
  it('below_gate when course has events but under threshold', () => {
    const d = deriveMasteryDisplayState({ eventCount: 10 });
    expect(d.phase).toBe('below_gate');
    expect(d.hasEventsBelowGate).toBe(true);
    expect(d.masteryPct).toBeNull();
  });

  it('displayable when pct and events meet course gate', () => {
    const d = deriveMasteryDisplayState({
      masteryPct: 56,
      eventCount: DISPLAY_MIN_MASTERY_EVENTS,
    });
    expect(d.phase).toBe('displayable');
    expect(d.masteryPct).toBe(56);
  });

  it('no_events when event count is zero', () => {
    const d = deriveMasteryDisplayState({ eventCount: 0 });
    expect(d.phase).toBe('no_events');
  });
});

describe('computeCourseMasteryPct', () => {
  it('uses course-level gate, not per-concept gate', () => {
    const rows = [
      { mastery_score: 0.4, event_count: 5 },
      { mastery_score: 0.6, event_count: 5 },
    ];
    expect(courseEventTotal(rows)).toBe(10);
    expect(computeCourseMasteryPct(rows)).toBeNull();
    expect(computeCourseMasteryPct(rows, DISPLAY_MIN_MASTERY_EVENTS)).toBe(50);
  });
});

describe('normalizeSubject course gate', () => {
  it('shows below_gate with 10 events spread across concepts', () => {
    const card = {
      courseId: 'finance-internationale',
      name: 'Finance Internationale',
      masteryPct: null,
      gaps: 2,
      documents: [],
    };
    const masteryRows = [
      { concept_id: 'a', concept: 'VAN', mastery_score: 0.4, event_count: 5, course_id: 'finance-internationale' },
      { concept_id: 'b', concept: 'PPP', mastery_score: 0.6, event_count: 5, course_id: 'finance-internationale' },
    ];
    const out = normalizeSubject(card, { masteryRows, reviews: [], fr: true });
    expect(out.masteryDisplay.phase).toBe('below_gate');
    expect(out.masteryDisplay.eventCount).toBe(10);
    expect(out.pct).toBeNull();
  });
});
