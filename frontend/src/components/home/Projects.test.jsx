import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { content } from '../../lib/content';
import Projects from './Projects';

const mockState = vi.hoisted(() => ({
  highlightedProjectIds: [],
  expandedProjectId: null,
}));
vi.mock('../../context/AgentUIContext', () => ({ useAgentUI: () => mockState }));

const { projects } = content;

const renderProjects = () =>
  render(
    <MemoryRouter>
      <Projects />
    </MemoryRouter>,
  );

beforeEach(() => {
  mockState.highlightedProjectIds = [];
  mockState.expandedProjectId = null;
});

describe('Projects', () => {
  it('links each card to its project page with the plain-English line', () => {
    renderProjects();
    for (const project of projects) {
      const link = screen.getByRole('link', { name: new RegExp(project.title) });
      expect(link).toHaveAttribute('href', `/projects/${project.id}`);
      expect(link).toHaveTextContent(project.plainEnglish);
    }
  });

});
