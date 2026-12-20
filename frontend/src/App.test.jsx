import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { AgentUIProvider } from './context/AgentUIContext';

vi.mock('./components/FredbotPanel', () => ({ default: () => <div>fredbot stub</div> }));
vi.mock('./components/AgentTools', () => ({ default: () => null }));

const renderAt = (path) => {
  window.history.pushState({}, '', path);
  return render(
    <AgentUIProvider>
      <App />
    </AgentUIProvider>,
  );
};

beforeEach(() => {
  Element.prototype.scrollIntoView.mockClear();
});

describe('App routes', () => {
  it.each(['/projects/nope', '/missing'])('%s shows the not-found page', async (path) => {
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  });

});
