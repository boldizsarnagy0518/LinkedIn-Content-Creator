import asyncio
import json
import sqlite3
from contextlib import closing
from datetime import date

import pytest
from fastapi.testclient import TestClient
from mcp import Client

from app.config import DEVELOPMENT_DB, runtime_settings
from app.content.dependencies import get_content_workflow_service
from app.content.knowledge import EvidenceInput, Note, Notebook, Search
from app.content.models import Access
from app.content.repository import ConflictError, NotFoundError, SQLiteContentRepository
from app.content.service import ContentWorkflowService
from app.main import app
from app.mcp_server import create_mcp_server

ALLOW_AI = Access(confidentiality="shareable", ai_allowed=True)
ALLOW_BOTH = Access(confidentiality="shareable", ai_allowed=True, publication_allowed=True)


@pytest.fixture()
def owner(tmp_path):
    return ContentWorkflowService(SQLiteContentRepository(tmp_path / "synthetic.db"))


@pytest.fixture()
def client(owner):
    app.dependency_overrides[get_content_workflow_service] = lambda: owner
    try:
        with TestClient(app) as session:
            yield session
    finally:
        app.dependency_overrides.clear()


def test_dev_cannot_follow_personal_environment_or_dotenv(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    (tmp_path / ".env").write_text("APP_ENV=production\nCONTENTOPS_DB_PATH=sensitive.db\n")
    monkeypatch.setenv("CONTENTOPS_WORKSPACE", "development")
    monkeypatch.setenv("CONTENTOPS_DB_PATH", str(tmp_path / "private.db"))
    monkeypatch.setenv("CONTENTOPS_DATABASE_URL", "postgresql://invalid.test/example")
    config = runtime_settings()
    assert config.contentops_db_path == DEVELOPMENT_DB
    assert not config.contentops_database_url and config.auth_mode == "local"
    monkeypatch.setenv("CONTENTOPS_WORKSPACE", "test")
    monkeypatch.setenv("CONTENTOPS_DB_PATH", "relative.db")
    with pytest.raises(ValueError):
        runtime_settings()
    assert not list(tmp_path.glob("*.db"))


def test_private_post_never_appears_even_on_write_replay_or_related_search(owner):
    item = owner.capture_idea("hidden title", "private-idea")
    owner.add_source(content_item_id=item.id, url="https://example.org/secret", title="Evidence",
                     note="hidden note", expected_current_version_id="source", idempotency_key="private-source")
    first = owner.save_draft_version(item.id, "Old private words", "private-1", "source")
    owner.request_changes(item.id, first.current_version_id, "Former confidential feedback", "private-feedback")
    last = owner.save_draft_version(item.id, "Unpublished words", "private-2", first.current_version_id)

    async def scenario():
        server = create_mcp_server(owner.repository.database_path)
        async with Client(server) as mcp:
            async def no_access():
                for q in ["", "hidden", "example.org", "unpublished", "former", "Evidence"]:
                    result = await mcp.call_tool("contentops_list_content_items", {"q": q})
                    assert result.structured_content == {"items": [], "count": 0, "has_more": False}
                direct = await mcp.call_tool("contentops_get_content_item", {"content_item_id": item.id})
                assert direct.is_error and "hidden" not in str(direct.content)
            await no_access()
            args = {"content_item_id": item.id, "body": "Edited by host", "idempotency_key": "test-editor",
                    "expected_current_version_id": last.current_version_id}
            assert (await mcp.call_tool("contentops_save_draft_version", args)).is_error
            owner.repository.change_access(item.id, last.updated_at, ALLOW_AI)
            for q in ("former", "Old private"):
                result = await mcp.call_tool("contentops_list_content_items", {"q": q})
                assert result.structured_content["count"] == 0
            saved = await mcp.call_tool("contentops_save_draft_version", args)
            assert saved.structured_content["versions"][0]["body"] == "Edited by host"
            latest = owner.get_content_item(item.id)
            owner.repository.change_access(item.id, latest.updated_at, Access())
            assert (await mcp.call_tool("contentops_save_draft_version", args)).is_error
            await no_access()

    asyncio.run(scenario())
    assert len(owner.get_content_item(item.id).versions) == 3


def test_approval_is_independent_from_permission_and_deletion_clears_active_copies(client, owner):
    keep = owner.capture_idea("Leave me alone", "keep-record")
    item = owner.capture_research("To erase", "UNIQUE_REMOVED_TEXT", ["https://example.org"], "delete-01")
    draft = owner.save_draft_version(item.id, "UNIQUE_REMOVED_TEXT", "delete-02", "source")
    owner.request_changes(item.id, draft.current_version_id, "Tighter", "delete-03")
    last = owner.save_draft_version(item.id, "Final copy", "delete-04", draft.current_version_id)
    v = last.versions[-1]
    approved = owner.approve_draft(item.id, v.id, v.content_hash, "delete-05")
    assert owner.get_writing_context(5).approved_examples == []
    with pytest.raises(ConflictError):
        owner.record_direct_publication(item.id, v.id, "UTC", "delete-06")
    base = "/content-items/" + item.id
    auth = {"X-Owner-Code": app.state.owner_code}
    access = {"expected": approved.updated_at.isoformat(), "access": ALLOW_BOTH.model_dump()}
    assert client.post(base + "/access", json=access).status_code == 403
    assert client.post(base + "/access", json=access, headers=auth).status_code == 200
    assert owner.get_writing_context(5).approved_examples
    owner.record_direct_publication(item.id, v.id, "UTC", "delete-06")
    request = {"expected": approved.updated_at.isoformat(), "confirmation": "TÖRLÉS"}
    assert client.post(base + "/erase", json=request, headers=auth).status_code == 409
    request["expected"] = owner.get_content_item(item.id).updated_at.isoformat()
    assert client.post(base + "/erase", json=request).status_code == 403
    assert client.post(base + "/erase", json=request, headers=auth).status_code == 200
    assert client.get(base).status_code == 404
    assert "UNIQUE_REMOVED_TEXT" not in client.get("/content-items/export").text
    assert owner.get_content_item(keep.id).title == keep.title
    with closing(sqlite3.connect(owner.repository.database_path)) as db:
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        assert item.id not in "\n".join(db.iterdump())
        assert db.execute("SELECT COUNT(*) FROM idempotency_records").fetchone()[0] == 1


def test_knowledge_search_citations_revoke_and_no_pagination_leaks(owner):
    book = Notebook(owner.repository)
    records = []
    for i in range(5):
        row = book.ingest([Note(body=f"Árvíztűrő példa {i}", experienced_on=date(2026, 3, 10 + i),
                                project="Mérés", tags=["Tűrés"], kind="decision",
                                evidence=[EvidenceInput(url=f"https://example.org/{i}", note=f"source{i}")])],
                          preview=False)[0]
        record = book.get(row["id"])
        if i in (0, 3):
            record = book.access(record.id, record.updated_at, ALLOW_AI if i == 3 else ALLOW_BOTH)
        records.append(record)
    assert len(book.search(Search(q="arvizturo", tag="tures", project="meres", kind="decision",
                                  since=date(2026, 3, 11), until=date(2026, 3, 13))).items) == 3
    assert book.search(Search(q="source4")).items[0].id == records[4].id

    async def scenario():
        async with Client(create_mcp_server(owner.repository.database_path)) as mcp:
            async def find(**filters):
                return (await mcp.call_tool("contentops_search_knowledge", {"filters": filters})).structured_content

            one = await find(limit=1)
            assert one["has_more"] and one["items"][0]["id"] == records[3].id
            assert not (await find(limit=1, offset=1))["has_more"]
            assert await find(q="source4") == {"items": [], "has_more": False}
            assert [r["id"] for r in (await find(for_publication=True))["items"]] == [records[0].id]
            for i in [1, 2, 4]:
                denied = await mcp.call_tool("contentops_get_knowledge", {"record_id": records[i].id})
                assert denied.is_error and records[i].id not in str(denied.content)
            got = await mcp.call_tool("contentops_get_knowledge", {"record_id": records[0].id})
            assert got.structured_content["evidence"][0]["id"] == records[0].evidence[0].id
            updated = book.update(records[0].id, records[0].updated_at, Note(
                body="More sensitive material", evidence=[EvidenceInput(url="https://example.org/0")]))
            assert updated.evidence[0].id == records[0].evidence[0].id and updated.access == Access()
            assert not (await find(for_publication=True))["items"]
            assert (await mcp.call_tool("contentops_get_knowledge", {"record_id": updated.id})).is_error
            assert (await mcp.call_tool("contentops_search_knowledge", {"filters": {"ai_allowed": False}})).is_error

    asyncio.run(scenario())


def test_capture_import_validation_export_and_erase(client, owner):
    note = client.post("/knowledge", json={"body": "Egy rövid jegyzet."}).json()
    assert not note["duplicate"]
    assert client.post("/knowledge", json={"body": "  "}).status_code == 422
    assert client.post("/knowledge", json={"body": "bad", "access": ALLOW_BOTH.model_dump()}).status_code == 422
    record = {"kind": "published_post", "body": "An old post.", "experienced_on": "2025-02-12",
              "evidence": [{"url": "https://example.org/post", "note": "Original link"}]}
    batch = [record, {**record, "body": " An  old post.\n"}]
    path = "/knowledge/import/"
    preview = client.post(path + "preview", json=batch).json()
    assert [r["duplicate"] for r in preview] == [False, True]
    for patch in ({"experienced_on": "2025-02-31"}, {"experienced_on": "0"}, {"body": ""},
                   {"evidence": [{"url": "javascript:alert(1)"}]}):
        assert client.post(path + "confirm", json=[record, {**record, **patch}]).status_code == 422
    assert len(Notebook(owner.repository).export()) == 1
    posted = client.post(path + "confirm", json=batch).json()[0]
    assert all(r["duplicate"] for r in client.post(path + "confirm", json=batch).json())
    export = client.get("/knowledge/export")
    assert "no-store" in export.headers["cache-control"]
    archive = export.json()
    assert archive["classification"] == "confidential" and len(archive["records"]) == 2
    article = next(r for r in archive["records"] if r["id"] == posted["id"])
    assert article["kind"] == "published_post" and article["evidence"][0]["id"]
    assert article["access"] == Access().model_dump()
    url = "/knowledge/" + posted["id"]
    auth = {"X-Owner-Code": app.state.owner_code}
    payload = {"expected": article["updated_at"], "access": ALLOW_BOTH.model_dump()}
    assert client.post(url + "/access", json=payload).status_code == 403
    assert client.post(url + "/access", json=payload, headers=auth).status_code == 200
    assert client.put(url, json={"note": record, "expected": article["updated_at"]}).status_code == 409
    current = client.get(url).json()
    assert client.post(url + "/erase", headers=auth,
                       json={"expected": current["updated_at"], "confirmation": "TÖRLÉS"}).status_code == 200
    assert "An old post" not in json.dumps(client.get("/knowledge/export").json())
    with pytest.raises(NotFoundError):
        Notebook(owner.repository).get(posted["id"])


def test_dev_entry_point_ignores_inherited_personal_workspace(tmp_path):
    import os
    import shutil
    import sys
    from pathlib import Path

    from mcp.client.stdio import StdioServerParameters, stdio_client

    root = Path(__file__).resolve().parents[1]
    shutil.copytree(root / "app", tmp_path / "app", ignore=shutil.ignore_patterns("__pycache__"))
    launcher = shutil.copyfile(root / "dev_mcp.py", tmp_path / "dev_mcp.py")
    sentinel = tmp_path / "canary.db"
    sentinel.write_bytes(b"synthetic canary")
    (tmp_path / ".env").write_text("CONTENTOPS_DB_PATH=canary.db")
    params = StdioServerParameters(
        command=sys.executable, args=[str(launcher)], cwd=str(tmp_path),
        env={**os.environ, "PYTHONPATH": "", "APP_ENV": "production",
             "CONTENTOPS_WORKSPACE": "personal", "CONTENTOPS_DB_PATH": str(sentinel)},
    )

    async def scenario():
        async with Client(stdio_client(params)) as mcp:
            assert len((await mcp.list_tools()).tools) == 9

    asyncio.run(scenario())
    assert (tmp_path / ".workspaces" / "development.db").is_file()
    assert sentinel.read_bytes() == b"synthetic canary"
    with pytest.raises(ValueError, match="temporary"):
        SQLiteContentRepository("relative-test.db")
