from unittest.mock import AsyncMock, patch

import pytest
from agent.agent import build_graph


@pytest.mark.asyncio
async def test_build_graph_defaults_to_the_production_model():
    with (
        patch("agent.agent.load_mcp_tools", new=AsyncMock(return_value=[])),
        patch("agent.agent.create_agent") as create_agent,
    ):
        await build_graph()
    model = create_agent.call_args.kwargs["model"]
    assert model.model_name == "gpt-5.6-luna"
    assert model.reasoning_effort == "none"
