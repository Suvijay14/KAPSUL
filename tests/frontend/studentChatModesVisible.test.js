import { describe, it, expect } from 'vitest';
import {
  MODE_OVERFLOW,
  MODE_OVERFLOW_VISIBLE,
  MODE_PRIMARY,
  getVisibleModeCount,
  getVisibleModeIds,
  isUiModeVisible,
} from '../../src/kapsul/chat-mvp/studentChatModes.js';

describe('studentChatModes overflow visibility (demo)', () => {
  it('keeps full overflow definitions in MODE_OVERFLOW', () => {
    expect(MODE_OVERFLOW).toHaveLength(6);
    expect(MODE_OVERFLOW).toContain('teach_back');
    expect(MODE_OVERFLOW).toContain('debat');
  });

  it('hides overflow from UI by default while primary modes stay visible', () => {
    expect(MODE_OVERFLOW_VISIBLE).toEqual([]);
    expect(getVisibleModeIds()).toEqual(MODE_PRIMARY);
    expect(getVisibleModeCount()).toBe(5);
    expect(isUiModeVisible('explain')).toBe(true);
    expect(isUiModeVisible('teach_back')).toBe(false);
  });
});
