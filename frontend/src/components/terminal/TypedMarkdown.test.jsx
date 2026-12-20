import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TypedMarkdown from './TypedMarkdown';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const tick = (ms) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('TypedMarkdown', () => {
  it('calls onSettled once, only after the text is final and fully revealed', () => {
    const onSettled = vi.fn();
    const { rerender } = render(<TypedMarkdown text="one two" isFinal={false} onSettled={onSettled} />);
    tick(500);
    expect(onSettled).not.toHaveBeenCalled();
    rerender(<TypedMarkdown text="one two" isFinal onSettled={onSettled} />);
    tick(0);
    expect(onSettled).toHaveBeenCalledTimes(1);
    tick(500);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });
});
