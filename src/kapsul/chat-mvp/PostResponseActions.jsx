import { useEffect, useState } from 'react';
import { GuidedActionCard } from './GuidedActionCard.jsx';
import { LearningPathStepper } from './LearningPathStepper.jsx';

/**
 * GuidedActionCard + LearningPathStepper as one mount point for any assistant turn
 * (plain bubble or structured template branch).
 */
export function PostResponseActions({
  conceptId,
  turnId,
  onInsertPrompt,
  onModeChange,
  currentMode,
  disabled = false,
  visible = true,
}) {
  const [entered, setEntered] = useState(false);
  const [guidedRefreshKey, setGuidedRefreshKey] = useState(0);

  const showGuided = Boolean(visible && turnId && conceptId);
  const showStepper = Boolean(visible && conceptId);

  useEffect(() => {
    if (!showGuided && !showStepper) {
      setEntered(false);
      return undefined;
    }
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [showGuided, showStepper, conceptId, turnId, visible]);

  useEffect(() => {
    if (!showGuided) return undefined;
    const onUpdate = () => setGuidedRefreshKey((k) => k + 1);
    window.addEventListener('kapsul:learning-updated', onUpdate);
    return () => window.removeEventListener('kapsul:learning-updated', onUpdate);
  }, [showGuided]);

  if (!showGuided && !showStepper) return null;

  return (
    <div
      data-testid="post-response-actions"
      style={{
        marginTop: 4,
        opacity: entered ? 1 : 0,
        transform: entered ? 'translateY(0)' : 'translateY(8px)',
        transition: 'opacity 300ms ease, transform 300ms ease',
      }}
    >
      {showGuided && (
        <GuidedActionCard
          key={guidedRefreshKey}
          turnId={turnId}
          conceptId={conceptId}
          onInsertPrompt={onInsertPrompt}
          currentMode={currentMode}
          onModeChange={onModeChange}
          disabled={disabled}
        />
      )}
      {showStepper && <LearningPathStepper conceptId={conceptId} />}
    </div>
  );
}
