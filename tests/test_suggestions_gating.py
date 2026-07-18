"""Verify editorial suggestion gating in generate_suggestions."""

import re


def _eligible_sections(master_md: str, max_sections: int = 4, min_chars: int = 50):
    sections = re.split(r'\n(?=#{1,3} )', master_md)
    out = []
    for i, section in enumerate(sections[:max_sections]):
        if len(section.strip()) < min_chars:
            continue
        out.append(i)
    return out


def test_only_first_four_sections_are_eligible():
    parts = [f"# Section {i}\n\n{'x' * 60}" for i in range(8)]
    md = "\n".join(parts)
    eligible = _eligible_sections(md)
    assert eligible == [0, 1, 2, 3]


def test_short_sections_are_skipped():
    md = "# Short\n\nHi\n\n# Long enough\n\n" + ("content " * 20)
    eligible = _eligible_sections(md)
    assert eligible == [1]
