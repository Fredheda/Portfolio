"""Permissions and sources in security.yml. Text-based."""

from pathlib import Path

SECURITY_YML = (
    Path(__file__).resolve().parents[2] / ".github" / "workflows" / "security.yml"
)


def job_block(job: str) -> str:
    text = SECURITY_YML.read_text()
    block = text.split(f"\n  {job}:\n", 1)[1]
    lines = []
    for line in block.splitlines():
        if (
            line.startswith("  ")
            and not line.startswith("   ")
            and line.strip().endswith(":")
        ):
            break
        lines.append(line)
    return "\n".join(lines)


def test_only_codeql_gets_security_events_write() -> None:
    text = SECURITY_YML.read_text()
    assert text.count("security-events: write") == 1
    assert "security-events: write" in job_block("codeql")
    assert "permissions:\n  contents: read\n" in text


def test_no_third_party_actions() -> None:
    uses = [
        line.split("uses:", 1)[1].strip().split("@")[0]
        for line in SECURITY_YML.read_text().splitlines()
        if "uses:" in line
    ]
    assert uses
    for action in uses:
        assert action.startswith(("actions/", "github/")), action
