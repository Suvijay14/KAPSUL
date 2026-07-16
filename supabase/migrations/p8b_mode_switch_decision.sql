-- P8b — Log GuidedActionCard mode-switch consent on action_recommendations
-- Values: confirmed | declined | same_mode | alt_no_switch

ALTER TABLE action_recommendations
  ADD COLUMN IF NOT EXISTS mode_switch_decision TEXT
    CHECK (
      mode_switch_decision IS NULL
      OR mode_switch_decision IN ('confirmed', 'declined', 'same_mode', 'alt_no_switch')
    );
