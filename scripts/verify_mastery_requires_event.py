#!/usr/bin/env python3
"""
Assert mastery EMA cannot be invoked without a learning_events id.

CI: tests/test_mastery_requires_event.py (run via `npm test`).
Manual: python3 scripts/verify_mastery_requires_event.py
"""

from __future__ import annotations

import inspect
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from learning_engine import (  # noqa: E402
    _update_concept_mastery_ema,
    _update_concept_mastery_row,
    record_interpreted_learning_event,
)


def _fail(msg: str) -> None:
    print(f"FAIL: {msg}")
    sys.exit(1)


def _ok(msg: str) -> None:
    print(f"OK: {msg}")


def test_signature_requires_learning_event_id() -> None:
    sig = inspect.signature(_update_concept_mastery_ema)
    params = sig.parameters
    if "learning_event_id" not in params:
        _fail("_update_concept_mastery_ema missing learning_event_id parameter")
    param = params["learning_event_id"]
    if param.default is not inspect.Parameter.empty:
        _fail("learning_event_id must be required (no default)")
    _ok("learning_event_id is a required parameter")


def test_rejects_empty_event_id() -> None:
    for bad in ("", "   ", None):
        try:
            _update_concept_mastery_ema(
                db=None,
                user_id="u",
                session_id="s",
                concept_id="c",
                concept_name="Concept",
                classification="correct",
                learning_event_id=bad,  # type: ignore[arg-type]
            )
            _fail(f"expected ValueError for learning_event_id={bad!r}")
        except ValueError as e:
            if "learning_event_id" not in str(e):
                _fail(f"ValueError message should mention learning_event_id, got: {e}")
    _ok("empty/None learning_event_id raises ValueError")


def test_legacy_row_helper_requires_event_id() -> None:
    sig = inspect.signature(_update_concept_mastery_row)
    if "learning_event_id" not in sig.parameters:
        _fail("_update_concept_mastery_row missing learning_event_id")
    if sig.parameters["learning_event_id"].default is not inspect.Parameter.empty:
        _fail("_update_concept_mastery_row learning_event_id must be required")
    _ok("_update_concept_mastery_row also requires learning_event_id")


def test_record_path_source_contains_event_id_pass() -> None:
    """Sanity: record_interpreted_learning_event source still calls EMA with event_id."""
    src = inspect.getsource(record_interpreted_learning_event)
    if "learning_event_id=event_id" not in src:
        _fail("record_interpreted_learning_event must pass learning_event_id=event_id")
    if "_update_concept_mastery_ema" not in src:
        _fail("record_interpreted_learning_event must call _update_concept_mastery_ema")
    _ok("record_interpreted_learning_event wires event_id into EMA call")


def main() -> int:
    test_signature_requires_learning_event_id()
    test_rejects_empty_event_id()
    test_legacy_row_helper_requires_event_id()
    test_record_path_source_contains_event_id_pass()
    print("\nAll mastery hard-gate checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
