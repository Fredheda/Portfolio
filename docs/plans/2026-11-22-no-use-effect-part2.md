# No effects in components, part 2 (PW-81): plan

For agentic workers: run inline (`superpowers:executing-plans`), task by task. Flip each `- [ ]` to `- [x]` when its step is done.

**Goal:** move the last 18 effect calls into `frontend/src/lib/effects/` (or remove them) and delete the lint baseline. Behaviour unchanged.

**Architecture:** five new hook modules in `src/lib/effects/`; two derived-state effects in `FredbotPanel` become render logic; `useHashScroll` moves into the folder; `effectBaseline` is deleted.

**Tech Stack:** React 18.3.1, Vite 7, ESLint 9 flat config, vitest 5 with jsdom, `@testing-library/react` 16, react-router-dom 7.

**Spec:** `docs/specs/2026-11-22-no-use-effect.md`

Status: planned

## TL;DR

- Ships one PR: 18 calls gone from components, no baseline, rule on for all of `frontend/src`.
- Owner actions: the local-run-or-merge choice on the code PR.
- No cost: no paid API, no Azure resource, no new dependency.
- 24 files counted (limit 25; `docs/` excluded).
- Takes both #145 review advisories: an `AGENTS.md` line, and a two-line block comment case in the no-`eslint-disable` test.
- Risk: the chat panel. Existing `FredbotPanel`, `ThinkingSequence` and `TypedMarkdown` tests stay unchanged and must pass; one test is added.

## Architecture schematic

Source: `docs/plans/diagrams/2026-11-22-no-use-effect-part2.mmd`. Green new, amber changed, grey unchanged.

```mermaid
flowchart TB
  subgraph browser[Browser]
    callers[FredbotPanel, terminal, Diagram, blog pages and hooks]:::changed
    old[Effect hooks in src/lib/effects from part 1]:::unchanged
    new[New hooks: scrollAndFocus, useAbortable, useSubscription, useOnceWhen, useSequencePlayback]:::new
  end
  subgraph web[Web app]
    server[server.js: warmup, blog proxy, agent runtime]:::unchanged
  end
  subgraph external[Libraries]
    agent[CopilotKit agent events]:::unchanged
    mermaid[Mermaid]:::unchanged
  end
  subgraph lint[Lint and tests]
    cfg[eslint.config.js: baseline removed]:::changed
    fixture[noEffects.test.js]:::changed
  end
  callers -->|calls| new
  callers -->|calls| old
  new -->|subscribes| agent
  callers -->|renders| mermaid
  new -->|runs requests to| server
  cfg -->|errors outside src/lib/effects| callers
  fixture -->|lints with| cfg
  linkStyle 0,2,4 stroke:#15803d
  linkStyle 1,3 stroke:#6b7280
  linkStyle 5,6 stroke:#b45309
  legend[Legend: green new, amber changed, grey unchanged]:::unchanged
  classDef new fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef changed fill:#fef3c7,stroke:#b45309,color:#451a03
  classDef unchanged fill:#e5e7eb,stroke:#6b7280,color:#1f2937
```

## Decisions that differ from the spec (specialist: approve or reject)

| Spec | Plan | Why |
|---|---|---|
| Section 5: `effectBaseline` stays as an empty array | Array, override and export are deleted | Ticket: "no baseline left". The fixture test asserts directly that no file outside the folder names an effect hook. |
| Section 3 candidates `useAsyncData(load, key)`, `useWidget(mount)` | One `useAbortable(task)` returning `retry` | All four uses (two blog pages, blog link, Mermaid) are "start, cancel on change". The callers keep their own state. |
| Section 3: no generic lifecycle wrapper, no `useMount` | `useAbortable(task)` and `useOnceWhen(condition, callback)` are generic | Each names one behaviour (cancel on change, fire once). Open: the owner decides (question 741). |
| Section 3 candidate `useController(create)` | `useSequencePlayback(buildSequence, loop, onDone)` | Names what it does. |
| One hook per file | `scrollAndFocus.js` holds five small DOM hooks, one test file | The PR stays at or under 25 files. |
| `useHashScroll` shape open | Moved unchanged into `scrollAndFocus.js` | It is a DOM sync. |

## The 18 calls

| File | Call | Result |
|---|---|---|
| `components/FredbotPanel.jsx` | clear wait indicator on reply | removed: the render condition already hides it |
| `components/FredbotPanel.jsx` | end intro wait | removed: `showIntro` computed in render |
| `components/FredbotPanel.jsx` | `RUN_ERROR` subscription | `useSubscription` |
| `components/FredbotPanel.jsx` | warm-up ping | removed: a ref callback on the panel element sends it |
| `components/FredbotPanel.jsx` | scroll log to bottom | `useScrollToBottom` |
| `components/FredbotPanel.jsx` | focus input | `useFocusWhen` |
| `components/terminal/TypedMarkdown.jsx` | follow reply | `useFollowBottom` |
| `components/terminal/TypedMarkdown.jsx` | `onSettled` once | `useOnceWhen` |
| `components/terminal/ThinkingSequence.jsx` | `onDone` ref, animation loop | `useSequencePlayback` (2 calls) |
| `components/terminal/ThinkingSequence.jsx` | follow log | `useFollowBottom` |
| `components/Diagram.jsx` | Mermaid render | `useAbortable` |
| `lib/useHashScroll.js` | hash scroll | moved to `lib/effects/scrollAndFocus.js` |
| `lib/useBlogAvailable.js` | request with retries | `useAbortable` |
| `lib/useToolTimings.js` | tool events | `useSubscription` |
| `pages/BlogIndex.jsx` | list request | `useAbortable` |
| `pages/BlogPost.jsx` | scroll on slug change | `useScrollToTopOn` |
| `pages/BlogPost.jsx` | post request | `useAbortable` |

## Global constraints

- No new dependency. No new comment. Edit with Edit and Write only.
- Branch `pw81-no-use-effect`, own worktree: `git -C Portfolio worktree add ../.worktrees/Portfolio-pw81-no-use-effect -b pw81-no-use-effect origin/main`, then `npm ci` in `frontend/`.
- Run npm from `frontend/`.
- Commits: feature (Tasks 1 to 7), cleanup (Task 8), docs status (Task 9). 2 lines max, no trailer.

## Task 1: Fixture test (red)

**Files:** Modify `frontend/src/lint/noEffects.test.js`.

- [ ] **Step 1:** delete the line `import { effectBaseline } from '../../eslint.config.js';`.
- [ ] **Step 2:** replace `const BANNED_RULES = new Set(['no-restricted-imports', 'no-restricted-syntax']);` with:

```js
const BANNED_RULES = new Set(['no-restricted-imports', 'no-restricted-syntax']);
const DISABLES = [
  /\/\/[^\n]*eslint-disable[^\n]*no-restricted-(imports|syntax)/,
  /\/\*\s*eslint-disable(?:(?!\*\/)[\s\S])*?no-restricted-(imports|syntax)/,
];
const disablesEffectRules = (code) => DISABLES.some((pattern) => pattern.test(code));
```

- [ ] **Step 3:** replace the last two tests (`lists exactly the files that still call an effect hook` and `has no eslint-disable for the effects rules in src`) with:

```js
  it('names no effect hook outside src/lib/effects', () => {
    const withHook = sourceFiles.filter((path) => HOOK.test(readFileSync(path, 'utf8'))).map(relativePath);
    expect(withHook).toEqual([]);
  });

  it.each([
    ['line', '// eslint-disable-next-line no-restricted-syntax\n'],
    ['one-line block', '/* eslint-disable no-restricted-imports */\n'],
    ['two-line block', '/* eslint-disable\n   no-restricted-imports */\n'],
  ])('spots a %s eslint-disable of the effects rules', (_, code) => {
    expect(disablesEffectRules(code)).toBe(true);
  });

  it('has no eslint-disable for the effects rules in src', () => {
    const offenders = sourceFiles.filter((path) => disablesEffectRules(readFileSync(path, 'utf8'))).map(relativePath);
    expect(offenders).toEqual([]);
  });
```

- [ ] **Step 4:** show the two-line case failing against the old pattern. Temporarily set `DISABLES` to `[/eslint-disable[^\n]*no-restricted-(imports|syntax)/]`, run `npx vitest run src/lint`, expect FAIL `spots a two-line block eslint-disable`. Restore `DISABLES`.
- [ ] **Step 5:** `npx vitest run src/lint`. Expected: FAIL only in `names no effect hook outside src/lib/effects`, listing 9 files.

## Task 2: Scroll, focus, once and subscription hooks

**Files:** Create `src/lib/effects/scrollAndFocus.js` + `.test.jsx`, `useOnceWhen.js` + `.test.jsx`, `useSubscription.js` + `.test.jsx`.

- [ ] **Step 1:** write the three tests.

`frontend/src/lib/effects/scrollAndFocus.test.jsx`:

```jsx
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFocusWhen, useFollowBottom, useHashScroll, useScrollToBottom, useScrollToTopOn } from './scrollAndFocus';

const box = (scrollTop) => ({ current: { scrollHeight: 500, clientHeight: 100, scrollTop, scrollTo: vi.fn() } });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('scroll and focus hooks', () => {
  it('scrolls the window to the top at mount and when the key changes', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { rerender } = renderHook(({ id }) => useScrollToTopOn(id), { initialProps: { id: 'a' } });
    rerender({ id: 'a' });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    rerender({ id: 'b' });
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it('scrolls a container smoothly to its bottom when the key changes', () => {
    const ref = box(0);
    const { rerender } = renderHook(({ id }) => useScrollToBottom(ref, id), { initialProps: { id: 1 } });
    rerender({ id: 2 });
    expect(ref.current.scrollTo).toHaveBeenCalledTimes(2);
    expect(ref.current.scrollTo).toHaveBeenLastCalledWith({ top: 500, behavior: 'smooth' });
  });

  it('follows the bottom only while the reader is near it', () => {
    const near = box(350);
    const far = box(0);
    renderHook(() => useFollowBottom(near, 1));
    renderHook(() => useFollowBottom(far, 1));
    expect(near.current.scrollTo).toHaveBeenCalledWith({ top: 500 });
    expect(far.current.scrollTo).not.toHaveBeenCalled();
  });

  it('focuses without scrolling once active', () => {
    const ref = { current: { focus: vi.fn() } };
    const { rerender } = renderHook(({ active }) => useFocusWhen(ref, active), { initialProps: { active: false } });
    expect(ref.current.focus).not.toHaveBeenCalled();
    rerender({ active: true });
    expect(ref.current.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('scrolls to the element named by the hash, without animation for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const target = document.body.appendChild(document.createElement('div'));
    target.id = 'work';
    target.scrollIntoView = vi.fn();
    renderHook(() => useHashScroll(), {
      wrapper: ({ children }) => <MemoryRouter initialEntries={['/#work']}>{children}</MemoryRouter>,
    });
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });
});
```

`frontend/src/lib/effects/useOnceWhen.test.jsx`:

```jsx
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useOnceWhen } from './useOnceWhen';

describe('useOnceWhen', () => {
  it('calls the latest callback once, when the condition first holds', () => {
    const early = vi.fn();
    const late = vi.fn();
    const { rerender } = renderHook(({ when, callback }) => useOnceWhen(when, callback), {
      initialProps: { when: false, callback: early },
    });
    rerender({ when: true, callback: late });
    rerender({ when: false, callback: late });
    rerender({ when: true, callback: late });
    expect(early).not.toHaveBeenCalled();
    expect(late).toHaveBeenCalledTimes(1);
  });
});
```

`frontend/src/lib/effects/useSubscription.test.jsx`:

```jsx
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSubscription } from './useSubscription';

describe('useSubscription', () => {
  it('subscribes once, resubscribes on a new source and unsubscribes on unmount', () => {
    const stopFirst = vi.fn();
    const stopSecond = vi.fn();
    const first = vi.fn(() => stopFirst);
    const second = vi.fn(() => stopSecond);
    const { rerender, unmount } = renderHook(({ subscribe }) => useSubscription(subscribe), {
      initialProps: { subscribe: first },
    });
    rerender({ subscribe: first });
    expect(first).toHaveBeenCalledTimes(1);
    rerender({ subscribe: second });
    expect(stopFirst).toHaveBeenCalledTimes(1);
    unmount();
    expect(stopSecond).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2:** `npx vitest run src/lib/effects`. Expected: the three new files FAIL with "Failed to resolve import".
- [ ] **Step 3:** write the hooks.

`frontend/src/lib/effects/scrollAndFocus.js`:

```js
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const NEAR_BOTTOM_PX = 64;

export function useScrollToTopOn(key) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
}

export function useScrollToBottom(containerRef, key) {
  useEffect(() => {
    containerRef.current?.scrollTo({ top: containerRef.current.scrollHeight, behavior: 'smooth' });
  }, [containerRef, key]);
}

export function useFollowBottom(containerRef, tick) {
  useEffect(() => {
    const container = containerRef?.current;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom <= NEAR_BOTTOM_PX) {
      container.scrollTo({ top: container.scrollHeight });
    }
  }, [containerRef, tick]);
}

export function useFocusWhen(ref, active) {
  useEffect(() => {
    if (active) ref.current?.focus({ preventScroll: true });
  }, [ref, active]);
}

export function useHashScroll() {
  const { hash, key } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [hash, key]);
}
```

`frontend/src/lib/effects/useOnceWhen.js`:

```js
import { useEffect, useRef } from 'react';

export function useOnceWhen(condition, callback) {
  const firedRef = useRef(false);

  useEffect(() => {
    if (condition && !firedRef.current) {
      firedRef.current = true;
      callback?.();
    }
  }, [condition, callback]);
}
```

`frontend/src/lib/effects/useSubscription.js`:

```js
import { useEffect } from 'react';

export function useSubscription(subscribe) {
  useEffect(() => subscribe(), [subscribe]);
}
```

- [ ] **Step 4:** `npx vitest run src/lib/effects`. Expected: PASS.

## Task 3: `useAbortable` and `useSequencePlayback`

**Files:** Create `src/lib/effects/useAbortable.js` + `.test.jsx`, `useSequencePlayback.js` + `.test.jsx`.

- [ ] **Step 1:** write the tests.

`frontend/src/lib/effects/useAbortable.test.jsx`:

```jsx
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAbortable } from './useAbortable';

describe('useAbortable', () => {
  it('runs again on retry or a new task, and aborts the run it replaces', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender, unmount } = renderHook(({ task }) => useAbortable(task), {
      initialProps: { task: first },
    });
    rerender({ task: first });
    expect(first).toHaveBeenCalledTimes(1);

    act(() => result.current());
    expect(first).toHaveBeenCalledTimes(2);
    expect(first.mock.calls[0][0].aborted).toBe(true);

    rerender({ task: second });
    expect(first.mock.calls[1][0].aborted).toBe(true);
    expect(second.mock.calls[0][0].aborted).toBe(false);

    unmount();
    expect(second.mock.calls[0][0].aborted).toBe(true);
  });
});
```

`frontend/src/lib/effects/useSequencePlayback.test.jsx`:

```jsx
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSequencePlayback } from './useSequencePlayback';

const batch = () => Array.from({ length: 30 }, (_, i) => ({ text: String(i), holdMs: [1, 1] }));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useSequencePlayback', () => {
  it('keeps appending batches and keeps at most 40 lines', async () => {
    const { result } = renderHook(() => useSequencePlayback(batch, true));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(result.current.lines).toHaveLength(40);
    expect(result.current.visibleCount).toBeLessThanOrEqual(40);
  });
});
```

- [ ] **Step 2:** `npx vitest run src/lib/effects`. Expected: the two new files FAIL with "Failed to resolve import".
- [ ] **Step 3:** write the hooks.

`frontend/src/lib/effects/useAbortable.js`:

```js
import { useCallback, useEffect, useState } from 'react';

export function useAbortable(task) {
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    task(controller.signal);
    return () => controller.abort();
  }, [task, attempt]);

  return useCallback(() => setAttempt((n) => n + 1), []);
}
```

`frontend/src/lib/effects/useSequencePlayback.js`:

```js
import { useEffect, useRef, useState } from 'react';

const MIN_HOLD_MS = 1000;
const MAX_HOLD_MS = 2000;
const MAX_RETAINED_LINES = 40;
const BATCH_PAUSE_MS = 250;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function useSequencePlayback(buildSequence, loop, onDone) {
  const [lines, setLines] = useState(() => buildSequence(!loop));
  const [visibleCount, setVisibleCount] = useState(0);
  const linesRef = useRef(lines);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    let cancelled = false;
    let currentLines = linesRef.current;
    let currentVisible = 0;

    async function revealFrom(sequence, fromIndex, toIndex) {
      for (let i = fromIndex; i < toIndex; i++) {
        if (cancelled) return;
        currentVisible = i + 1;
        setVisibleCount(currentVisible);
        const [minMs, maxMs] = sequence[i].holdMs;
        await pause(minMs + Math.random() * (maxMs - minMs));
      }
    }

    async function run() {
      await revealFrom(currentLines, 0, currentLines.length);
      if (cancelled) return;

      if (!loop) {
        await pause(MIN_HOLD_MS + Math.random() * (MAX_HOLD_MS - MIN_HOLD_MS));
        if (cancelled) return;
        onDoneRef.current();
      }

      while (!cancelled) {
        await pause(BATCH_PAUSE_MS);
        const nextBatch = buildSequence(false);
        const appendAt = currentLines.length;
        let combined = [...currentLines, ...nextBatch];
        let revealFromIndex = appendAt;

        if (combined.length > MAX_RETAINED_LINES) {
          const overflow = combined.length - MAX_RETAINED_LINES;
          combined = combined.slice(overflow);
          revealFromIndex = appendAt - overflow;
          currentVisible = Math.max(0, currentVisible - overflow);
          setVisibleCount(currentVisible);
        }

        currentLines = combined;
        linesRef.current = combined;
        setLines(combined);
        await revealFrom(combined, revealFromIndex, combined.length);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [loop, buildSequence]);

  return { lines, visibleCount };
}
```

- [ ] **Step 4:** `npx vitest run src/lib/effects`. Expected: PASS.

## Task 4: Terminal and Diagram

**Files:** Modify `components/terminal/TypedMarkdown.jsx`, `components/terminal/ThinkingSequence.jsx`, `components/Diagram.jsx` (under `frontend/src/`). Their tests do not change.

- [ ] **Step 1:** `TypedMarkdown.jsx`:
  - first import: `import { useMemo, useState } from 'react';` plus `import { useFollowBottom } from '../../lib/effects/scrollAndFocus';` and `import { useOnceWhen } from '../../lib/effects/useOnceWhen';`
  - delete `const NEAR_BOTTOM_PX = 64;` and `const settledFiredRef = useRef(false);`
  - replace both `useEffect` blocks with:

```js
  useFollowBottom(scrollContainerRef, revealed);
  useOnceWhen(isFinal && revealed >= tokens.length, onSettled);
```

- [ ] **Step 2:** `ThinkingSequence.jsx`:
  - first import becomes `import { useFollowBottom } from '../../lib/effects/scrollAndFocus';` and `import { useSequencePlayback } from '../../lib/effects/useSequencePlayback';` (no `react` import)
  - delete the constants `MIN_HOLD_MS`, `MAX_HOLD_MS`, `MAX_RETAINED_LINES` with their comments
  - replace everything from `const [lines, setLines]` down to the line before `return (` with:

```js
  const { lines, visibleCount } = useSequencePlayback(buildSequence, loop, onDone);
  useFollowBottom(scrollContainerRef, visibleCount);
```

- [ ] **Step 3:** `Diagram.jsx`: first import becomes `import { useCallback, useId, useState } from 'react';` plus `import { useAbortable } from '../lib/effects/useAbortable';`. Replace the `useEffect` block with:

```js
  useAbortable(
    useCallback(
      (signal) => {
        setSvg(null);
        setFailed(false);
        import('mermaid')
          .then(({ default: mermaid }) => {
            mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables: THEME });
            return mermaid.render(id, source);
          })
          .then((result) => {
            if (!signal.aborted) setSvg(result.svg);
          })
          .catch(() => {
            if (!signal.aborted) setFailed(true);
          });
      },
      [id, source],
    ),
  );
```

- [ ] **Step 4:** `npx vitest run src/components/terminal src/components/Diagram.test.jsx`. Expected: PASS.

## Task 5: FredbotPanel

**Files:** Modify `frontend/src/components/FredbotPanel.jsx`, `FredbotPanel.test.jsx`.

- [ ] **Step 1:** add to `FredbotPanel.test.jsx`, inside the `describe`:

```jsx
  it('does not replay the intro for a later message', async () => {
    const { rerender } = renderPanel();
    bootTerminal();
    const send = async (text) => {
      const input = screen.getByPlaceholderText('ask me anything...');
      fireEvent.change(input, { target: { value: text } });
      await act(async () => {
        fireEvent.keyDown(input, { key: 'Enter' });
      });
    };

    await send('first');
    copilot.agent.messages = [
      { id: '1', role: 'user', content: 'first' },
      { id: '2', role: 'assistant', content: 'one' },
    ];
    rerender(panel());
    fireEvent.click(screen.getByRole('button', { name: 'finish intro' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    copilot.agent.addMessage.mockImplementation((message) => {
      copilot.agent.messages = [...copilot.agent.messages, message];
    });
    await send('second');

    expect(screen.queryByRole('button', { name: 'finish intro' })).not.toBeInTheDocument();
  });
```

- [ ] **Step 2:** `npx vitest run src/components/FredbotPanel.test.jsx`. Expected: PASS (it pins current behaviour).
- [ ] **Step 3:** edit `FredbotPanel.jsx`.
  - first import: `import { useCallback, useRef, useState } from 'react';`
  - add imports:

```js
import { useFocusWhen, useScrollToBottom } from '../lib/effects/scrollAndFocus';
import { useSubscription } from '../lib/effects/useSubscription';
```

  - after `const busy = ...` add:

```js
  const showIntro = introWaitActive && !(pendingAssistantContentStarted && !sequenceActive);
```

  - delete the first two `useEffect` blocks (with the `eslint-disable-next-line react-hooks/exhaustive-deps` line and the comment above the second)
  - replace the `RUN_ERROR` `useEffect` with:

```js
  useSubscription(
    useCallback(
      () =>
        agent?.subscribe({
          onRunErrorEvent: () => {
            waitTimersRef.current.forEach(clearTimeout);
            waitTimersRef.current = [];
            setWaitStage('none');
            setSequenceActive(false);
            setIntroWaitActive(false);
            setReplySettled(true);
          },
        }).unsubscribe,
      [agent],
    ),
  );
```

  - replace the warm-up, scroll and focus `useEffect` blocks with:

```js
  const warmUp = useCallback((panel) => {
    if (panel) fetch('/api/warmup').catch(() => {});
  }, []);

  useScrollToBottom(logRef, `${turns.length}:${sequenceActive}`);
  useFocusWhen(inputRef, booted && !busy && interacted);
```

  - in the JSX, the panel element `<div className="overflow-hidden rounded-2xl ...">` gets `ref={warmUp}`. The ref callback is stable, so it pings once per mount. The existing test "pings the warm-up endpoint on mount" stays unchanged.

  - in `sendMessage`, replace the `if (!hasSentFirstMessage) { ... }` block with:

```js
    setIntroWaitActive(!hasSentFirstMessage);
    if (!hasSentFirstMessage) {
      setHasSentFirstMessage(true);
      setSequenceActive(true);
    }
```

  - in the JSX: `{introWaitActive && (` becomes `{showIntro && (`; `{!introWaitActive && busy &&` becomes `{!showIntro && busy &&`
- [ ] **Step 4:** prove the new test guards the reset: temporarily change `setIntroWaitActive(!hasSentFirstMessage);` to `if (!hasSentFirstMessage) setIntroWaitActive(true);`, run `npx vitest run src/components/FredbotPanel.test.jsx`, expect FAIL `does not replay the intro for a later message`. Restore.
- [ ] **Step 5:** same command. Expected: PASS.

## Task 6: Hooks, blog pages, Home

**Files:** under `frontend/src/`: modify `lib/useBlogAvailable.js`, `lib/useToolTimings.js`, `pages/BlogIndex.jsx`, `pages/BlogPost.jsx`, `pages/Home.jsx`; delete `lib/useHashScroll.js`.

- [ ] **Step 1:** `useBlogAvailable.js`: imports `import { useCallback, useState } from 'react';` and `import { useAbortable } from './effects/useAbortable';`. Replace the `useEffect` block with:

```js
  useAbortable(
    useCallback((signal) => {
      let timer;
      signal.addEventListener('abort', () => clearTimeout(timer));
      const ask = (retry) => {
        listPosts({ limit: 1, signal }).then(
          (page) => setAvailable(page.items.length > 0),
          (error) => {
            if (signal.aborted || error?.off || retry >= RETRY_DELAYS_MS.length) return;
            timer = setTimeout(() => ask(retry + 1), RETRY_DELAYS_MS[retry]);
          },
        );
      };
      ask(0);
    }, []),
  );
```

- [ ] **Step 2:** `useToolTimings.js`: imports `import { useCallback, useRef, useState } from 'react';` and `import { useSubscription } from './effects/useSubscription';`. Replace the `useEffect` block with:

```js
  useSubscription(
    useCallback(
      () =>
        agent?.subscribe({
          onToolCallStartEvent: ({ event }) => {
            startedAt.current.set(event.toolCallId, Date.now());
          },
          onToolCallResultEvent: ({ event }) => {
            const start = startedAt.current.get(event.toolCallId);
            if (start === undefined) return;
            startedAt.current.delete(event.toolCallId);
            setTimings((previous) => new Map(previous).set(event.toolCallId, Date.now() - start));
          },
        }).unsubscribe,
      [agent],
    ),
  );
```

- [ ] **Step 3:** `BlogIndex.jsx`: imports `import { useCallback, useState } from 'react';` and `import { useAbortable } from '../lib/effects/useAbortable';`. Delete `const [attempt, setAttempt] = useState(0);`. Replace the `useEffect` block with:

```js
  const retry = useAbortable(
    useCallback(
      (signal) => {
        setState({ status: 'loading', items: [], next: null });
        setMoreFailed(false);
        listPosts({ tag, signal }).then(
          (page) =>
            setState({ status: page.items.length ? 'ready' : 'empty', items: page.items, next: page.nextCursor ?? null }),
          (error) => {
            if (error?.name !== 'AbortError') setState({ status: 'error', items: [], next: null });
          },
        );
      },
      [tag],
    ),
  );
```

  and `onClick={() => setAttempt((n) => n + 1)}` becomes `onClick={retry}`.

- [ ] **Step 4:** `BlogPost.jsx`: imports `import { useCallback, useState } from 'react';`, `import { useScrollToTopOn } from '../lib/effects/scrollAndFocus';`, `import { useAbortable } from '../lib/effects/useAbortable';`. Delete `const [attempt, setAttempt] = useState(0);`. Replace both `useEffect` blocks with:

```js
  useScrollToTopOn(slug);

  const retry = useAbortable(
    useCallback(
      (signal) => {
        if (!valid) {
          setState({ status: 'not_found', post: null });
          return;
        }
        setState({ status: 'loading', post: null });
        getPost(slug, signal).then(
          (post) => setState({ status: 'ready', post }),
          (error) => {
            if (error?.name === 'AbortError') return;
            setState({ status: error?.kind === 'not_found' ? 'not_found' : 'error', post: null });
          },
        );
      },
      [slug, valid],
    ),
  );
```

  and `onClick={() => setAttempt((n) => n + 1)}` becomes `onClick={retry}`.

- [ ] **Step 5:** `Home.jsx`: import becomes `import { useHashScroll } from '../lib/effects/scrollAndFocus';`. From the repo root: `git rm frontend/src/lib/useHashScroll.js`.
- [ ] **Step 6:** `npm test`. Expected: all PASS. A failing `names no effect hook outside src/lib/effects` lists a missed file.

## Task 7: Remove the baseline; docs; commit

**Files:** `frontend/eslint.config.js`, `docs/development.md`, `AGENTS.md`, `docs/specs/2026-11-22-no-use-effect.md`.

- [ ] **Step 1:** `eslint.config.js`: delete `const effectBaseline = [...]`, `const effectBaselineOverride = {...};`, `export { effectBaseline };` and the `effectBaselineOverride,` entry in `defineConfig`.
- [ ] **Step 2:** `npm run lint`. Expected: no errors.
- [ ] **Step 3:** `docs/development.md`, section "Effects": replace the intro paragraph with:

```markdown
Components do not call `useEffect`, `useLayoutEffect` or `useInsertionEffect`; ESLint fails on them (`frontend/eslint.config.js`). Effects live only in named hooks in `frontend/src/lib/effects/`. Use this table instead of an effect:
```

  and replace the last three table rows with:

```markdown
| subscribe to an external store or agent | `useSubscription(subscribe)` with a `useCallback` subscribe that returns the unsubscribe |
| fetch or load when something shows or changes | `const retry = useAbortable(task)` with a task taking an `AbortSignal` and honouring it; wrap the task in `useCallback`, or it runs again on every render |
| scroll or focus in step with state | `useScrollToTopOn`, `useScrollToBottom`, `useFollowBottom`, `useFocusWhen`, `useHashScroll` (`scrollAndFocus.js`) |
| call something once when a condition holds | `useOnceWhen(condition, callback)` |
```

- [ ] **Step 4:** `AGENTS.md`, "### Frontend", add as the last bullet:

```markdown
- Effect hooks are banned outside `frontend/src/lib/effects/` (ESLint `no-restricted-imports` and `no-restricted-syntax`); what to use instead: `docs/development.md`, "Effects".
```

- [ ] **Step 5:** spec `docs/specs/2026-11-22-no-use-effect.md`:
  - header: the `Plan:` line becomes `` Plan: `docs/plans/2026-11-22-no-use-effect-part1.md`, `docs/plans/2026-11-22-no-use-effect-part2.md` ``
  - section 0: `Part 2 empties the baseline.` becomes `Part 2 deletes the baseline.`
  - section 2: delete the `effectBaselineOverride` object from the code block, and in the rules list replace "`effectsFolder` and `effectBaselineOverride` keep" with "`effectsFolder` keeps" and "No file in those two sets" with "No file in the folder"; "inside the folder and baseline too" becomes "inside the folder too"
  - section 4: replace the three "kept for part 2" rows with the four rows of Step 3
  - section 5: the paragraph starting `Part 2 (PW-81):` becomes `Part 2 (PW-81): converts or moves the 18 remaining calls and deletes the baseline; the fixture test checks that no effect hook is named outside the folder. Hook names in the part 2 plan replace the candidates in section 3.`
- [ ] **Step 6:** `npm run lint && npm test && npm run e2e` (ports per `docs/development.md`, "Browser tests"). Expected: all PASS.
- [ ] **Step 7:** commit (git commands here and below run from the repo root):

```bash
git add frontend/src frontend/eslint.config.js docs/development.md AGENTS.md docs/specs/2026-11-22-no-use-effect.md
git commit -m "PW-81: move the last effects into src/lib/effects and drop the baseline"
```

**Owner-runnable check** (`cd frontend && npm run dev` with the backend running): ask fredbot twice (intro plays once; reply types out and the log follows); clear; open a project with "For engineers" on (diagram draws); open `/blog`, a tag, a post; click a header link from the post (scrolls to the section).

## Task 8: Comment cleanup commit

**Files:** the files edited above.

- [ ] **Step 1:** edit the comments as listed. In the four components and two hooks below, every comment not named as kept is deleted. In the other edited files, delete a comment that restates the code, narrates a change or names a ticket.
  - `ThinkingSequence.jsx`: keep none of the old blocks; add one line above the component: `// The parent keeps this one instance mounted from intro to wait: a second instance would visibly wipe and restart the log.`
  - `TypedMarkdown.jsx`: the `Each token is a word` block.
  - `Diagram.jsx`: `Site palette` line; in the component header keep only `// Mermaid is heavy: imported only when a diagram first renders.`; keep the sanitised-svg line.
  - `FredbotPanel.jsx`: add above `showIntro`: `// Unmounting the intro before it ends skips onDone, which would leave the reply hidden and no prompt.`; add above `useSubscription`: `// A failed run sends no reply, so only this gives the prompt back.`; keep the focus reason and the cold-start reason (move it above `warmUp`, one line: `// Warm-up ping: the backend scales to zero and needs a cold start (agent build, MCP tools) before it answers.`), and the token-delta reason above `useScrollToBottom` (`// Not keyed on content length: every token delta would fight a manual scroll-up.`).
  - `useToolTimings.js`: header becomes `// Frontend tools send no result event, so they never get a time.`
  - `useBlogAvailable.js`: header keeps the cold-API reason and "an empty list or a 404 is an answer, not a failure".
- [ ] **Step 2:** `npm run lint && npm test`. Expected: PASS.
- [ ] **Step 3:** `git add frontend/src && git commit -m "PW-81: comment cleanup in edited files"`

## Task 9: Status and PR

- [ ] **Step 1:** branch audit (`auditing-branch-changes`), then `./scripts/ci-local.sh`, push, `gh pr create --draft`. The PR description holds "The 18 calls" table and the `Comments:` lines.
- [ ] **Step 2:** set the spec header to `Status: done (PR #145, PR #n)` with this PR's number, and this plan's to `Status: done (PR #n)`; commit `PW-81: spec and plan status`; push.
- [ ] **Step 3:** follow the workspace loop (draft checks, `gh pr ready`, watch, hand over).
