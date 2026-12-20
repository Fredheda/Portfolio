# Development

How to run Portfolio locally and check a change. For deploying, see [deployment/](../deployment/README.md).

## Prerequisites

- Python 3.13 (pinned by `.python-version`) and [Poetry](https://python-poetry.org/) (CI and the backend image pin one version; see "Dependencies")
- Node.js 24 (24.15 or newer) and npm 12; CI and the Docker image pin npm 12.2.2
- [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local) (`func`) and Azurite, to run `mcp-tools/` locally
- [honcho](https://github.com/nickstenning/honcho) to start everything at once: `pipx install honcho==2.0.0` (one-time; installed globally because there is no repo-root Python project to add it to)

## Environment variables

Backend values go in `Portfolio/.env` (the repo root, not a file inside `backend/`). It is gitignored.

| Variable | Used by | Notes |
|---|---|---|
| `OPENAI_API_KEY` | backend | Chat model and moderation API. Required at startup. |
| `FUNCTION_APP_URL` | backend | The `mcp-tools` Function App. Required at startup; locally `http://localhost:7071`. |
| `FUNCTION_MCP_KEY` | backend | Optional locally; required once the Function App enforces its function key in Azure. |
| `BLOG_API_URL` | backend | Blog read API base URL (https). Unset keeps the blog off; locally leave it unset (the browser suite uses its own fake read API). |
| `BLOG_API_AUDIENCE` | backend | `api://<application id>` of the blog API's app registration. |
| `BLOG_READ_CLIENT_ID` | backend, deployed only | Client id of `id-portfolio-blogread`, set by Bicep when `BLOG_API_URL` is given. |
| `BLOG_MEDIA_HOSTS` | backend | Optional, comma separated blob hosts the media proxy may fetch. Default `fhstorageportfolio.blob.core.windows.net`. |
| `HOST` | backend (`python main.py`), frontend (`server.js`) | Listen address. Default `127.0.0.1` (loopback only). The frontend image sets `0.0.0.0`; the backend image's `CMD` passes `--host 0.0.0.0`. |
| `azure_search_endpoint`, `azure_index_name`, `azure_search_api_key` | `mcp-tools/`, `data/` | Not backend variables. `mcp-tools/` uses them for the vector query behind `retrieve_information`, and `data/` uses them to build the index. |

Test seams (production sets none): `build_graph(model, moderation_client)` and `create_app(build, blog)` in the backend; `RUN_RATE_LIMIT`, `WARMUP_RATE_LIMIT` and `BLOG_RATE_LIMIT` in `server.js` (defaults 5, 10 and 120 per minute).

The frontend reads `BACKEND_URL` from `frontend/.env` (gitignored). `server.js` reads it at runtime, not the browser bundle. Set it to `http://127.0.0.1:8000` for local runs (the backend listens on IPv4 loopback only). When deployed, it defaults to `http://ca-portfolio-backend`, which Bicep sets.

## Run everything

From the repo root:

```bash
honcho start        # Ctrl-C stops all four
```

The `Procfile` starts Azurite, `mcp-tools` (`func start`), the backend and the frontend. Two details matter if you edit it:

- It pins `PORT` explicitly on the `backend` and `frontend` lines. Otherwise honcho assigns its own `PORT` to each process (a Foreman convention), which collides with the defaults in `main.py` and `server.js`.
- The `backend` line waits until `func start` has actually bound `:7071`, not just printed its banner, using a `curl` and `sleep` poll loop.

The backend and frontend listen on `127.0.0.1` only (`HOST`, table above); `backend/tests/test_listen_address.py` and the `server` e2e project check that.

## Run one service

```bash
# Frontend (frontend/)
npm install
npm run dev          # Vite dev server
npm run build        # production build
npm start            # serve the production build with Express

# Backend (backend/)
poetry install
poetry run uvicorn main:app --reload   # port 8000
poetry run python main.py              # local server, loopback only (the image runs uvicorn itself)
```

`backend/` and `data/` are separate Poetry projects, each with its own `pyproject.toml` and `poetry.lock`. They cannot share one environment because they pin conflicting `tiktoken` versions. `mcp-tools/` uses a plain virtualenv and `requirements.txt`, as Azure Functions Core Tools expects.

## Site content

`content/site-content.json` is the one source for the page text (profile, About, experience, posts, hero graph labels, projects, fredbot's intro and suggestions), the link previews and fredbot's `get_profile`, `list_projects` and `get_project_details` tools. `frontend/content/` and `mcp-tools/content/` are git-ignored copies made by `npm run sync-content` and the deploy scripts. The schema is `frontend/src/lib/content.js`; `npm test` fails on a malformed edit.

- LinkedIn posts: `posts` is empty and the Posts section is hidden (not rendered in `Home.jsx`, no header link). To show it again, add entries (date `YYYY-MM-DD`, the first 300 characters, the post URL, reaction and comment counts; at most six; sorted newest first), render `<Posts />` in `Home.jsx` and restore the header link.
- About: the `/about` page is hidden. `/about` redirects to `/`, there is no header link or route metadata, and `get_profile` leaves `about` out; `pages/About.jsx` and `content.about` stay. To show it again, route `About` in `App.jsx`, add the header link and the `routeMeta.js` entry, and add `about` back to `get_profile` in `mcp-tools/function_app.py` (plus the `get_profile` line in `backend/agent/system_prompt.md`).
- Each project's `caseStudy` has `problem` and `built` (Markdown) and an optional `architecture`: Mermaid source (`flowchart TB`, neutral site theme, no state colours), drawn by `Diagram.jsx` behind the page's "For engineers" toggle together with the tech line. Mermaid loads lazily, only then.
- No `[draft]` marker ships: a test fails on one. Mark text still waiting for the owner only on a branch.
- Deploying a content change: see [deployment/README.md](../deployment/README.md).

## Search index (`data/`)

The scripts that build the Azure AI Search index have heavier dependencies than the backend needs, so `data/` is its own Poetry project. This keeps those dependencies out of the production container image. Do not merge them into `backend/pyproject.toml`.

```bash
cd data
poetry install
poetry run python populate_index.py    # process documents and upload to the index
```

- `DocumentProcessor.py` converts `.txt`, `.docx` and `.pdf` documents to chunks using MarkItDown. It splits on Markdown headers first and falls back to a recursive splitter if headers give oversized chunks.
- `IndexCreator.py` creates the Azure AI Search index and uploads embeddings.
- `populate_index.py` is the entry point. It reads source documents from a `cw/` directory.
- Tests: `cd data && poetry run pytest`. They import only `DocumentProcessor`; never import `IndexCreator` or `populate_index.py` in a test or a check (they write the live index and call paid embeddings). They call no paid API, but the first run downloads tiktoken's `gpt2` encoding file, so they need network once (free). CI runs them in the `data` job when a PR touches `data/`, a workflow or a script; the job caches the tiktoken download.

## Effects

Components do not call `useEffect`, `useLayoutEffect` or `useInsertionEffect`; ESLint fails on them (`frontend/eslint.config.js`). Effects that remain live in named hooks in `frontend/src/lib/effects/`, and a short list of files still calling an effect is in `effectBaseline` (the same file; part 2 empties it). Use this table instead of an effect:

| You wanted an effect to... | Do this instead |
|---|---|
| compute a value from props or state | compute it in render: `const shown = items.filter(matches)` |
| reset state when an id changes | put `key={id}` on the component; React remounts it with fresh state |
| respond to a click, submit or change | put the logic in the event handler |
| set state after a child reports something | pass the value up in the handler that caused it |
| set body or document style while a panel is open | set it in the open and close handlers |
| listen to `window` or `document` events | `useEventListener(window, 'scroll', handler, { passive: true })` |
| run something repeatedly | `useInterval(callback, ms)`; `null` pauses |
| run something once after a delay | `useTimeout(callback, ms)` |
| scroll to top when a page mounts or changes | `const scrollToTop = useScrollToTopRef();` on the page root; add `key={id}` to the root to remount on change |
| set the tab title while a page is shown | `useDocumentHead({ title, noindex })` |
| subscribe to an external store or agent | kept for part 2 (`useSubscription`) |
| fetch data when a page or panel shows | kept for part 2 (`useAsyncData`) |
| mount a third-party widget into a node | kept for part 2 (`useWidget`) |

## Checks

Backend, from `backend/`:

```bash
poetry run pytest -v
poetry run ruff check ../backend ../data ../mcp-tools ../scripts ../e2e_backend
poetry run ruff format --check ../backend ../data ../mcp-tools ../scripts ../e2e_backend
poetry run pyright                     # backend/ only
```

Frontend, from `frontend/`:

```bash
npm test        # vitest (jsdom + Testing Library); pretest syncs content
npm run lint    # eslint
npm run build
```

`mcp-tools/` tests run in their own virtualenv, from `mcp-tools/`: copy `content/site-content.json` to `mcp-tools/content/`, create the virtualenv with Python 3.13 and run the install lines in the "mcp-tools tests" step of `scripts/ci-local.sh` (it uses the backend's Poetry interpreter), then `python -m pytest tests -v`.

The deploy scripts have tests too: `python -m pytest scripts/tests -v` (needs only pytest).

### Browser tests

From `frontend/`: `npm run e2e`. The first time, run `npx playwright install chromium` and `poetry install` in `backend/`. It builds the frontend, then Playwright starts three servers and runs every test offline:

- `e2e_backend.mcp_server` on 8211: the real `mcp-tools/function_app.py` handlers behind a small `azure.functions` shim, over MCP streamable HTTP at `/runtime/webhooks/mcp`, requiring `x-functions-key`. Only Azure AI Search is stubbed.
- `e2e_backend.backend_server` on 8210: the real `main.create_app` and `agent.build_graph` with a scripted model (`e2e_backend/model.py`, keyword script in `script.py`), and a fake moderation client (flags `forbidden-topic`). Test-only routes: `GET /__model_calls`, `POST /__reset`, `POST /__fail` (next model call raises with a planted, secret-shaped message); on the fake MCP server, `POST /__fail_search` (next search raises inside the real `function_app.py` handler).
- The fake blog read API (`e2e_backend/blog_api.py`) runs inside the fake MCP server; `frontend/e2e/full-stack/blog.spec.js` drives `/api/blog/*` against it.
- `server.js` on 3210 with `BACKEND_URL` only (so its production `AGENT_URL` default is used) and raised rate limits.

Projects:

- `server`: each test spawns its own `server.js` at production settings (security headers, both rate limits, per-route titles and link-preview tags, no KaTeX font in the build, and that it listens on loopback only: a connection to the machine's LAN address is refused).
- `full-stack`: browser and AG-UI protocol tests, plus the pages: header navigation, hash links from other routes, the diagram per project, a blog post's maths and image.
- `full-stack` also drives the blog pages (`blog-pages.spec.js`, and `blog-nav.spec.js` for the header Blog link) against the fake blog read API.
- `a11y`: axe on `/`, a project page with "For engineers" on, the blog list and a blog post with every rule on, once finite animations have finished. Fails on serious or critical issues.

Tests run one at a time because they share the backend's call log. Two runs at once on one machine (two worktrees) must use different ports: set `E2E_WEB_PORT` (default 3210), `E2E_BACKEND_PORT` (8210) and `E2E_MCP_PORT` (8211) to three distinct values from 1024 to 65535, for example `E2E_WEB_PORT=3310 E2E_BACKEND_PORT=8310 E2E_MCP_PORT=8311 ./scripts/ci-local.sh`; on the same ports Playwright attaches to the other run's servers. Test rules: CSS locators live in `e2e/selectors.js` and ESLint rejects `.locator(` in spec files. `e2e_backend/` sits outside `backend/` because the backend image copies all of `backend/`.

### CI

`.github/workflows/ci.yml` runs all of the above on every pull request, and on nothing else (a push to `main` runs no CI). `./scripts/ci-local.sh` runs every check CI runs, in the same order; get it green before `gh pr ready`. Images are built by the **Deploy apps** workflow, not by CI (see [deployment/github.md](../deployment/github.md)).

- A draft PR runs the light jobs (`changes`, `backend`, `mcp-tools-test`, `deploy-scripts-test`, `data`, `frontend` without its build). `e2e`, the frontend build and the AI review wait for ready.
- `scripts/changed-areas.sh` (job `changes`) skips the heavy jobs for a docs-only PR (root Markdown, `docs/`, `deployment/`; not `backend/agent/system_prompt.md`, which is runtime input). It sets `data=true`, the only trigger of the `data` job (the offline `data/` tests), when a PR touches `data/`, a workflow or a script.
- Required checks on `main` (ruleset `main-protect`): `backend`, `mcp-tools-test`, `deploy-scripts-test`, `frontend`, `e2e`, `gitleaks`, `bandit`, `workflow-lint`. A skipped job passes. `pip-audit`, `npm-audit` and `codeql` are not required. A job-id change needs a ruleset update in the same change.
- `gh pr ready` cancels a run in flight; its cancelled required checks keep the PR BLOCKED until `gh run rerun`.
- npm is pinned (`npm install -g npm@12.2.2`) in both `frontend/Dockerfile` stages and the jobs `frontend`, `e2e` and `npm-audit`; bump all of them together. `scripts/tests/test_npm_pin.py` fails on a missing or differing pin; Dependabot does not bump it. `ci-local.sh` uses the installed npm.

### Security checks

`.github/workflows/security.yml` runs on PRs and weekly (Mon 05:23 UTC), never on a push to `main`. `gitleaks` and `workflow-lint` run on every PR push; the rest run when the PR is ready. Job ids are stable (required-checks ruleset).

| Job | Blocks PR? | Run locally |
|---|---|---|
| `gitleaks` | yes | `docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f git /repo --redact --no-banner` |
| `workflow-lint` | yes | `docker run --rm -v "$PWD:/repo" --workdir /repo rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667` |
| `bandit` (HIGH only) | yes | `uvx bandit@1.9.4 -r backend data mcp-tools scripts e2e_backend -lll -x backend/tests,mcp-tools/tests,scripts/tests,.venv` |
| `pip-audit` | advisory on PRs, fails weekly | `poetry -C backend export --without-hashes -o /tmp/b.txt && uvx pip-audit@2.10.1 -r /tmp/b.txt --no-deps --disable-pip` (same for `data`); `uvx pip-audit@2.10.1 -r mcp-tools/requirements.txt` |
| `npm-audit` | advisory on PRs, fails weekly | `cd frontend && npm audit --omit=dev --audit-level=high` |
| `codeql` | no, findings in the Security tab | CI only |

`pip-audit` audits the locked sets of `backend/` and `data/` (no install). Fix a finding, or add a dated ignore with the reason next to the command.

### AI review

`.github/workflows/claude-review.yml` posts a comment-only review on every push to a ready (non-draft) PR: security first (including sensitive detail in docs, specs and plans), a documentation check ("Docs: current" or findings), an advisory size check and a check that reports every test that fails the "Test value" rule in `AGENTS.md`, ending with an advisory `Verdict:` line (`ready to merge` or `changes requested (N open)`). The owner can request one with a `@claude` comment on the PR or inline on a diff line (also on a draft). Each run draws on the Claude subscription usage limit. Token expiry and renewal: [deployment/expirations.md](../deployment/expirations.md).

## Dependencies

- **Cooldown:** `frontend/.npmrc`, `backend/poetry.toml` and `data/poetry.toml` make npm and Poetry resolve only versions that are at least 14 days old, the same window as Dependabot. `npm ci` and `poetry install` are not affected: they install what the lockfiles name.
- **A security fix younger than 14 days** is taken only on the owner's yes for that package and version, with a one-off command and no committed exclusion: `npm install <package>@<version> --min-release-age-exclude=<package>` or `POETRY_SOLVER_MIN_RELEASE_AGE_EXCLUDE=<package> poetry update <package>`.
- **Exact pins:** Poetry is pinned in `.github/workflows/ci.yml`, `.github/workflows/security.yml` and `backend/Dockerfile`, pip in `scripts/compile-mcp-tools-requirements.sh`, `backend/Dockerfile`, `.github/workflows/ci.yml` and `scripts/ci-local.sh`; bump each set together. GitHub Actions are pinned by commit with the release as a comment; Dependabot updates them. Only the image applies the 14-day window to Poetry's own dependencies (`PIP_UPLOADED_PRIOR_TO`); the CI `pipx install` does not. `mcp-tools/requirements.txt` pins every package with `==` and has no hashes (exact pins under the 14-day window were chosen instead): regenerate it with `scripts/compile-mcp-tools-requirements.sh` (pip 26.2.2 under the window, Linux wheels, Python 3.13; the committed file is the constraint, so pinned versions stay, also after a Dependabot bump, new packages come from the window and `--upgrade` refreshes everything), review the diff and open a PR. CI's `pip check` proves the list complete; Dependabot bumps single pins.
- **Docker images:** every `FROM` and every `docker run` image carries its digest (`image:tag@sha256:<digest>`; the tag stays for readability). Dependabot's docker ecosystem updates the digests in `backend/Dockerfile` and `frontend/Dockerfile`. The two `docker run` images in `.github/workflows/security.yml` (gitleaks, actionlint) are not covered by Dependabot: to bump one, resolve the new tag's index digest with `docker buildx imagetools inspect <image>:<tag> --format '{{.Manifest.Digest}}'` (Docker running) or the registry's manifest API (`HEAD /v2/<repo>/manifests/<tag>` with an anonymous pull token and the OCI and Docker index types in `Accept`; read the `Docker-Content-Digest` header), change it in `security.yml` and in the matching command in "Security checks", and let `scripts/tests/test_supply_chain.py` confirm.
- **Dependabot** (`.github/dependabot.yml`): monthly version updates, one grouped PR per ecosystem (pip for `backend/`, `data/`, `mcp-tools/`; npm for `frontend/`; GitHub Actions; Docker for both Dockerfiles), label `dependencies`, 14-day cooldown. Major bumps are ignored for pip, npm and Docker and done by hand; the Python image also ignores minor bumps (the backend requires Python 3.13). Security-update PRs are separate: not grouped, no cooldown. Dependabot PRs get no secrets, so the AI review skips them; CI and `security.yml` run as usual.
- **zod:** `frontend/package.json` `overrides.zod` forces zod 4 over CopilotKit's zod 3, because no zod 3 release fixes GHSA-mrhx-c7xc-m3w5. The e2e chat flow is the gate; keep the override's range equal to the direct `zod` dependency (npm rejects a mismatch). `@copilotkit/*` 1.85 and later pull `@a2ui/web_core` 0.15, which needs zod 3 and crashes the provider at load under the override, so `dependabot.yml` ignores `>=1.85.0`; lift it when `@a2ui/web_core` supports zod 4. `vite` is a dev dependency (build only, not in the runtime image).
- `scripts/tests/test_supply_chain.py` fails the PR when a cooldown is missing or an action or image is not pinned.

## Making a change

1. Branch from `origin/main`.
2. Run the checks for what you touched; `npm run e2e` when behavior crosses the frontend, backend and tools.
3. `./scripts/ci-local.sh` green, open the PR as a draft, then `gh pr ready`. The AI review skips drafts.
4. After merge, deploy by hand when needed: [deployment/README.md](../deployment/README.md).
