"""Supply-chain pins: cooldowns, commit and digest pins. Text-based: no YAML or TOML library in CI. Bumps: docs/development.md, "Dependencies"."""

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

ACTION = re.compile(r"uses:\s+\S+@[0-9a-f]{40}\s+#\s+v[0-9]")


def tracked(*patterns: str) -> list[Path]:
    out = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", *patterns],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return [ROOT / line for line in out.splitlines()]


def workflows() -> list[Path]:
    return tracked(".github/workflows/*.yml")


def lines(path: Path):
    for number, line in enumerate(path.read_text().splitlines(), 1):
        if not line.lstrip().startswith("#"):
            yield number, line


def rel(path: Path) -> str:
    return str(path.relative_to(ROOT))


def test_every_npm_project_has_the_cooldown() -> None:
    projects = {p.parent for p in tracked("**/package.json")}
    assert projects == {ROOT / "frontend"}, (
        "a new npm project needs this test and a cooldown"
    )
    for project in projects:
        npmrc = project / ".npmrc"
        text = npmrc.read_text() if npmrc.exists() else ""
        assert "min-release-age=14" in text.splitlines(), rel(npmrc)


def test_every_poetry_project_has_the_cooldown() -> None:
    projects = {p.parent for p in tracked("**/pyproject.toml")}
    assert projects == {ROOT / "backend", ROOT / "data"}, (
        "a new Poetry project needs a cooldown"
    )
    for project in projects:
        poetry_toml = project / "poetry.toml"
        text = poetry_toml.read_text() if poetry_toml.exists() else ""
        assert "[solver]" in text.splitlines(), rel(poetry_toml)
        assert "min-release-age = 14" in text.splitlines(), rel(poetry_toml)


def test_no_cooldown_exclusion_is_committed() -> None:
    files = tracked("**/.npmrc", "**/poetry.toml")
    assert files, "no cooldown files found; the scan is stale"
    for path in files:
        assert "min-release-age-exclude" not in path.read_text(), rel(path)


def test_every_action_is_pinned_by_commit() -> None:
    seen = 0
    offenders = []
    for path in workflows():
        for number, line in lines(path):
            if "uses:" not in line or re.search(r"uses:\s+\./", line):
                continue
            seen += 1
            if not ACTION.search(line):
                offenders.append(f"{rel(path)}:{number}: {line.strip()}")
    assert seen >= 30, "too few uses: lines found; the scan is stale"
    assert offenders == []


DIGEST = re.compile(r"@sha256:[0-9a-f]{64}")
VALUE_FLAGS = {
    "-v",
    "--volume",
    "-w",
    "--workdir",
    "-e",
    "--env",
    "--name",
    "-u",
    "--user",
}
FROM = re.compile(r"\s*FROM\s+(\S+)(?:\s+AS\s+(\S+))?", re.IGNORECASE)


def docker_run_image(line: str) -> str | None:
    match = re.search(r"\bdocker run\b(.*)", line)
    if not match:
        return None
    skip = False
    for arg in match[1].replace("\\", " ").split():
        if skip:
            skip = False
        elif arg in VALUE_FLAGS:
            skip = True
        elif not arg.startswith("-"):
            return arg
    return None


def test_every_docker_image_is_pinned_by_digest() -> None:
    seen = 0
    offenders = []
    for path in [*tracked("**/Dockerfile"), *workflows(), *tracked("scripts/*.sh")]:
        stages: set[str] = set()
        for number, line in lines(path):
            images = []
            if match := FROM.match(line):
                image, stage = match.groups()
                if image not in stages:  # FROM <earlier stage> needs no digest
                    images.append(image)
                if stage:
                    stages.add(stage)
            if image := docker_run_image(line):
                images.append(image)
            for image in images:
                seen += 1
                if not DIGEST.search(image):
                    offenders.append(f"{rel(path)}:{number}: {image}")
    assert seen >= 6, "too few image references found; the scan is stale"
    assert offenders == []
