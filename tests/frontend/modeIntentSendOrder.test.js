import { describe, it, expect, vi } from 'vitest';
import {
  resolveModeForOutgoingSend,
  buildClassifyHistory,
  resolveModeFromIntent,
} from '../../src/kapsul/chat-mvp/modeIntentPin.js';

describe('mode intent send-order (classify before send)', () => {
  it('quiz on Explication tab resolves verification api mode for the same turn', async () => {
    const classifyModeIntent = vi.fn().mockResolvedValue({
      detected_mode: 'verification',
      confidence: 'high',
      reason: 'explicit quiz request',
    });

    const result = await resolveModeForOutgoingSend({
      modeId: 'explain',
      message: 'fais moi un quizz sur les taux de change',
      history: [{ role: 'user', content: 'fais moi un quizz sur les taux de change' }],
      pinTurnsRemaining: 0,
      classifyModeIntent,
      timeoutMs: 3500,
    });

    expect(classifyModeIntent).toHaveBeenCalledWith(
      'fais moi un quizz sur les taux de change',
      'explication',
      [{ role: 'user', content: 'fais moi un quizz sur les taux de change' }],
      { timeoutMs: 3500 },
    );
    expect(result.apiMode).toBe('verification');
    expect(result.effectiveModeId).toBe('check');
    expect(result.switched).toBe(true);
  });

  it('fail-open classifier keeps current tab api mode for the same turn', async () => {
    const classifyModeIntent = vi.fn().mockResolvedValue({
      detected_mode: null,
      confidence: null,
      reason: 'classifier_timeout_or_network',
    });

    const result = await resolveModeForOutgoingSend({
      modeId: 'explain',
      message: 'fais moi un quizz sur les taux de change',
      history: [],
      pinTurnsRemaining: 0,
      classifyModeIntent,
      timeoutMs: 3500,
    });

    expect(result.apiMode).toBe('explication');
    expect(result.effectiveModeId).toBe('explain');
    expect(result.switched).toBe(false);
  });

  it('high-confidence quiz overrides active pin for same-turn send resolution', () => {
    const resolved = resolveModeFromIntent({
      modeId: 'explain',
      intent: { detected_mode: 'verification', confidence: 'high' },
      pinTurnsRemaining: 3,
    });
    expect(resolved.effectiveModeId).toBe('check');
    expect(resolved.switched).toBe(true);
    expect(resolved.contradictionOverride).toBe(true);
  });

  it('buildClassifyHistory includes prior turns and current user message', () => {
    const history = buildClassifyHistory(
      [
        { role: 'user', content: 'Bonjour' },
        { role: 'assistant', content: 'Salut' },
        { role: 'assistant', socraticThinking: true, content: '' },
      ],
      'fais moi un quizz',
    );
    expect(history).toEqual([
      { role: 'user', content: 'Bonjour' },
      { role: 'assistant', content: 'Salut' },
      { role: 'user', content: 'fais moi un quizz' },
    ]);
  });
});
