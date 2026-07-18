import { API_TO_MODE, MODE_TO_API } from './studentChatModes.js';

/** Manual tab click honors the chosen mode for this many sends (incl. first send after click). */
export const MODE_PIN_TURNS = 3;

const NO_SIGNAL = { detected_mode: null, confidence: null };

/**
 * Resolve effective UI mode from classifier output and pin state.
 * High-confidence contradiction overrides an active pin; otherwise pin decays per send.
 */
export function resolveModeFromIntent({ modeId, intent, pinTurnsRemaining }) {
  let effectiveModeId = modeId;
  let nextPinTurns = pinTurnsRemaining;
  let switched = false;
  let pinHonored = false;
  let contradictionOverride = false;

  const detected = intent?.detected_mode;
  const confidence = intent?.confidence;

  if (detected && confidence === 'high') {
    const uiMode = API_TO_MODE[detected];
    if (uiMode && uiMode !== modeId) {
      effectiveModeId = uiMode;
      nextPinTurns = 0;
      switched = true;
      contradictionOverride = pinTurnsRemaining > 0;
      return {
        effectiveModeId,
        nextPinTurns,
        switched,
        pinHonored: false,
        contradictionOverride,
      };
    }
  }

  if (pinTurnsRemaining > 0) {
    nextPinTurns = pinTurnsRemaining - 1;
    pinHonored = true;
    return {
      effectiveModeId,
      nextPinTurns,
      switched: false,
      pinHonored: true,
      contradictionOverride: false,
    };
  }

  return {
    effectiveModeId,
    nextPinTurns: 0,
    switched: false,
    pinHonored: false,
    contradictionOverride: false,
  };
}

/**
 * Await classifier then resolve send mode for the current turn (not the next one).
 * Fail-open: on timeout/error, intent is null and current tab mode is used.
 */
export async function resolveModeForOutgoingSend({
  modeId,
  message,
  history,
  pinTurnsRemaining,
  classifyModeIntent,
  timeoutMs,
}) {
  const currentApiMode = MODE_TO_API[modeId] || 'explication';
  const intent = await classifyModeIntent(message, currentApiMode, history, { timeoutMs });
  const resolved = resolveModeFromIntent({ modeId, intent, pinTurnsRemaining });
  return {
    intent,
    currentApiMode,
    effectiveModeId: resolved.effectiveModeId,
    apiMode: MODE_TO_API[resolved.effectiveModeId] || 'explication',
    nextPinTurns: resolved.nextPinTurns,
    switched: resolved.switched,
    pinHonored: resolved.pinHonored,
    contradictionOverride: resolved.contradictionOverride,
  };
}

export { NO_SIGNAL };

/** Recent turns for mode-intent classifier (excludes thinking/error bubbles). */
export function buildClassifyHistory(messages, currentText, { maxTurns = 6 } = {}) {
  const prior = (messages || [])
    .filter((m) => (
      m?.role
      && typeof m.content === 'string'
      && m.content.trim()
      && !m.socraticThinking
      && !m.isError
      && !m.isScheduleNotice
      && !m.langSwitch
    ))
    .slice(-Math.max(0, maxTurns - 1))
    .map((m) => ({ role: m.role, content: m.content }));
  return [...prior, { role: 'user', content: currentText }];
}
