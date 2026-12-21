import asyncio
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

from mcp import Client
from sharing import allow

from app.content.repository import SQLiteContentRepository
from app.content.service import ContentWorkflowService
from app.mcp_server import create_mcp_server

ALLOWED = {
    "contentops_search_knowledge",
    "contentops_get_knowledge",
    "contentops_capture_idea",
    "contentops_capture_research",
    "contentops_list_content_items",
    "contentops_get_content_item",
    "contentops_get_writing_context",
    "contentops_save_draft_version",
    "contentops_request_changes",
}
DENIED = [
    "contentops_get_author_memory",
    "contentops_update_author_memory",
    "contentops_update_writing_profile",
    "contentops_approve_draft",
    "contentops_set_publication_plan",
    "contentops_confirm_external_schedule",
    "contentops_mark_published",
    "contentops_record_direct_publication",
    "contentops_record_performance_snapshot",
    "contentops_revoke_approval",
    "contentops_archive_content_item",
    "contentops_export_workspace",
]


async def assert_restricted(client, path):
    assert {tool.name for tool in (await client.list_tools()).tools} == ALLOWED
    for name in DENIED:
        result = await client.call_tool(name, {})
        assert result.is_error
        assert "unknown" in str(result.content).lower() or "not found" in str(result.content).lower()
    result = await client.call_tool(
        "contentops_save_draft_version",
        {
            "content_item_id": "demo",
            "body": "A new body",
            "idempotency_key": "missing-base",
        },
    )
    assert result.is_error and "expected_current_version_id" in str(result.content)
    created = await client.call_tool(
        "contentops_capture_idea",
        {
            "raw_idea": "Check stale saves",
            "idempotency_key": "guard-idea",
        },
    )
    assert created.structured_content["saved"] and created.structured_content["requires_owner_access"]
    assert created.structured_content["id"] is None and not created.structured_content["sources"]
    owner = ContentWorkflowService(SQLiteContentRepository(path))
    item_id = owner.list_content_items(None, 1).items[0].id
    assert (await client.call_tool("contentops_get_content_item", {"content_item_id": item_id})).is_error
    allow(owner, item_id, ai=True)
    request = {
        "content_item_id": item_id,
        "body": "Original",
        "expected_current_version_id": "source",
        "idempotency_key": "guard-first",
    }
    saved = await client.call_tool("contentops_save_draft_version", request)
    assert len(saved.structured_content["versions"]) == 1
    stale = await client.call_tool(
        "contentops_save_draft_version",
        {
            **request,
            "body": "Conflicting draft",
            "idempotency_key": "guard-other",
        },
    )
    assert stale.is_error
    current = await client.call_tool("contentops_get_content_item", {"content_item_id": item_id})
    assert current.structured_content["versions"] == saved.structured_content["versions"]


def test_mcp_tools_advertise_accurate_annotations_and_structured_results(tmp_path: Path) -> None:
    async def scenario() -> None:
        server = create_mcp_server(tmp_path / "contentops.db")
        tools = {tool.name: tool for tool in await server.list_tools()}

        assert set(tools) == ALLOWED
        assert tools["contentops_get_content_item"].annotations.read_only_hint is True
        assert tools["contentops_capture_idea"].annotations.read_only_hint is False
        assert tools["contentops_capture_idea"].annotations.idempotent_hint is True
        assert not any(prohibited in tool_name for tool_name in tools for prohibited in ("linkedin", "comment", "like"))

        async with Client(server, raise_exceptions=True) as client:
            result = await client.call_tool(
                "contentops_capture_idea",
                {
                    "raw_idea": "Ebből legyen később egy poszt.",
                    "idempotency_key": "mcp-idea-request-001",
                },
            )
            assert result.is_error is not True
            assert result.structured_content is not None
            assert result.structured_content["requires_owner_access"]
            owner = ContentWorkflowService(SQLiteContentRepository(tmp_path / "contentops.db"))
            item_id = owner.list_content_items(None, 1).items[0].id
            allow(owner, item_id, ai=True)
            attached = await client.call_tool(
                "contentops_capture_research",
                {
                    "content_item_id": item_id,
                    "expected_current_version_id": "source",
                    "topic": "Test claim",
                    "research_notes": "Check the date",
                    "source_urls": ["https://example.test"],
                    "idempotency_key": "attach-existing-source",
                },
            )
            assert attached.structured_content["id"] == item_id
            assert attached.structured_content["sources"][0]["note"] == "Check the date"

    asyncio.run(scenario())


def test_streamable_http_server_exposes_mcp_endpoint(tmp_path: Path) -> None:
    with socket.socket() as probe_socket:
        probe_socket.bind(("127.0.0.1", 0))
        port = probe_socket.getsockname()[1]

    environment = os.environ.copy()
    environment.update(
        {
            "CONTENTOPS_WORKSPACE": "test",
            "CONTENTOPS_DB_PATH": str(tmp_path / "http-contentops.db"),
            "MCP_HOST": "127.0.0.1",
            "MCP_PORT": str(port),
        }
    )
    process = subprocess.Popen(
        [sys.executable, "-m", "app.mcp_server", "--transport", "streamable-http"],
        cwd=Path(__file__).resolve().parents[1],
        env=environment,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )

    async def probe() -> set[str]:
        async with Client(f"http://127.0.0.1:{port}/mcp") as client:
            await assert_restricted(client, tmp_path / "http-contentops.db")
            return ALLOWED

    try:
        last_error: Exception | None = None
        for _ in range(40):
            if process.poll() is not None:
                stdout, stderr = process.communicate()
                raise AssertionError(f"MCP server exited early. stdout={stdout!r} stderr={stderr!r}")
            try:
                tool_names = asyncio.run(probe())
                break
            except (AssertionError, IndexError, TypeError):
                raise
            except Exception as error:  # noqa: BLE001 - retry while the subprocess starts
                last_error = error
                time.sleep(0.1)
        else:
            raise AssertionError(f"MCP HTTP endpoint did not become ready: {last_error}")

        assert "contentops_get_writing_context" in tool_names
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)


def test_stdio_denies_owner_tools(tmp_path):
    from mcp.client.stdio import StdioServerParameters, stdio_client

    async def probe():
        params = StdioServerParameters(
            command=sys.executable,
            args=["-m", "app.mcp_server"],
            env={**os.environ, "CONTENTOPS_WORKSPACE": "test", "CONTENTOPS_DB_PATH": str(tmp_path / "stdio.db")},
        )
        async with Client(stdio_client(params)) as client:
            await assert_restricted(client, tmp_path / "stdio.db")

    asyncio.run(probe())
