import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import siteContent from '../../content/site-content.json';
import AgentTools from './AgentTools';

const agentUI = vi.hoisted(() => ({
  setHighlightedProjectIds: vi.fn(),
  setExpandedProjectId: vi.fn(),
}));
const registered = vi.hoisted(() => ({ tools: {} }));

vi.mock('../context/AgentUIContext', () => ({ useAgentUI: () => agentUI }));
vi.mock('@copilotkit/react-core/v2', () => ({
  useFrontendTool: (tool) => {
    registered.tools[tool.name] = tool;
  },
}));

const knownId = siteContent.projects[0].id;

beforeEach(() => {
  agentUI.setHighlightedProjectIds.mockReset();
  agentUI.setExpandedProjectId.mockReset();
  registered.tools = {};
  document.body.innerHTML = '<div id="projects"></div>';
});

describe('AgentTools', () => {
  it('renderProjectCard expands a known project', async () => {
    render(<AgentTools />);
    const result = await registered.tools.renderProjectCard.handler({ projectId: knownId });

    expect(agentUI.setExpandedProjectId).toHaveBeenCalledWith(knownId);
    expect(result).toBe(`Opened detail panel for ${knownId}.`);
  });

});
