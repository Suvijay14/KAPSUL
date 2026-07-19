"""Load prompts from gitignored prompts.py or Render secret file (/etc/secrets/prompts.py)."""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path
from types import ModuleType

_PROMPT_EXPORTS = (
    "CAMPAIGN_CHAT_TEMPLATE",
    "DIAGRAM_SYSTEM_PROMPT",
    "EXTERNAL_SOURCE_RULES",
    "INJECTION_BLOCKED_EN",
    "INJECTION_BLOCKED_FR",
    "MASTER_MD_SYSTEM",
    "MERGE_MD_SYSTEM",
    "MINI_CHECK_SYSTEM",
    "EMBEDDED_EXERCISE_SYSTEM",
    "PRACTICE_SYSTEM",
    "REVISION_SYSTEM",
    "SOCRATIC_SYSTEM",
    "STUDENT_DIAGRAM_SYSTEM_PROMPT",
    "STUDENT_MODE_PROMPTS",
    "STUDENT_MODE_PROMPTS_REDUCED",
    "STUDENT_RAG_PROMPT",
    "VERIFY_SYSTEM",
    "get_campaign_mode_prompt",
    "get_agent_prompt",
    "get_student_diagram_system_prompt",
)


def _load_module_from_path(path: Path, module_name: str) -> ModuleType:
    spec = importlib.util.spec_from_file_location(module_name, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load prompts module from {path}")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = mod
    spec.loader.exec_module(mod)
    return mod


def load_prompts() -> tuple[ModuleType, str]:
    """Return (module, source_label) where source_label is 'prompts' or 'prompts_example'."""
    root = Path(__file__).resolve().parent
    for path in (root / "prompts.py", Path("/etc/secrets/prompts.py")):
        if path.is_file():
            return _load_module_from_path(path, "prompts"), "prompts"
    return importlib.import_module("prompts_example"), "prompts_example"


def export_prompts() -> tuple[dict[str, object], str]:
    mod, source = load_prompts()
    fallback = importlib.import_module("prompts_example") if source == "prompts" else None
    exports: dict[str, object] = {}
    for name in _PROMPT_EXPORTS:
        if hasattr(mod, name):
            exports[name] = getattr(mod, name)
        elif fallback is not None and hasattr(fallback, name):
            exports[name] = getattr(fallback, name)
        else:
            raise AttributeError(f"{source} module missing required prompt export: {name}")
    return exports, source
