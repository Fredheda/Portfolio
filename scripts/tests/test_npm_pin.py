"""Every npm pin (Dockerfile stages, setup-node jobs) must agree and be npm 12. Text-based: no YAML library in CI."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCKERFILE = ROOT / "frontend" / "Dockerfile"
WORKFLOWS = [
    ROOT / ".github" / "workflows" / "ci.yml",
    ROOT / ".github" / "workflows" / "security.yml",
]
PIN = re.compile(r"npm install -g npm@(\d+\.\d+\.\d+)")


def test_all_pins_are_the_same_npm_12_version() -> None:
    texts = [DOCKERFILE.read_text()] + [p.read_text() for p in WORKFLOWS]
    versions = {v for t in texts for v in PIN.findall(t)}
    assert len(versions) == 1, f"pins differ: {sorted(versions)}"
    assert versions.pop().startswith("12."), "npm major must be 12"
