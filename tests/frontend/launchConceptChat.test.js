import { describe, it, expect, vi, beforeEach } from 'vitest';
import { chatPersist } from '../../src/kapsul/chat-mvp/chatPersist.js';
import {
  reviewModeForState,
  buildConceptLaunchPrompt,
  buildBulkReviewPrompt,
  launchConceptChat,
  launchReviewFromScheduledReview,
  launchBulkReviewFromScheduledReviews,
} from '../../src/kapsul/student/launchConceptChat.js';

describe('launchConceptChat', () => {
  beforeEach(() => {
    chatPersist.pendingLaunch = null;
    chatPersist.pendingDraftPrompt = '';
    chatPersist.pendingLaunchMeta = null;
  });

  it('maps concept state to chat mode', () => {
    expect(reviewModeForState('nonvu')).toBe('explain');
    expect(reviewModeForState('confus')).toBe('check');
    expect(reviewModeForState('fragile')).toBe('recall');
    expect(reviewModeForState('maitrise')).toBe('recall');
  });

  it('builds prompts by mastery state', () => {
    expect(buildConceptLaunchPrompt({ notion: 'BoP', state: 'nonvu' }, true))
      .toMatch(/Explique-moi BoP/);
    expect(buildConceptLaunchPrompt({ notion: 'BoP', state: 'confus' }, false))
      .toMatch(/verification quiz on BoP/);
    expect(buildConceptLaunchPrompt({ notion: 'BoP', state: 'fragile' }, true))
      .toMatch(/révision sur BoP/);
  });

  it('sets pendingLaunch and navigates to chat', () => {
    const setScreen = vi.fn();
    launchConceptChat(setScreen, {
      mode: 'recall',
      draftPrompt: 'Review BoP',
      conceptLabel: 'BoP',
      conceptId: 'c-bop',
    });
    expect(chatPersist.pendingLaunch).toEqual({
      mode: 'recall',
      draftPrompt: 'Review BoP',
      conceptLabel: 'BoP',
      conceptId: 'c-bop',
    });
    expect(chatPersist.pendingDraftPrompt).toBe('Review BoP');
    expect(setScreen).toHaveBeenCalledWith('chat');
  });

  it('launches single scheduled review with concept_id', () => {
    const setScreen = vi.fn();
    launchReviewFromScheduledReview(setScreen, {
      concept_id: 'c1',
      concept_name: 'PPP',
    }, false);
    expect(chatPersist.pendingLaunch.mode).toBe('recall');
    expect(chatPersist.pendingLaunch.conceptId).toBe('c1');
    expect(chatPersist.pendingLaunch.draftPrompt).toMatch(/PPP/);
  });

  it('launches bulk review for multiple scheduled items', () => {
    const setScreen = vi.fn();
    launchBulkReviewFromScheduledReviews(setScreen, [
      { concept_id: 'c1', concept_name: 'PPP' },
      { concept_id: 'c2', concept_name: 'Forward' },
    ], true);
    expect(chatPersist.pendingLaunch.mode).toBe('recall');
    expect(chatPersist.pendingLaunch.draftPrompt).toMatch(/PPP/);
    expect(chatPersist.pendingLaunch.draftPrompt).toMatch(/Forward/);
  });

  it('buildBulkReviewPrompt handles single and multiple labels', () => {
    expect(buildBulkReviewPrompt(['BoP'], true)).toMatch(/BoP/);
    expect(buildBulkReviewPrompt(['A', 'B'], false)).toMatch(/these concepts: A, B/);
  });
});
