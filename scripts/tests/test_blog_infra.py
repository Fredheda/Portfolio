"""The blog read identity must hold no Azure role: its only grant is an app role made in the blog project."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BICEP = (ROOT / "infra" / "main.bicep").read_text()


def test_the_blog_identity_exists_and_no_azure_role_names_it() -> None:
    assert "param blogReadIdentityName string = 'id-portfolio-blogread'" in BICEP
    assert (
        "resource blogReadIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities"
        in BICEP
    )
    roles = re.findall(
        r"resource \w+ 'Microsoft\.Authorization/roleAssignments[^\n]*\{.*?\n\}",
        BICEP,
        re.S,
    )
    assert roles, "the AcrPull assignment should still be there"
    assert all("blogReadIdentity" not in block for block in roles)
