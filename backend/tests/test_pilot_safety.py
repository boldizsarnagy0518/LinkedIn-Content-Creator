import hashlib
import sqlite3
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sharing import allow
from test_preflight import configs

from app.backup import copy_workspace
from app.config import Settings
from app.content import repository
from app.content.dependencies import get_content_workflow_service
from app.content.repository import ConflictError, SQLiteContentRepository, WorkflowError
from app.content.service import ContentWorkflowService
from app.main import app
from app.preflight import validate_configs


@pytest.fixture()
def service(tmp_path):
    return ContentWorkflowService(SQLiteContentRepository(tmp_path / "pilot.db"))


def approved(service):
    item = service.capture_idea("Pilot test", "pilot-idea")
    allow(service, item.id, publish=True)
    version = service.save_draft_version(item.id, "First", "pilot-draft", "source").versions[-1]
    service.approve_draft(item.id, version.id, version.content_hash, "pilot-approval")
    return item.id, version.id


def test_owner_approval_and_base_are_mandatory(service):
    app.dependency_overrides[get_content_workflow_service] = lambda: service
    try:
        with TestClient(app) as client:
            item = service.capture_idea("Inspect this", "pilot-item")
            url = f"/content-items/{item.id}"
            args = {"body": "Text", "idempotency_key": "item-version"}
            assert client.post(url + "/versions", json=args).status_code == 422
            version = service.save_draft_version(item.id, "Text", "item-version", "source").versions[-1]
            assert (
                client.post(
                    url + "/versions",
                    json={**args, "idempotency_key": "changed-base", "expected_current_version_id": "source"},
                ).status_code
                == 409
            )
            data = {
                "version_id": version.id,
                "expected_content_hash": version.content_hash,
                "idempotency_key": "item-approval",
                "human_confirmed": True,
            }
            code = app.state.owner_code
            headers = {"X-Owner-Code": code}
            for h in [{}, {"X-Owner-Code": "wrong"}]:
                assert client.post(url + "/approval", json=data, headers=h).status_code == 403
            for change, status in [
                ({"human_confirmed": False}, 403),
                ({"human_confirmed": "yes"}, 422),
                ({"expected_content_hash": "0" * 64}, 409),
            ]:
                assert client.post(url + "/approval", json={**data, **change}, headers=headers).status_code == status
            assert not service.get_content_item(item.id).active_approval
            result = client.post(url + "/approval", json=data, headers=headers)
            assert result.status_code == 200 and code not in result.text
            assert result.json()["active_approval"]["version_id"] == version.id
            updated = service.save_draft_version(item.id, "Edited", "new-version", version.id)
            assert not updated.active_approval
            assert (
                client.post(
                    url + "/approval", json={**data, "idempotency_key": "old-version"}, headers=headers
                ).status_code
                == 409
            )
    finally:
        app.dependency_overrides.clear()


def test_replay_survives_time_and_sqlite_restore(service, tmp_path):
    item, version = approved(service)
    first = service.record_direct_publication(item, version, "UTC", "record-once")
    assert service.record_direct_publication(item, version, "UTC", "record-once") == first
    with pytest.raises(ConflictError):
        service.record_direct_publication(item, version, "UTC", "record-once", confirmation_note="different")
    original = service.record_performance_snapshot(item, "pilot-count", impressions=42)
    assert sum(e.event_type == "publication_confirmed" for e in original.events) == 1

    target = tmp_path / "restored.db"
    protected = tmp_path / "protected" / "2026-12-13.db"
    copy_workspace(tmp_path / "pilot.db", protected)
    with pytest.raises(FileExistsError):
        copy_workspace(tmp_path / "pilot.db", protected)
    copy_workspace(protected, target)
    with closing(sqlite3.connect(tmp_path / "pilot.db")) as source, closing(sqlite3.connect(target)) as backup:
        assert backup.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert not backup.execute("PRAGMA foreign_key_check").fetchall()
        for (table,) in source.execute("SELECT name FROM sqlite_master WHERE type='table'"):
            q = f'SELECT COUNT(*) FROM "{table}"'
            assert source.execute(q).fetchone() == backup.execute(q).fetchone()
    restored = ContentWorkflowService(SQLiteContentRepository(target))
    assert restored.get_content_item(item) == original
    assert hashlib.sha256(original.versions[-1].body.encode()).hexdigest() == original.active_approval.content_hash
    assert restored.record_direct_publication(item, version, "UTC", "record-once") == first


def test_successful_plan_replays_after_deadline(service, monkeypatch):
    item, version = approved(service)
    when = datetime.now(UTC) + timedelta(days=1)
    args = item, version, when, "UTC", "plan-once"
    first = service.set_publication_plan(*args)
    monkeypatch.setattr(repository, "_now", lambda: when + timedelta(hours=1))
    assert service.set_publication_plan(*args) == first
    with pytest.raises(WorkflowError, match="future"):
        service.set_publication_plan(*args[:-1], "new-request")


@pytest.mark.parametrize("edit", [False, True])
def test_old_tab_cannot_confirm_replaced_plan(service, edit):
    item, version = approved(service)
    when = datetime.now(UTC) + timedelta(days=1)
    first = service.set_publication_plan(item, version, when, "UTC", "first-plan").publication_plan
    if edit:
        new = service.save_draft_version(item, "Replacement", "save-second", version).versions[-1]
        service.approve_draft(item, new.id, new.content_hash, "approve-second")
        version = new.id
    second = service.set_publication_plan(item, version, when + timedelta(days=1), "UTC", "second-plan")
    assert first.id != second.publication_plan.id
    with pytest.raises(ConflictError):
        service.mark_published(item, first.id, first.version_id, "old-tab-publish")
    with pytest.raises(ConflictError):
        service.confirm_external_schedule(item, first.id, first.version_id, "Scheduled", "old-tab-schedule")
    with pytest.raises(ConflictError):
        service.mark_published(item, second.publication_plan.id, "wrong-version", "wrong-plan")
    assert service.get_content_item(item) == second


def test_external_reminder_survives_reopen_until_explicit_ack(service, tmp_path):
    item, version = approved(service)
    when = datetime.now(UTC) + timedelta(days=1)
    first = service.set_publication_plan(item, version, when, "UTC", "first-plan").publication_plan
    service.confirm_external_schedule(item, first.id, version, "Manually scheduled", "confirm-first")
    previous = service.get_content_item(item).active_approval.approved_at
    service.revoke_approval(item, "pilot-revoke")
    service = ContentWorkflowService(SQLiteContentRepository(tmp_path / "pilot.db"))
    reopened = service.get_content_item(item)
    assert reopened.publication_plan.external_confirmation_note
    decision = service.approve_draft(item, version, reopened.versions[-1].content_hash, "approve-again")
    decisions = [e for e in decision.events if e.event_type == "draft_approved"]
    assert len(decisions) == 2 and decision.active_approval.approved_at == decisions[0].created_at
    assert decision.active_approval.approved_at >= previous
    with pytest.raises(ConflictError):
        service.set_publication_plan(item, version, when, "UTC", "second-plan")
    result = service.acknowledge_schedule(item, first.id, "acknowledged")
    assert not result.publication_plan.external_confirmation_note
    assert service.set_publication_plan(item, version, when, "UTC", "second-plan").publication_plan.id != first.id


@pytest.mark.parametrize(
    "schema,suffix",
    [
        (None, "?sslmode=require"),
        ("public", "?sslmode=require"),
        ("public", "?sslmode=require&options=-c%20search_path%3Dcontentops"),
        ("contentops", "?sslmode=require&options=-c%20search_path%3Dpublic"),
        ("contentops", "?sslmode=disable"),
    ],
)
def test_production_validation_agrees_with_preflight(schema, suffix):
    backend, frontend = configs()
    backend.update(CONTENTOPS_DATABASE_SCHEMA=schema, CONTENTOPS_DATABASE_URL="postgresql://db.test/db" + suffix)
    assert validate_configs(backend, frontend)
    with pytest.raises(ValueError, match="schema|TLS"):
        Settings(_env_file=None, **{k.lower(): v for k, v in backend.items()})


def test_private_defaults_and_upload_policy():
    root = Path(__file__).resolve().parents[2]
    import json

    scripts = json.loads((root / "package.json").read_text())["scripts"]
    assert all("--hostname 127.0.0.1" in scripts[name] for name in ("dev", "start", "start:local"))
    with pytest.raises(ValueError, match="loopback"):
        Settings(_env_file=None, mcp_host="0.0.0.0")
    rules = (root / "backend/.gcloudignore").read_text().splitlines()
    assert rules == [
        "/*",
        "!/Dockerfile",
        "!/pyproject.toml",
        "!/uv.lock",
        "!/app",
        "/app/*",
        "!/app/*.py",
        "!/app/content",
        "/app/content/*",
        "!/app/content/*.py",
    ]
    script = (root / "deploy/deploy-backend-cloudrun.ps1").read_text()
    assert "set-cleanup-policies" not in script and "SkipPreflight" not in script


def test_collection_isolates_both_storage_backends():
    import os

    from app.config import DEFAULT_CONTENTOPS_DB_PATH, settings

    assert not settings.contentops_database_url
    assert settings.contentops_db_path != DEFAULT_CONTENTOPS_DB_PATH
    assert settings.contentops_db_path == Path(os.environ["CONTENTOPS_DB_PATH"])
    assert settings.contentops_db_path.parent.name.startswith("contentops-test-")


def test_append_evidence_preserves_original_and_approval_boundary(service):
    idea = service.capture_idea("Only a note", "source-idea")
    data = dict(
        content_item_id=idea.id,
        url="https://example.test",
        note="Check this claim",
        title="Paper",
        expected_current_version_id="source",
        idempotency_key="source-attach",
    )
    updated = service.add_source(**data)
    assert updated.raw_input == idea.raw_input
    assert updated.sources[0].note == "Check this claim"
    assert updated == service.add_source(**data)
    with pytest.raises(ConflictError):
        service.add_source(**{**data, "idempotency_key": "duplicate-url"})
    version = service.save_draft_version(idea.id, "Review me", "first-draft", "source").versions[-1]
    service.approve_draft(idea.id, version.id, version.content_hash, "first-approval")
    with pytest.raises(ConflictError):
        service.add_source(
            **{
                **data,
                "expected_current_version_id": version.id,
                "url": "https://other.example.test",
                "idempotency_key": "another-url",
            }
        )
    with pytest.raises(ConflictError):
        service.record_direct_publication(idea.id, version.id, "UTC", "direct-post")
    allow(service, idea.id, publish=True)
    published = service.record_direct_publication(idea.id, version.id, "UTC", "direct-post")
    assert published.published_version_id == version.id
    assert service.list_content_items(None, 100).items[0].published_version_id == version.id
    newer = service.save_draft_version(idea.id, "After posting", "after-post", version.id)
    assert not newer.active_approval and newer.published_version_id == version.id
