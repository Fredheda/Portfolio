import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import Footer from './Footer';

const renderFooter = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>,
  );

beforeEach(() => {
  window.scrollTo.mockClear();
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
});

describe('Footer', () => {
  it('shows the back-to-top button only after scrolling, and scrolls to the top', () => {
    renderFooter();
    expect(screen.queryByLabelText('Back to top')).not.toBeInTheDocument();

    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 700, configurable: true });
      fireEvent.scroll(window);
    });

    fireEvent.click(screen.getByLabelText('Back to top'));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });
});
