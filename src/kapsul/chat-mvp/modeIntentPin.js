import { API_TO_MODE } from './studentChatModes.js';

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

export { NO_SIGNAL };
