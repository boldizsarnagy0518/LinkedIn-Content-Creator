import asyncio
import sqlite3
from contextlib import closing
from datetime import date

import pytest
from mcp import Client
from sharing import allow

from app.automatic_backup import LocalBackups
from app.content.models import AuthorMemory, ContentStatus, PastPost
from app.content.repository import SQLiteContentRepository
from app.content.service import ContentWorkflowService
from app.mcp_server import create_mcp_server


def test_search_beyond_first_hundred_including_historical_and_archived_text(tmp_path):
    service = ContentWorkflowService(SQLiteContentRepository(tmp_path / "find.db"))
    first = service.capture_idea("Árvíztűrő TÜKÖRFÚRÓGÉP", "search-idea", "First post")
    service.add_source(content_item_id=first.id, title="Technical reference", url="https://example.org/source",
                       note="Rögzített bizonyíték", expected_current_version_id="source", idempotency_key="search-ref")
    draft = service.save_draft_version(first.id, "Old paragraph 100%_test", "search-v1", "source")
    service.request_changes(first.id, draft.current_version_id, "Javítsd a bevezetést", "search-feedback")
    service.save_draft_version(first.id, "Final copy", "search-v2", draft.current_version_id)
    for i in range(101):
        service.capture_idea(f"New writing {i}", f"search-new-{i}")
    page = service.list_content_items(None, 100)
    tail = service.list_content_items(None, 100, offset=100)
    assert page.has_more and not tail.has_more and tail.count == 2
    assert len({r.id for r in page.items + tail.items}) == 102
    for q in ["first POST", "arvizturo", "TÜKÖRFÚRÓGÉP", "old para", "%_", "final", "technical ref",
              "rogzitett", "javi\u0301tsd", "example.org"]:
        assert [i.id for i in service.list_content_items(None, 10, q).items] == [first.id]
    service.archive_content_item(first.id, "search-archive")
    assert service.list_content_items(None, 10, "arvizturo").items == []
    assert service.list_content_items(ContentStatus.ARCHIVED, 10, "arvizturo").items[0].id == first.id


def test_profile_permissions_are_an_upper_bound_and_no_other_history_is_returned(tmp_path):
    async def scenario():
        path = tmp_path / "memory.db"
        owner = ContentWorkflowService(SQLiteContentRepository(path))
        memory = owner.update_author_memory(AuthorMemory(
            background="PRIVATE_BACKGROUND", facts="Shared fact", expertise="PRIVATE_SKILL",
            mcp_fields=["facts", "examples"], past_posts=[
                PastPost(title="Example", body="Sample", use_as_example=True),
                PastPost(title="PRIVATE_TITLE", body="PRIVATE_BODY", use_as_example=False),
            ],
        ), "context-test")
        idea = owner.capture_idea("A public observation", "memory-idea")
        owner.add_source(content_item_id=idea.id, title="Reference", url="https://example.org",
                         note="PRIVATE_NOTE", expected_current_version_id="source", idempotency_key="ref-test")
        first = owner.save_draft_version(idea.id, "PRIVATE_DRAFT", "old-draft", "source")
        last = owner.save_draft_version(idea.id, "Text for review", "new-draft", first.current_version_id)
        allow(owner, idea.id, ai=True)
        owner.approve_draft(idea.id, last.current_version_id, last.versions[-1].content_hash, "memory-approved")
        async with Client(create_mcp_server(path), raise_exceptions=True) as client:
            for args in [{}, {"max_examples": 10, "fields": ["facts", "background", "expertise", "examples"]}]:
                data = (await client.call_tool("contentops_get_writing_context", args)).structured_content
                assert data["author_memory"]["facts"] == "Shared fact"
                assert data["approved_examples"] == []
                assert "PRIVATE" not in str(data) and "Sample" in str(data)
            data = (await client.call_tool("contentops_get_writing_context", {"fields": []})).structured_content
            assert "Shared fact" not in str(data) and "Sample" not in str(data)
            owner.update_author_memory(memory.model_copy(update={"mcp_fields": []}), "revoke-context")
            data = (await client.call_tool("contentops_get_writing_context", {})).structured_content
            assert "Sample" not in str(data) and "Shared fact" not in str(data)
            response = await client.call_tool("contentops_get_content_item", {
                "content_item_id": idea.id, "include_sources": False, "include_feedback": False,
            })
            assert "PRIVATE" not in str(response.content)
            assert "Text for review" in str(response.content)
    asyncio.run(scenario())


def test_legacy_migration_requires_a_recoverable_copy(tmp_path, monkeypatch):
    path = tmp_path / "legacy.db"
    with closing(sqlite3.connect(path)) as db:
        db.execute("CREATE TABLE content_items(id TEXT PRIMARY KEY, updated_at TEXT)")
        db.execute("INSERT INTO content_items VALUES ('preserve','2024')")
        db.commit()
    with monkeypatch.context() as patch:
        def fail(*_):
            raise OSError("no space")
        patch.setattr("app.automatic_backup.copy_workspace", fail)
        with pytest.raises(OSError):
            SQLiteContentRepository(path)
    repo = SQLiteContentRepository(path)
    with closing(sqlite3.connect(path)) as db:
        assert db.execute(
            "SELECT id, confidentiality, ai_allowed, publication_allowed FROM content_items").fetchone() == (
            "preserve", "private", 0, 0)
        assert not db.execute("SELECT * FROM knowledge_records").fetchall()
    [copy] = repo.backups.directory.glob("upgrade-*.db")
    with closing(sqlite3.connect(copy)) as db:
        assert db.execute("SELECT id FROM content_items").fetchone()[0] == "preserve"
        assert not db.execute("SELECT 1 FROM sqlite_master WHERE name='approvals'").fetchone()
    SQLiteContentRepository(path)
    assert list(repo.backups.directory.glob("upgrade-*.db")) == [copy]


def test_daily_backup_rotation_no_overwrite_of_unrelated_files_and_failure_is_visible(tmp_path, monkeypatch):
    path = tmp_path / "daily.db"
    repo = SQLiteContentRepository(path)
    service = ContentWorkflowService(repo)
    backups = repo.backups = LocalBackups(path, 2)
    assert backups.status()["state"] == "pending"
    with monkeypatch.context() as patch:
        def fail(*_):
            raise OSError("no space")
        patch.setattr(backups, "_publish", fail)
        idea = service.capture_idea("Saved despite backup issue", "failed-copy")
        assert backups.status()["state"] == "error"
        assert service.get_content_item(idea.id).id == idea.id
    backups.directory.mkdir(parents=True, exist_ok=True)
    for name in ("daily-2000-01-01.db", "daily-2000-01-02.db", "manual.db", "upgrade-mine.db"):
        (backups.directory / name).write_bytes(b"fixture")
    service.capture_idea("A second idea", "second-copy")
    assert backups.status()["state"] == "verified"
    assert len(list(backups.directory.glob("daily-*.db"))) == 2
    assert (backups.directory / "manual.db").exists() and (backups.directory / "upgrade-mine.db").exists()
    today = backups.directory / f"daily-{date.today().isoformat()}.db"
    restored = ContentWorkflowService(SQLiteContentRepository(today))
    assert restored.get_content_item(idea.id).raw_input == idea.raw_input
    service.capture_idea("Later the same day", "later-day")
    assert restored.list_content_items(None, 10).count == 2
    today.write_bytes(b"corrupt")
    assert backups.status()["state"] == "error"
    service.capture_idea("Another try", "retry-day")
    assert backups.status()["state"] == "verified"


def test_local_mcp_process_uses_only_the_explicit_workspace(tmp_path):
    import os
    import sys
    from pathlib import Path

    from mcp.client.stdio import StdioServerParameters, stdio_client

    target = tmp_path / "Próba hely.db"
    other = tmp_path / "ignored.db"
    owner = ContentWorkflowService(SQLiteContentRepository(target))
    item = owner.capture_idea("An isolated example", "stdio-idea")
    allow(owner, item.id, ai=True)

    async def scenario():
        server = Path(__file__).resolve().parents[1] / "local_mcp.py"
        params = StdioServerParameters(
            command=sys.executable, args=[str(server), "--database", str(target)],
            cwd=str(tmp_path), env={**os.environ, "CONTENTOPS_DB_PATH": str(other)},
        )
        async with Client(stdio_client(params)) as client:
            response = await client.call_tool("contentops_save_draft_version", {
                "content_item_id": item.id, "expected_current_version_id": "source",
                "body": "Ready for review.", "idempotency_key": "stdio-save",
            })
            assert response.structured_content["active_approval"] is None

    asyncio.run(scenario())
    assert owner.get_content_item(item.id).versions[-1].body == "Ready for review."
    assert not other.exists()
