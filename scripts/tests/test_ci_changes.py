import subprocess
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "changed-areas.sh"


def git(repo: Path, *args: str) -> None:
    subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@example.test", *args],
        cwd=repo,
        check=True,
        capture_output=True,
    )


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    git(tmp_path, "init", "-q", "-b", "main")
    for name in ("README.md", "docs/a.md", "backend/x.py", ".github/workflows/ci.yml"):
        path = tmp_path / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("base\n")
    git(tmp_path, "add", "-A")
    git(tmp_path, "commit", "-q", "-m", "base")
    git(tmp_path, "switch", "-q", "-c", "pr")
    return tmp_path


def run_script(repo: Path) -> list[str]:
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "--allow-empty", "-m", "change")
    result = subprocess.run(
        ["bash", str(SCRIPT), "main"],
        cwd=repo,
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stdout.strip().splitlines()


def classify(repo: Path) -> str:
    return run_script(repo)[0]


def test_markdown_outside_the_docs_folders_is_code(repo: Path) -> None:
    # system_prompt.md is runtime input: a prompt-only PR runs the code jobs.
    prompt = repo / "backend" / "agent" / "system_prompt.md"
    prompt.parent.mkdir(parents=True)
    prompt.write_text("changed\n")
    assert classify(repo) == "code=true"


def test_a_code_file_next_to_docs_is_code(repo: Path) -> None:
    (repo / "README.md").write_text("changed\n")
    (repo / "backend" / "x.py").write_text("changed\n")
    assert classify(repo) == "code=true"


def test_an_unknown_base_fails_loudly(repo: Path) -> None:
    result = subprocess.run(
        ["bash", str(SCRIPT), "no-such-ref"],
        cwd=repo,
        capture_output=True,
        text=True,
    )
    assert result.returncode != 0
    assert "ERROR" in result.stderr
