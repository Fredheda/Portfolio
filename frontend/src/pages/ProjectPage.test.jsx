import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Link, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { content } from '../lib/content';
import ProjectPage from './ProjectPage';

vi.mock('../components/Diagram', () => ({ default: ({ source }) => <pre data-testid="diagram">{source}</pre> }));

const byId = (id) => content.projects.find((p) => p.id === id);
const podcasts = byId('paper-podcasts');

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/projects/tfl-mcp-server">to tfl</Link>
      <Routes>
        <Route path="/projects/:slug" element={<ProjectPage />} />
      </Routes>
    </MemoryRouter>,
  );

const toggle = () => screen.getByRole('button', { name: 'For engineers' });

beforeEach(() => {
  sessionStorage.clear();
  window.scrollTo = vi.fn();
});

describe('ProjectPage', () => {
  it('keeps the toggle on and scrolls to the top when moving to another project', async () => {
    renderAt(`/projects/${podcasts.id}`);
    await userEvent.click(toggle());
    window.scrollTo.mockClear();
    await userEvent.click(screen.getByRole('link', { name: 'to tfl' }));
    expect(screen.getByRole('heading', { level: 1, name: byId('tfl-mcp-server').title })).toBeInTheDocument();
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

});
