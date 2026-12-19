# AGENTS.md

Personal portfolio site with the "fredbot" chat agent. The repo is public.

## Layout

- `frontend/`: React + Vite + Tailwind, plus `server.js`, the production Express server and the only public entry (Container App `ca-portfolio-web`).
- `backend/`: FastAPI + LangGraph agent over AG-UI (`ca-portfolio-backend`).
- `mcp-tools/`: Function App `func-portfolio-mcp-tools`, the agent's MCP tools and the Azure AI Search query.
- `data/`: scripts that build the search index. `infra/` (Bicep), `scripts/`, `deployment/`, `e2e_backend/` (fakes for browser tests).

| Topic | Doc |
|---|---|
| Overview | `README.md` |
| Local setup, env vars, checks, CI, security scans, dependencies, AI review | `docs/development.md` |
| Request flow, routes, `server.js`, blog proxy | `docs/architecture.md` |
| Deploy, rollback, logs, expiries | `deployment/README.md` |

## Commands

```bash
honcho start                                   # repo root: Azurite, mcp-tools, backend, frontend
cd frontend && npm run dev | npm test | npm run lint | npm run e2e
cd backend && poetry run uvicorn main:app --reload
cd backend && poetry run pytest -v && poetry run pyright
./scripts/ci-local.sh                          # every CI check, in CI order
```

- `backend/` and `data/` are separate Poetry projects; `mcp-tools/` tests run in their own venv (`docs/development.md`).
- Required checks on `main` are job ids: renaming one needs a ruleset update in the same change (`docs/development.md`, "CI").
- `gh pr ready` cancels a run in flight; its cancelled required checks keep the PR BLOCKED until `gh run rerun`.
- Two concurrent e2e runs need their own ports (`docs/development.md`, "Browser tests").

## Changes production, costs money or writes live data: only on the owner's yes

- **Deploy apps** and **Deploy functions** workflows (`main` only; every run waits for the owner's approval in the `production` environment).
- Their laptop twins `./scripts/ship.sh` and `./scripts/deploy-mcp-tools.sh`.
- `./scripts/redeploy.sh` rolls the apps to existing images; `./scripts/build-push.sh` runs a billed build in the shared registry.
- `./infra/deploy.sh` runs Bicep and writes the `.env` secrets to Azure; it defaults its image tag to local `HEAD`: pass the deployed SHA.
- `./scripts/setup-github-deploy.sh`, `setup-github-apps-deploy.sh` and `setup-acr-purge.sh` change identities, role assignments, the `production` environment, repo secrets or the registry (`acr purge` deletes permanently).
- `deploy-functions.sh`, `ci-azure-login.sh` and `wait-healthy.sh` act on Azure and run only inside the workflows.
- `data/populate_index.py` has no `__main__` guard: importing it, or any test that does, deletes all documents in the live index, then re-embeds and uploads every chunk. Never import `IndexCreator` in a test either.
- A merge deploys nothing. A `content/site-content.json` change needs both deploys on the same SHA (`deployment/README.md`).

## Security invariants

- Keep emails and Azure tenant, subscription, client and resource ids out of the repo, PR text and logs: the repo is public, so run logs are too. The workflows hold the Azure ids as secrets, not variables.
- `ca-portfolio-backend` has internal ingress only, so the browser reaches it through `server.js` alone. Never give it external ingress.
- Error text from the model provider, the search or the blog API never reaches the browser, a tool result or a log: it can carry keys, hosts or the visitor's message.
- Only fixed texts (`GENERIC_RUN_ERROR`, `SEARCH_UNAVAILABLE`) and the exception type plus HTTP status go out. `SafeErrorAgent` (`backend/agent/safe_errors.py`) keeps an `ag-ui-langgraph` bump safe.
- No visitor message or reply is stored or logged.
- The blog identity `id-portfolio-blogread` holds no Azure role; `backend/blog/media.py` fetches only https URLs on exact hosts in `BLOG_MEDIA_HOSTS`, never follows redirects and checks the content type, because the signed URL comes from another service.
- `server.js` rate-limits `/api/copilotkit` runs, `/api/warmup` and `/api/blog/*`.
- `python main.py` and `server.js` listen on loopback unless `HOST` is set; the images listen on all interfaces.

## Gotchas

- `backend/agent/system_prompt.md` is the model's only source for tool descriptions: edit it when a tool is added, renamed or changed. A frontend tool's own `description` is not read.
- The agent needs `reasoning_effort="none"` on `gpt-5.6-luna`: the model returns 400 on tool calls without it.
- Page text comes only from `content/site-content.json` through `frontend/src/lib/content.js` (zod schema); never import the JSON directly.
- `frontend/Dockerfile` must copy every local module `server.js` imports (`scripts/tests/test_frontend_image.py` fails otherwise). `routeLookup.js` reads own properties only, so a name such as `constructor` is never a route.
- `frontend/package.json` `overrides.zod` and the `dependabot.yml` ignore of `@copilotkit/*` `>=1.85.0` belong together: `docs/development.md`, "Dependencies".
- `e2e_backend/` stays outside `backend/` because the backend image copies all of `backend/`. Playwright CSS locators live in `e2e/selectors.js`.
- `scripts/rules/` and the CI job `rules`, which the shared rules name, do not exist here yet.

<!-- shared:start -->
## Shared rules (identical in every repo; never edit here)

Copied from the owner's template. The `shared-block` rule fails CI when this block differs from it.

- **Ownership:** keep the code maintainable, secure and free of bugs and duplication. Fix tech debt you meet in the files you touch.
- **Tickets:** work only the ticket assigned to you; one ticket is one PR. `In Progress` from start until merge, `Done` after merge and cleanup.
- **Jira comments:** 1 or 2 short bullets, only for a decision, a question, a blocker, an approval or review verdict, a PR link, a deploy run id, what shipped, or where you stopped mid-work. Start with your agent name, such as `[Claude Coding Agent]` or `[Devin Coding Agent]`. Detail goes in the PR or spec.
- **Questions for the owner:** one exact question on the ticket; keep working on what does not depend on it.
- **Git:** work on a feature branch. Never push to `main`, force-push, rebase or reset a shared branch, or delete a branch you did not create. Commit messages: 2 lines at most, no trailer. PR titles and descriptions never mention Claude Code or link a session.
- **Merging:** workers never merge, approve or review. Hand over the PR URL and wait.
- **PR size:** at most 25 changed files and 5000 changed lines (lockfiles, fixtures, generated files and `docs/` excluded). Only the owner sets the label `size-override`.
- **PR flow:** open a draft, run `scripts/ci-local.sh` until it passes, then wait for CI, the security checks and the automated review, and fix or answer every comment. A visible change carries a screenshot or short video when you cannot offer a local run.
- **Tests first:** run each behaviour's failing test before the code. Each test must catch a bug no other test catches; remove one that does not. Prove a removal once in the PR description, not with a test. Tests that something is refused stay.
- **Comments in code:** the default is none. Keep one only for a reason the code cannot show (a constraint, a security reason, a workaround with its source). In every file you edit, delete the others and redundant tests, in a separate commit. If a file's comment count grows, the PR description needs a line `Comments: <path>: <reason>`.
- **Specs and plans:** a non-trivial ticket has a spec in `docs/specs/` and a plan in `docs/plans/` (`YYYY-MM-DD-slug.md`, same slug), merged as a docs-only PR before the code. Never move a merged one; the code PR sets `Status: done (PR #n)` in its header.
- **Nothing sensitive in the repo:** no secret, key or `.env` file, here or on a ticket. No Azure resource, subscription, tenant or client id, non-public host or open weakness; those go on the ticket only.
- **Dependencies:** only the repo's package manager, inside the repo. Never relax the 14-day release cooldown.
- **Deploys and cloud changes:** only on the owner's explicit yes for that one run. Never approve a waiting deployment.
- **Machine-checked rules:** `scripts/rules/run.sh` runs them, locally and in CI. Fix what a rule reports; never bypass or weaken it.
- **Docs:** every PR updates the docs it makes untrue. Edit `AGENTS.md`; `CLAUDE.md` only imports it.
<!-- shared:end -->
