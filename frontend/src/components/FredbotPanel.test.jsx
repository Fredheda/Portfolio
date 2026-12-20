import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatThreadProvider } from '../context/ChatThreadContext';
import { content } from '../lib/content';
import FredbotPanel from './FredbotPanel';

// Recovery from a failed run (the agent subscription) is covered by the
// browser suite's model-failure test, which fails the real stack.
const copilot = vi.hoisted(() => ({
  agent: {
    messages: [],
    isRunning: false,
    addMessage: vi.fn(),
    setMessages: vi.fn(),
    subscribe: vi.fn(),
  },
  subscribers: [],
  runAgent: vi.fn(),
}));

vi.mock('@copilotkit/react-core/v2', () => ({
  useAgent: () => ({ agent: copilot.agent }),
  useCopilotKit: () => ({ copilotkit: { runAgent: copilot.runAgent } }),
}));
// The animated fake log is stubbed. The stub's button stands in for the intro finishing (ThinkingSequence calls onDone).
vi.mock('./terminal/ThinkingSequence', () => ({
  default: ({ onDone }) => (
    <div>
      [thinking sequence]
      {onDone && <button onClick={onDone}>finish intro</button>}
    </div>
  ),
}));

const resetThread = vi.fn();

const panel = () => (
  <ChatThreadProvider resetThread={resetThread}>
    <FredbotPanel />
  </ChatThreadProvider>
);

const renderPanel = () => render(panel());

const bootTerminal = () =>
  act(() => {
    vi.advanceTimersByTime(900);
  });

beforeEach(() => {
  vi.useFakeTimers();
  copilot.agent.messages = [];
  copilot.agent.isRunning = false;
  copilot.agent.addMessage.mockReset();
  copilot.agent.setMessages.mockReset();
  copilot.subscribers = [];
  copilot.agent.subscribe.mockReset().mockImplementation((subscriber) => {
    copilot.subscribers.push(subscriber);
    return { unsubscribe: () => {} };
  });
  copilot.runAgent.mockReset().mockResolvedValue(undefined);
  resetThread.mockReset();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('FredbotPanel', () => {
  it('ignores an empty message', async () => {
    renderPanel();
    bootTerminal();
    const input = screen.getByPlaceholderText('ask me anything...');

    fireEvent.change(input, { target: { value: '   ' } });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });

    expect(copilot.agent.addMessage).not.toHaveBeenCalled();
    expect(copilot.runAgent).not.toHaveBeenCalled();
  });

  it('sends a suggestion when its chip is clicked, then disables the chips while busy', async () => {
    renderPanel();
    bootTerminal();
    const [first] = content.fredbot.suggestions;

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: first }));
    });

    expect(copilot.agent.addMessage).toHaveBeenCalledWith(expect.objectContaining({ role: 'user', content: first }));
    expect(copilot.runAgent).toHaveBeenCalledTimes(1);
    for (const text of content.fredbot.suggestions) {
      expect(screen.getByRole('button', { name: text })).toBeDisabled();
    }
  });

  // The browser suite hits this only because its scripted model answers
  // faster than the intro plays; this pins it without relying on that.
  it('shows a first reply that arrives before the intro has finished, once the intro ends', async () => {
    const { rerender } = renderPanel();
    bootTerminal();
    const input = screen.getByPlaceholderText('ask me anything...');
    fireEvent.change(input, { target: { value: 'hello there' } });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });

    // The reply streams in while the intro is still playing.
    copilot.agent.messages = [
      { id: '1', role: 'user', content: 'hello there' },
      { id: '2', role: 'assistant', content: 'hi back' },
    ];
    rerender(panel());
    // The intro keeps playing: unmounting it now would skip its onDone.
    fireEvent.click(screen.getByRole('button', { name: 'finish intro' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByRole('button', { name: 'finish intro' })).not.toBeInTheDocument();
    expect(screen.getByText('hi back')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('ask me anything...')).toBeInTheDocument();
  });
});
