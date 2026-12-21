from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
import tempfile
import unicodedata
from collections.abc import Iterable, Iterator
from contextlib import closing, contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, TypeVar
from uuid import uuid4

from pydantic import BaseModel

from app.automatic_backup import LocalBackups
from app.content.models import (
    Access,
    Approval,
    AuthorMemory,
    ContentItemDetail,
    ContentItemList,
    ContentItemSummary,
    ContentSourceKind,
    ContentStatus,
    DraftVersion,
    PerformanceSnapshot,
    PublicationPlan,
    PublicationPlanStatus,
    ReviewFeedback,
    SourceReference,
    WorkflowEvent,
    WorkspaceExport,
    WritingContext,
    WritingExample,
    WritingProfile,
)


class WorkflowError(RuntimeError):
    """A model-readable workflow error."""


class NotFoundError(WorkflowError):
    pass


class ConflictError(WorkflowError):
    pass


ModelT = TypeVar("ModelT", bound=BaseModel)


def _now() -> datetime:
    return datetime.now(UTC)


def _hash_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _request_hash(payload: dict[str, Any]) -> str:
    normalized = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return _hash_text(normalized)


class _PostgresConnection:
    def __init__(self, connection: Any) -> None:
        self.connection = connection

    def __enter__(self) -> _PostgresConnection:
        self.connection.__enter__()
        return self

    def __exit__(self, exc_type: Any, exc_value: Any, traceback: Any) -> None:
        self.connection.__exit__(exc_type, exc_value, traceback)

    def execute(self, query: str, parameters: Iterable[Any] = ()) -> Any:
        return self.connection.execute(query.replace("?", "%s"), tuple(parameters))

    def executemany(self, query: str, parameters: Iterable[Iterable[Any]]) -> None:
        with self.connection.cursor() as cursor:
            cursor.executemany(query.replace("?", "%s"), [tuple(values) for values in parameters])

    def executescript(self, script: str) -> None:
        for statement in script.split(";"):
            if statement.strip():
                self.connection.execute(statement)


_SCHEMA_NAME = re.compile(r"[a-z_][a-z0-9_]{0,62}")


class SqlContentRepository:
    def __init__(self, database: Path | str, schema: str | None = None) -> None:
        value = str(database)
        self.database_url = value if value.startswith(("postgresql://", "postgres://")) else None
        self.database_path = None if self.database_url else Path(database)
        if schema is not None and (self.database_url is None or not _SCHEMA_NAME.fullmatch(schema)):
            raise ValueError("A database schema needs a PostgreSQL URL and a lowercase identifier name.")
        self.database_schema = schema
        self.ai_only = False
        if self.database_path is not None:
            if os.environ.get("CONTENTOPS_WORKSPACE") == "test":
                from app.config import DEFAULT_CONTENTOPS_DB_PATH

                path = self.database_path.resolve()
                if (not self.database_path.is_absolute()
                        or path.is_relative_to(DEFAULT_CONTENTOPS_DB_PATH.parent.resolve())
                        or not path.is_relative_to(Path(tempfile.gettempdir()).resolve())):
                    raise ValueError("Tests require an isolated temporary database.")
            self.database_path.parent.mkdir(parents=True, exist_ok=True)
        self.backups = None
        if self.database_path is not None:
            from app.config import settings
            self.backups = LocalBackups(self.database_path, settings.contentops_backup_keep)
            self.backups.before_upgrade()
        self.initialize()

    @contextmanager
    def _connect(self, *, write: bool = False, initializing: bool = False) -> Iterator[Any]:
        if self.database_url is not None:
            from psycopg import connect
            from psycopg.rows import dict_row

            with _PostgresConnection(connect(self.database_url, row_factory=dict_row)) as connection:
                if not write:
                    connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
                if self.database_schema is not None:
                    # A connection pooler may drop startup options from the URL, so the private schema
                    # is selected here, scoped to this transaction. The name is validated in __init__.
                    connection.execute(f'SET LOCAL search_path TO "{self.database_schema}"')
                if write:
                    # One owner, one workspace: serialize short mutations across API/MCP processes,
                    # including idempotency checks. No network/model work runs inside this lock.
                    connection.execute("SELECT pg_advisory_xact_lock(734019265)")
                yield connection
            return
        with closing(sqlite3.connect(self.database_path, timeout=10)) as connection:
            connection.row_factory = sqlite3.Row
            connection.execute("PRAGMA foreign_keys = ON")
            connection.execute("PRAGMA secure_delete = ON")
            connection.execute("PRAGMA journal_mode = WAL")
            with connection:
                connection.execute("BEGIN IMMEDIATE" if write else "BEGIN")
                yield connection
        if write and not initializing and self.backups:
            self.backups.after_write()

    def backup_status(self):
        return self.backups.status() if self.backups else {"state": "hosted"}

    def initialize(self) -> None:
        schema = """
        CREATE TABLE IF NOT EXISTS content_items (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            source_kind TEXT NOT NULL,
            raw_input TEXT NOT NULL,
            status TEXT NOT NULL,
            current_version_id TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS knowledge_records (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            experienced_on TEXT NOT NULL,
            kind TEXT NOT NULL,
            project TEXT NOT NULL,
            tags_json TEXT NOT NULL,
            evidence_json TEXT NOT NULL,
            confidentiality TEXT NOT NULL DEFAULT 'private',
            ai_allowed INTEGER NOT NULL DEFAULT 0,
            publication_allowed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            fingerprint TEXT NOT NULL UNIQUE
        );
        CREATE INDEX IF NOT EXISTS idx_knowledge_date ON knowledge_records(experienced_on DESC, id);
        CREATE TABLE IF NOT EXISTS source_references (
            id TEXT PRIMARY KEY,
            content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
            url TEXT NOT NULL,
            title TEXT,
            note TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS draft_versions (
            id TEXT PRIMARY KEY,
            content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
            version_number INTEGER NOT NULL,
            body TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            change_summary TEXT,
            created_at TEXT NOT NULL,
            UNIQUE(content_item_id, version_number)
        );

        CREATE TABLE IF NOT EXISTS review_feedback (
            id TEXT PRIMARY KEY,
            content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
            version_id TEXT NOT NULL REFERENCES draft_versions(id) ON DELETE CASCADE,
            message TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS approvals (
            id TEXT PRIMARY KEY,
            content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
            version_id TEXT NOT NULL REFERENCES draft_versions(id) ON DELETE CASCADE,
            content_hash TEXT NOT NULL,
            approved_at TEXT NOT NULL,
            UNIQUE(content_item_id, version_id, content_hash)
        );

        CREATE TABLE IF NOT EXISTS writing_profiles (
            id TEXT PRIMARY KEY CHECK (id = 'default'),
            style_instructions TEXT NOT NULL,
            target_audience TEXT,
            language TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS author_memory (
            id TEXT PRIMARY KEY CHECK (id = 'default'),
            payload TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS publication_plans (
            id TEXT PRIMARY KEY,
            content_item_id TEXT NOT NULL UNIQUE REFERENCES content_items(id) ON DELETE CASCADE,
            version_id TEXT NOT NULL REFERENCES draft_versions(id) ON DELETE CASCADE,
            planned_for TEXT NOT NULL,
            timezone TEXT NOT NULL,
            status TEXT NOT NULL,
            external_confirmation_note TEXT,
            published_at TEXT,
            post_url TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS workflow_events (
            id TEXT PRIMARY KEY,
            content_item_id TEXT REFERENCES content_items(id) ON DELETE CASCADE,
            event_type TEXT NOT NULL,
            details_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS performance_snapshots (
            id TEXT PRIMARY KEY,
            content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
            publication_plan_id TEXT NOT NULL REFERENCES publication_plans(id) ON DELETE CASCADE,
            impressions INTEGER,
            reactions INTEGER,
            comments INTEGER,
            reposts INTEGER,
            notes TEXT,
            recorded_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS idempotency_records (
            operation TEXT NOT NULL,
            idempotency_key TEXT NOT NULL,
            request_hash TEXT NOT NULL,
            response_json TEXT NOT NULL,
            created_at TEXT NOT NULL,
            PRIMARY KEY(operation, idempotency_key)
        );

        CREATE INDEX IF NOT EXISTS idx_content_items_updated_at ON content_items(updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_sources_item ON source_references(content_item_id);
        CREATE INDEX IF NOT EXISTS idx_draft_versions_item ON draft_versions(content_item_id, version_number);
        CREATE INDEX IF NOT EXISTS idx_feedback_item ON review_feedback(content_item_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_workflow_events_item ON workflow_events(content_item_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_performance_snapshots_item
            ON performance_snapshots(content_item_id, recorded_at DESC);
        """
        with self._connect(write=True, initializing=True) as connection:
            connection.executescript(schema)
            self._add_missing_columns(connection, "content_items", {
                "confidentiality": "TEXT NOT NULL DEFAULT 'private'",
                "ai_allowed": "INTEGER NOT NULL DEFAULT 0",
                "publication_allowed": "INTEGER NOT NULL DEFAULT 0",
            })
            self._add_missing_columns(
                connection,
                "publication_plans",
                {"published_at": "TEXT", "post_url": "TEXT"},
            )
            connection.execute(
                """
                INSERT INTO writing_profiles
                    (id, style_instructions, target_audience, language, updated_at)
                VALUES ('default', ?, NULL, 'en', ?)
                ON CONFLICT DO NOTHING
                """,
                (
                    "Write clearly and specifically. Preserve the author's point of view; "
                    "do not invent experience or facts.",
                    _now().isoformat(),
                ),
            )

    def _add_missing_columns(self, connection: Any, table: str, columns: dict[str, str]) -> None:
        # Additive upgrade for databases created before a column existed; the names are constants.
        if self.database_url is not None:
            rows = connection.execute(
                "SELECT column_name FROM information_schema.columns "
                "WHERE table_schema = current_schema() AND table_name = ?",
                (table,),
            ).fetchall()
            existing = {row["column_name"] for row in rows}
        else:
            existing = {row["name"] for row in connection.execute(f"PRAGMA table_info({table})").fetchall()}
        for name, definition in columns.items():
            if name not in existing:
                connection.execute(f"ALTER TABLE {table} ADD COLUMN {name} {definition}")

    def _replay(
        self,
        connection: Any,
        operation: str,
        idempotency_key: str,
        payload: dict[str, Any],
        model_type: type[ModelT],
    ) -> ModelT | None:
        # Authorise inside the same write transaction, even for an idempotent retry.
        if self.ai_only and "content_item_id" in payload:
            self._get_content_item(connection, str(payload["content_item_id"]))
        row = connection.execute(
            "SELECT request_hash, response_json FROM idempotency_records WHERE operation = ? AND idempotency_key = ?",
            (operation, idempotency_key),
        ).fetchone()
        if row is None:
            return None
        if row["request_hash"] != _request_hash(payload):
            raise ConflictError(
                f"Idempotency key '{idempotency_key}' was already used for a different {operation} request."
            )
        result = model_type.model_validate_json(row["response_json"])
        if isinstance(result, ContentItemDetail) and operation != "create_content_item":
            current = self._get_content_item(connection, result.id)
            if self.ai_only:
                return current
            result.access = current.access
        return result

    def _remember(
        self,
        connection: Any,
        operation: str,
        idempotency_key: str,
        payload: dict[str, Any],
        response: BaseModel,
    ) -> None:
        connection.execute(
            """
            INSERT INTO idempotency_records
                (operation, idempotency_key, request_hash, response_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                operation,
                idempotency_key,
                _request_hash(payload),
                response.model_dump_json(),
                _now().isoformat(),
            ),
        )

    def create_content_item(
        self,
        *,
        title: str,
        raw_input: str,
        source_kind: ContentSourceKind,
        source_urls: Iterable[str],
        idempotency_key: str,
    ) -> ContentItemDetail:
        urls = list(dict.fromkeys(source_urls))
        payload = {
            "title": title,
            "raw_input": raw_input,
            "source_kind": source_kind.value,
            "source_urls": urls,
        }
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "create_content_item", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay

            item_id = uuid4().hex
            timestamp = _now().isoformat()
            connection.execute(
                """
                INSERT INTO content_items
                    (id, title, source_kind, raw_input, status, current_version_id, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, NULL, ?, ?)
                """,
                (item_id, title, source_kind.value, raw_input, ContentStatus.CAPTURED.value, timestamp, timestamp),
            )
            connection.executemany(
                """
                INSERT INTO source_references (id, content_item_id, url, title, note, created_at)
                VALUES (?, ?, ?, NULL, NULL, ?)
                """,
                [(uuid4().hex, item_id, url, timestamp) for url in urls],
            )
            self._record_event(
                connection,
                content_item_id=item_id,
                event_type="content_captured",
                details={"source_kind": source_kind.value},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, item_id, newly_created=True)
            self._remember(connection, "create_content_item", idempotency_key, payload, result)
            return result

    def list_content_items(
        self, status: ContentStatus | None, limit: int, q: str = "", offset: int = 0, published: bool | None = None
    ) -> ContentItemList:
        # Match literal substrings without LIKE wildcards, extensions or an external index.
        query = """SELECT ci.*, pub.version_id AS published_version_id
                   FROM content_items ci LEFT JOIN publication_plans pub
                   ON pub.content_item_id=ci.id AND pub.status='published'"""
        conditions = ["ci.status = ?" if status else "ci.status != ?"]
        params: list[Any] = [(status or ContentStatus.ARCHIVED).value]
        if self.ai_only:
            conditions.append("ci.confidentiality='shareable' AND ci.ai_allowed=1")
        if published is not None:
            conditions.append("pub.version_id IS NOT NULL" if published else
                              "(pub.version_id IS NULL OR pub.version_id <> ci.current_version_id)")
        if q.strip():
            upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÖŐÚÜŰáéíóöőúüű"
            lower = "abcdefghijklmnopqrstuvwxyzaeiooouuuaeiooouuu"
            mapping = str.maketrans(upper, lower)

            def fold(value: str) -> str:
                return unicodedata.normalize("NFC", value or "").translate(mapping)

            def contains(column: str) -> str:
                params.append(fold(q.strip()))
                if self.database_url:
                    return f"strpos(translate(normalize({column}, NFC), '{upper}', '{lower}'), ?) > 0"
                return f"instr(fold_hu({column}), ?) > 0"

            fields = [contains("ci.title"), contains("ci.raw_input")]
            for table, columns in [
                ("draft_versions", ["body"]), ("source_references", ["title", "note", "url"]),
                ("review_feedback", ["message"]),
            ]:
                checks = " OR ".join(contains(f"part.{column}") for column in columns)
                scope = ""
                if self.ai_only and table in {"draft_versions", "review_feedback"}:
                    column = "id" if table == "draft_versions" else "version_id"
                    scope = f"AND part.{column}=ci.current_version_id "
                fields.append(
                    f"EXISTS (SELECT 1 FROM {table} part WHERE part.content_item_id=ci.id {scope}AND ({checks}))"
                )
            conditions.append("(" + " OR ".join(fields) + ")")
        query += " WHERE " + " AND ".join(conditions) + " ORDER BY ci.updated_at DESC, ci.id DESC LIMIT ? OFFSET ?"
        with self._connect() as connection:
            if q.strip() and not self.database_url:
                connection.create_function("fold_hu", 1, fold, deterministic=True)
            rows = connection.execute(query, [*params, limit + 1, offset]).fetchall()
        items = [self._summary_from_row(row, row["published_version_id"]) for row in rows[:limit]]
        return ContentItemList(items=items, count=len(items), has_more=len(rows) > limit)

    def get_content_item(self, content_item_id: str) -> ContentItemDetail:
        with self._connect() as connection:
            return self._get_content_item(connection, content_item_id)

    def _require_publication_access(self, connection, item_id):
        row = connection.execute(
            "SELECT 1 FROM content_items WHERE id=? AND confidentiality='shareable' AND publication_allowed=1",
            (item_id,),
        ).fetchone()
        if not row:
            raise ConflictError("A közzétételhez külön engedély szükséges.")

    def change_access(self, item_id: str, expected: datetime, access: Access) -> ContentItemDetail:
        if self.ai_only:
            raise NotFoundError("Unavailable.")
        with self._connect(write=True) as db:
            current = self._get_content_item(db, item_id)
            if current.updated_at != expected:
                raise ConflictError("A bejegyzés közben megváltozott. Frissítsd.")
            stamp = _now().isoformat()
            db.execute("UPDATE content_items SET confidentiality=?, ai_allowed=?, publication_allowed=?, "
                       "updated_at=? WHERE id=?", (access.confidentiality, int(access.ai_allowed),
                                                  int(access.publication_allowed), stamp, item_id))
            self._record_event(db, content_item_id=item_id, event_type="access_changed",
                               details=access.model_dump(), timestamp=stamp)
            return self._get_content_item(db, item_id)

    def delete_content(self, item_id: str, expected: datetime) -> None:
        if self.ai_only:
            raise NotFoundError("Unavailable.")
        with self._connect(write=True) as db:
            if self._get_content_item(db, item_id).updated_at != expected:
                raise ConflictError("A bejegyzés közben megváltozott. Frissítsd.")
            # Old versions persisted full response snapshots, including source notes and drafts.
            rows = db.execute("SELECT operation, idempotency_key, response_json FROM idempotency_records")
            keys = [(r["operation"], r["idempotency_key"]) for r in rows
                    if json.loads(r["response_json"]).get("id") == item_id]
            db.executemany("DELETE FROM idempotency_records WHERE operation=? AND idempotency_key=?", keys)
            for table in ("performance_snapshots", "workflow_events", "publication_plans", "approvals",
                          "review_feedback", "draft_versions", "source_references"):
                db.execute(f"DELETE FROM {table} WHERE content_item_id=?", (item_id,))
            db.execute("DELETE FROM content_items WHERE id=?", (item_id,))

    def add_source(
        self, *, content_item_id: str, url: str, title: str | None, note: str,
        expected_current_version_id: str, idempotency_key: str,
    ) -> ContentItemDetail:
        payload = {"content_item_id": content_item_id, "url": url, "title": title, "note": note,
                   "expected_current_version_id": expected_current_version_id}
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "add_source", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            current = self._get_content_item(connection, content_item_id)
            if current.active_approval or current.status is ContentStatus.ARCHIVED:
                raise ConflictError("Forrás csak aktív, még nem jóváhagyott szöveghez adható.")
            if expected_current_version_id != (current.current_version_id or "source"):
                raise ConflictError("Új verzió érkezett. Ellenőrizd a szöveget.")
            if len(current.sources) >= 20 or any(source.url == url for source in current.sources):
                raise ConflictError("Ez a link már szerepel a források között, vagy elérted a 20 forrásos határt.")
            source_id, timestamp = uuid4().hex, _now().isoformat()
            connection.execute(
                "INSERT INTO source_references (id, content_item_id, url, title, note, created_at) "
                "VALUES (?,?,?,?,?,?)",
                (source_id, content_item_id, url, title, note, timestamp),
            )
            connection.execute("UPDATE content_items SET updated_at = ? WHERE id = ?", (timestamp, content_item_id))
            self._record_event(connection, content_item_id=content_item_id, event_type="source_added",
                               details={"source_id": source_id}, timestamp=timestamp)
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "add_source", idempotency_key, payload, result)
            return result

    def save_draft_version(
        self,
        *,
        content_item_id: str,
        body: str,
        change_summary: str | None,
        idempotency_key: str,
        expected_current_version_id: str,
    ) -> ContentItemDetail:
        payload = {
            "content_item_id": content_item_id,
            "body": body,
            "change_summary": change_summary,
        }
        payload["expected_current_version_id"] = expected_current_version_id
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "save_draft_version", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            current = self._get_content_item(connection, content_item_id)
            if current.status is ContentStatus.ARCHIVED:
                raise ConflictError("Archived content cannot receive a new draft version.")
            if expected_current_version_id != (current.current_version_id or "source"):
                raise ConflictError("A newer draft is available. Review it before saving your changes.")
            content_hash = _hash_text(body)
            if current.versions and current.versions[-1].content_hash == content_hash:
                result = current
            else:
                version_id = uuid4().hex
                version_number = len(current.versions) + 1
                timestamp = _now().isoformat()
                connection.execute(
                    """
                    INSERT INTO draft_versions
                        (id, content_item_id, version_number, body, content_hash, change_summary, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (version_id, content_item_id, version_number, body, content_hash, change_summary, timestamp),
                )
                connection.execute(
                    """
                    UPDATE content_items
                    SET current_version_id = ?, status = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (version_id, ContentStatus.DRAFT.value, timestamp, content_item_id),
                )
                self._cancel_active_plan(connection, content_item_id, timestamp)
                self._record_event(
                    connection,
                    content_item_id=content_item_id,
                    event_type="draft_version_saved",
                    details={"version_id": version_id, "version_number": version_number},
                    timestamp=timestamp,
                )
                result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "save_draft_version", idempotency_key, payload, result)
            return result

    def request_changes(
        self,
        *,
        content_item_id: str,
        version_id: str,
        message: str,
        idempotency_key: str,
    ) -> ContentItemDetail:
        payload = {"content_item_id": content_item_id, "version_id": version_id, "message": message}
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "request_changes", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            current = self._get_content_item(connection, content_item_id)
            if current.status is ContentStatus.ARCHIVED:
                raise ConflictError("Archived content cannot receive feedback.")
            if current.current_version_id != version_id:
                raise ConflictError("Feedback must target the current draft version.")
            timestamp = _now().isoformat()
            connection.execute(
                """
                INSERT INTO review_feedback (id, content_item_id, version_id, message, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (uuid4().hex, content_item_id, version_id, message, timestamp),
            )
            connection.execute(
                "UPDATE content_items SET status = ?, updated_at = ? WHERE id = ?",
                (ContentStatus.CHANGES_REQUESTED.value, timestamp, content_item_id),
            )
            self._cancel_active_plan(connection, content_item_id, timestamp)
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="changes_requested",
                details={"version_id": version_id},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "request_changes", idempotency_key, payload, result)
            return result

    def approve_draft(
        self,
        *,
        content_item_id: str,
        version_id: str,
        expected_content_hash: str,
        idempotency_key: str,
    ) -> ContentItemDetail:
        payload = {
            "content_item_id": content_item_id,
            "version_id": version_id,
            "expected_content_hash": expected_content_hash,
        }
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "approve_draft", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            current = self._get_content_item(connection, content_item_id)
            if current.status is ContentStatus.CHANGES_REQUESTED:
                raise ConflictError("Save a new draft version before approving requested changes.")
            if current.status is ContentStatus.ARCHIVED:
                raise ConflictError("Archived content cannot be approved.")
            if current.current_version_id != version_id:
                raise ConflictError("Only the current draft version can be approved.")
            version = next((candidate for candidate in current.versions if candidate.id == version_id), None)
            if version is None:
                raise NotFoundError(f"Draft version '{version_id}' was not found.")
            if version.content_hash != expected_content_hash or _hash_text(version.body) != expected_content_hash:
                raise ConflictError("The draft content changed. Review the current content hash before approving it.")
            timestamp = _now().isoformat()
            connection.execute(
                """
                INSERT INTO approvals
                    (id, content_item_id, version_id, content_hash, approved_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(content_item_id, version_id, content_hash)
                DO UPDATE SET approved_at = excluded.approved_at
                """,
                (uuid4().hex, content_item_id, version_id, expected_content_hash, timestamp),
            )
            connection.execute(
                "UPDATE content_items SET status = ?, updated_at = ? WHERE id = ?",
                (ContentStatus.APPROVED.value, timestamp, content_item_id),
            )
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="draft_approved",
                details={"version_id": version_id, "content_hash": expected_content_hash, "actor": "owner"},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "approve_draft", idempotency_key, payload, result)
            return result

    def revoke_approval(self, *, content_item_id: str, idempotency_key: str) -> ContentItemDetail:
        payload = {"content_item_id": content_item_id}
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "revoke_approval", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            current = self._get_content_item(connection, content_item_id)
            if current.status is not ContentStatus.APPROVED or current.active_approval is None:
                raise ConflictError("Only an actively approved draft can have its approval revoked.")
            timestamp = _now().isoformat()
            connection.execute(
                "UPDATE content_items SET status = ?, updated_at = ? WHERE id = ?",
                (ContentStatus.DRAFT.value, timestamp, content_item_id),
            )
            self._cancel_active_plan(connection, content_item_id, timestamp)
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="approval_revoked",
                details={"version_id": current.active_approval.version_id},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "revoke_approval", idempotency_key, payload, result)
            return result

    def archive_content_item(self, *, content_item_id: str, idempotency_key: str) -> ContentItemDetail:
        payload = {"content_item_id": content_item_id}
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "archive_content_item", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            current = self._get_content_item(connection, content_item_id)
            self._check_schedule(current)
            if current.status is ContentStatus.ARCHIVED:
                raise ConflictError("Content item is already archived.")
            timestamp = _now().isoformat()
            self._cancel_active_plan(connection, content_item_id, timestamp)
            connection.execute(
                "UPDATE content_items SET status = ?, updated_at = ? WHERE id = ?",
                (ContentStatus.ARCHIVED.value, timestamp, content_item_id),
            )
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="content_archived",
                details={"previous_status": current.status.value},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "archive_content_item", idempotency_key, payload, result)
            return result

    def update_writing_profile(
        self,
        *,
        style_instructions: str,
        target_audience: str | None,
        language: str,
        idempotency_key: str,
    ) -> WritingProfile:
        payload = {
            "style_instructions": style_instructions,
            "target_audience": target_audience,
            "language": language,
        }
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "update_writing_profile", idempotency_key, payload, WritingProfile)
            if replay is not None:
                return replay
            timestamp = _now().isoformat()
            connection.execute(
                """
                UPDATE writing_profiles
                SET style_instructions = ?, target_audience = ?, language = ?, updated_at = ?
                WHERE id = 'default'
                """,
                (style_instructions, target_audience, language, timestamp),
            )
            result = WritingProfile(
                style_instructions=style_instructions,
                target_audience=target_audience,
                language=language,
                updated_at=datetime.fromisoformat(timestamp),
            )
            self._record_event(
                connection,
                content_item_id=None,
                event_type="writing_profile_updated",
                details={"language": language},
                timestamp=timestamp,
            )
            self._remember(connection, "update_writing_profile", idempotency_key, payload, result)
            return result

    def set_publication_plan(
        self,
        *,
        content_item_id: str,
        version_id: str,
        planned_for: datetime,
        timezone: str,
        idempotency_key: str,
    ) -> ContentItemDetail:
        planned_for_iso = planned_for.isoformat()
        payload = {
            "content_item_id": content_item_id,
            "version_id": version_id,
            "planned_for": planned_for_iso,
            "timezone": timezone,
        }
        with self._connect(write=True) as connection:
            self._require_publication_access(connection, content_item_id)
            replay = self._replay(connection, "set_publication_plan", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            if planned_for.astimezone(UTC) <= _now():
                raise WorkflowError("'planned_for' must be in the future.")
            current = self._get_content_item(connection, content_item_id)
            self._check_schedule(current)
            if current.current_version_id != version_id or current.active_approval is None:
                raise ConflictError("Only the currently approved exact draft version can be planned.")

            existing = connection.execute(
                "SELECT id, status FROM publication_plans WHERE content_item_id = ?",
                (content_item_id,),
            ).fetchone()
            if existing is not None and existing["status"] == PublicationPlanStatus.PUBLISHED.value:
                raise ConflictError("A published plan cannot be replaced.")

            timestamp = _now().isoformat()
            plan_id = uuid4().hex
            connection.execute(
                """
                INSERT INTO publication_plans
                    (id, content_item_id, version_id, planned_for, timezone, status,
                     external_confirmation_note, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
                ON CONFLICT(content_item_id) DO UPDATE SET
                    id = excluded.id,
                    created_at = excluded.created_at,
                    version_id = excluded.version_id,
                    planned_for = excluded.planned_for,
                    timezone = excluded.timezone,
                    status = excluded.status,
                    external_confirmation_note = NULL,
                    updated_at = excluded.updated_at
                """,
                (
                    plan_id,
                    content_item_id,
                    version_id,
                    planned_for_iso,
                    timezone,
                    PublicationPlanStatus.PLANNED.value,
                    timestamp,
                    timestamp,
                ),
            )
            connection.execute("UPDATE content_items SET updated_at = ? WHERE id = ?", (timestamp, content_item_id))
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="publication_planned",
                details={"plan_id": plan_id, "version_id": version_id, "planned_for": planned_for_iso},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "set_publication_plan", idempotency_key, payload, result)
            return result

    def confirm_external_schedule(
        self,
        *,
        content_item_id: str,
        plan_id: str,
        version_id: str,
        confirmation_note: str,
        idempotency_key: str,
    ) -> ContentItemDetail:
        payload = {
            "content_item_id": content_item_id,
            "plan_id": plan_id,
            "version_id": version_id,
            "confirmation_note": confirmation_note,
        }
        with self._connect(write=True) as connection:
            self._require_publication_access(connection, content_item_id)
            replay = self._replay(connection, "confirm_external_schedule", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            plan = self._approved_plan(connection, content_item_id, plan_id, version_id)
            if plan["status"] != PublicationPlanStatus.PLANNED.value:
                raise ConflictError("Only an internally planned post can be confirmed as externally scheduled.")
            timestamp = _now().isoformat()
            connection.execute(
                """
                UPDATE publication_plans
                SET status = ?, external_confirmation_note = ?, updated_at = ?
                WHERE id = ?
                """,
                (PublicationPlanStatus.SCHEDULED_EXTERNALLY.value, confirmation_note, timestamp, plan_id),
            )
            connection.execute("UPDATE content_items SET updated_at = ? WHERE id = ?", (timestamp, content_item_id))
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="external_schedule_confirmed",
                details={"plan_id": plan_id},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "confirm_external_schedule", idempotency_key, payload, result)
            return result

    def mark_published(
        self,
        *,
        content_item_id: str,
        plan_id: str,
        version_id: str,
        confirmation_note: str | None,
        idempotency_key: str,
        post_url: str | None = None,
    ) -> ContentItemDetail:
        payload = {
            "content_item_id": content_item_id,
            "plan_id": plan_id,
            "version_id": version_id,
            "confirmation_note": confirmation_note,
        }
        if post_url is not None:
            payload["post_url"] = post_url
        with self._connect(write=True) as connection:
            self._require_publication_access(connection, content_item_id)
            replay = self._replay(connection, "mark_published", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            plan = self._approved_plan(connection, content_item_id, plan_id, version_id)
            if plan["status"] not in {
                PublicationPlanStatus.PLANNED.value,
                PublicationPlanStatus.SCHEDULED_EXTERNALLY.value,
            }:
                raise ConflictError("Only a planned or externally scheduled post can be marked as published.")
            timestamp = _now().isoformat()
            note = confirmation_note or plan["external_confirmation_note"]
            connection.execute(
                """
                UPDATE publication_plans
                SET status = ?, external_confirmation_note = ?, published_at = ?, post_url = ?, updated_at = ?
                WHERE id = ?
                """,
                (PublicationPlanStatus.PUBLISHED.value, note, timestamp, post_url, timestamp, plan_id),
            )
            connection.execute("UPDATE content_items SET updated_at = ? WHERE id = ?", (timestamp, content_item_id))
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="publication_confirmed",
                details={"plan_id": plan_id},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "mark_published", idempotency_key, payload, result)
            return result

    def record_direct_publication(
        self,
        *,
        content_item_id: str,
        version_id: str,
        published_at: datetime | None,
        timezone: str,
        post_url: str | None,
        confirmation_note: str | None,
        idempotency_key: str,
    ) -> ContentItemDetail:
        published_at_iso = published_at.isoformat() if published_at else None
        payload = {
            "content_item_id": content_item_id,
            "version_id": version_id,
            "published_at": published_at_iso,
            "timezone": timezone,
            "post_url": post_url,
            "confirmation_note": confirmation_note,
        }
        with self._connect(write=True) as connection:
            self._require_publication_access(connection, content_item_id)
            replay = self._replay(connection, "record_direct_publication", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            # The server clock is an execution detail, never part of an omitted-time retry key.
            published_at_iso = published_at_iso or _now().isoformat()
            current = self._get_content_item(connection, content_item_id)
            self._check_schedule(current)
            if current.current_version_id != version_id or current.active_approval is None:
                raise ConflictError("Only the currently approved exact draft version can be recorded as published.")

            existing = connection.execute(
                "SELECT id, status FROM publication_plans WHERE content_item_id = ?",
                (content_item_id,),
            ).fetchone()
            if existing is not None and existing["status"] == PublicationPlanStatus.PUBLISHED.value:
                raise ConflictError("This content item is already recorded as published.")

            timestamp = _now().isoformat()
            plan_id = (existing["id"] if existing and existing["status"] == PublicationPlanStatus.PLANNED.value
                       else uuid4().hex)
            # A direct post has no separate intention: the plan row records the confirmed fact itself.
            connection.execute(
                """
                INSERT INTO publication_plans
                    (id, content_item_id, version_id, planned_for, timezone, status,
                     external_confirmation_note, published_at, post_url, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(content_item_id) DO UPDATE SET
                    id = excluded.id,
                    created_at = excluded.created_at,
                    version_id = excluded.version_id,
                    planned_for = excluded.planned_for,
                    timezone = excluded.timezone,
                    status = excluded.status,
                    external_confirmation_note = excluded.external_confirmation_note,
                    published_at = excluded.published_at,
                    post_url = excluded.post_url,
                    updated_at = excluded.updated_at
                """,
                (
                    plan_id,
                    content_item_id,
                    version_id,
                    published_at_iso,
                    timezone,
                    PublicationPlanStatus.PUBLISHED.value,
                    confirmation_note,
                    published_at_iso,
                    post_url,
                    timestamp,
                    timestamp,
                ),
            )
            connection.execute("UPDATE content_items SET updated_at = ? WHERE id = ?", (timestamp, content_item_id))
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="publication_confirmed",
                details={"plan_id": plan_id, "version_id": version_id, "direct": True},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "record_direct_publication", idempotency_key, payload, result)
            return result

    def get_author_memory(self) -> AuthorMemory:
        with self._connect() as connection:
            row = connection.execute("SELECT payload FROM author_memory WHERE id = 'default'").fetchone()
            return AuthorMemory.model_validate_json(row["payload"]) if row else AuthorMemory()

    def update_author_memory(self, memory: AuthorMemory, idempotency_key: str) -> AuthorMemory:
        payload = memory.model_dump(mode="json")
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "update_author_memory", idempotency_key, payload, AuthorMemory)
            if replay is not None:
                return replay
            row = connection.execute("SELECT payload FROM author_memory WHERE id = 'default'").fetchone()
            current = AuthorMemory.model_validate_json(row["payload"]) if row else AuthorMemory()
            if current.revision != memory.revision:
                raise ConflictError("A profil vagy a posztgyűjtemény közben megváltozott. Töltsd újra mentés előtt.")
            result = memory.model_copy(update={"revision": uuid4().hex})
            connection.execute(
                "INSERT INTO author_memory (id, payload) VALUES ('default', ?) "
                "ON CONFLICT (id) DO UPDATE SET payload = excluded.payload",
                (result.model_dump_json(),),
            )
            self._record_event(connection, content_item_id=None, event_type="author_memory_updated",
                               details={"post_count": len(result.past_posts)}, timestamp=_now().isoformat())
            # A replaced profile may have removed examples. Never replay a deleted copy.
            connection.execute("DELETE FROM idempotency_records WHERE operation='update_author_memory'")
            self._remember(connection, "update_author_memory", idempotency_key, payload, result)
            return result

    def get_writing_context(self, max_examples: int) -> WritingContext:
        with self._connect() as connection:
            profile_row = connection.execute("SELECT * FROM writing_profiles WHERE id = 'default'").fetchone()
            memory_row = connection.execute("SELECT payload FROM author_memory WHERE id = 'default'").fetchone()
            example_rows = connection.execute(
                """
                WITH candidates AS (
                    SELECT
                        ci.id AS content_item_id,
                        ci.title,
                        dv.body,
                        a.approved_at,
                        ROW_NUMBER() OVER (
                            PARTITION BY ci.id
                            ORDER BY a.approved_at DESC
                        ) AS item_rank
                    FROM approvals a
                    JOIN content_items ci ON ci.id = a.content_item_id
                    JOIN draft_versions dv ON dv.id = a.version_id AND dv.content_hash = a.content_hash
                    LEFT JOIN publication_plans pp
                        ON pp.content_item_id = ci.id
                        AND pp.version_id = a.version_id
                        AND pp.status = 'published'
                    WHERE
                          ci.confidentiality='shareable' AND ci.ai_allowed=1 AND
                          ((ci.status = 'approved' AND ci.current_version_id = a.version_id)
                        OR pp.id IS NOT NULL)
                )
                SELECT content_item_id, title, body, approved_at
                FROM candidates
                WHERE item_rank = 1
                ORDER BY approved_at DESC
                LIMIT ?
                """,
                (max_examples,),
            ).fetchall()
        if profile_row is None:  # pragma: no cover - protected by initialize()
            raise WorkflowError("The default writing profile is missing.")
        memory = AuthorMemory.model_validate_json(memory_row["payload"]) if memory_row else AuthorMemory()
        return WritingContext(
            past_post_topics=[{"title": post.title, "topics": post.topics}
                              for post in memory.past_posts if post.use_as_example],
            author_memory=memory.model_copy(update={"past_posts": [
                post for post in memory.past_posts if post.use_as_example
            ][:max_examples]}),
            profile=WritingProfile(
                style_instructions=profile_row["style_instructions"],
                target_audience=profile_row["target_audience"],
                language=profile_row["language"],
                updated_at=datetime.fromisoformat(profile_row["updated_at"]),
            ),
            approved_examples=[
                WritingExample(
                    content_item_id=row["content_item_id"],
                    title=row["title"],
                    body=row["body"],
                    approved_at=datetime.fromisoformat(row["approved_at"]),
                )
                for row in example_rows
            ],
        )

    def export_workspace(self) -> WorkspaceExport:
        profile = self.get_writing_context(max_examples=0).profile
        with self._connect() as connection:
            item_rows = connection.execute("SELECT id FROM content_items ORDER BY created_at, id").fetchall()
            items = [self._get_content_item(connection, row["id"]) for row in item_rows]
        return WorkspaceExport(exported_at=_now(), writing_profile=profile, content_items=items,
                               author_memory=self.get_author_memory())

    def record_performance_snapshot(
        self,
        *,
        content_item_id: str,
        impressions: int | None,
        reactions: int | None,
        comments: int | None,
        reposts: int | None,
        notes: str | None,
        idempotency_key: str,
    ) -> ContentItemDetail:
        payload = {
            "content_item_id": content_item_id,
            "impressions": impressions,
            "reactions": reactions,
            "comments": comments,
            "reposts": reposts,
            "notes": notes,
        }
        with self._connect(write=True) as connection:
            replay = self._replay(
                connection,
                "record_performance_snapshot",
                idempotency_key,
                payload,
                ContentItemDetail,
            )
            if replay is not None:
                return replay
            current = self._get_content_item(connection, content_item_id)
            if (
                current.publication_plan is None
                or current.publication_plan.status != PublicationPlanStatus.PUBLISHED
            ):
                raise ConflictError("Performance can be recorded only after publication is confirmed.")
            timestamp = _now().isoformat()
            snapshot_id = uuid4().hex
            connection.execute(
                """
                INSERT INTO performance_snapshots
                    (id, content_item_id, publication_plan_id, impressions, reactions, comments, reposts, notes,
                     recorded_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    snapshot_id,
                    content_item_id,
                    current.publication_plan.id,
                    impressions,
                    reactions,
                    comments,
                    reposts,
                    notes,
                    timestamp,
                ),
            )
            connection.execute("UPDATE content_items SET updated_at = ? WHERE id = ?", (timestamp, content_item_id))
            self._record_event(
                connection,
                content_item_id=content_item_id,
                event_type="performance_snapshot_recorded",
                details={"snapshot_id": snapshot_id},
                timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "record_performance_snapshot", idempotency_key, payload, result)
            return result

    @staticmethod
    def _record_event(
        connection: Any,
        *,
        content_item_id: str | None,
        event_type: str,
        details: dict[str, str | int | bool | None],
        timestamp: str,
    ) -> None:
        # Windows clocks can return the same instant for successive transactions.
        # Mutations hold the workspace write lock, so this also orders API/MCP events.
        previous = connection.execute("SELECT MAX(created_at) AS latest FROM workflow_events").fetchone()
        if previous and previous["latest"]:
            latest = datetime.fromisoformat(previous["latest"])
            if datetime.fromisoformat(timestamp) <= latest:
                timestamp = (latest + timedelta(microseconds=1)).isoformat()
        connection.execute(
            """
            INSERT INTO workflow_events (id, content_item_id, event_type, details_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                uuid4().hex,
                content_item_id,
                event_type,
                json.dumps(details, ensure_ascii=False, sort_keys=True),
                timestamp,
            ),
        )

    def _cancel_active_plan(
        self,
        connection: Any,
        content_item_id: str,
        timestamp: str,
    ) -> None:
        plan = connection.execute(
            """
            SELECT id FROM publication_plans
            WHERE content_item_id = ? AND status IN (?, ?)
            """,
            (
                content_item_id,
                PublicationPlanStatus.PLANNED.value,
                PublicationPlanStatus.SCHEDULED_EXTERNALLY.value,
            ),
        ).fetchone()
        if plan is None:
            return
        connection.execute(
            "UPDATE publication_plans SET status = ?, updated_at = ? WHERE id = ?",
            (PublicationPlanStatus.CANCELLED.value, timestamp, plan["id"]),
        )
        self._record_event(
            connection,
            content_item_id=content_item_id,
            event_type="publication_plan_cancelled",
            details={"plan_id": plan["id"], "reason": "content_changed"},
            timestamp=timestamp,
        )

    @staticmethod
    def _check_schedule(current: ContentItemDetail) -> None:
        plan = current.publication_plan
        if plan and (plan.status is PublicationPlanStatus.SCHEDULED_EXTERNALLY or
                     (plan.status is PublicationPlanStatus.CANCELLED and plan.external_confirmation_note)):
            raise ConflictError("Ellenőrizd a korábbi időzítést a LinkedInen, majd igazold vissza az ellenőrzést.")

    def acknowledge_schedule(self, content_item_id: str, plan_id: str, idempotency_key: str) -> ContentItemDetail:
        payload = {"content_item_id": content_item_id, "plan_id": plan_id}
        with self._connect(write=True) as connection:
            replay = self._replay(connection, "ack_schedule", idempotency_key, payload, ContentItemDetail)
            if replay is not None:
                return replay
            plan = self._require_plan(connection, content_item_id, plan_id)
            if plan["status"] != PublicationPlanStatus.CANCELLED.value or not plan["external_confirmation_note"]:
                raise ConflictError("No outstanding external schedule for this plan.")
            timestamp = _now().isoformat()
            connection.execute(
                "UPDATE publication_plans SET external_confirmation_note = NULL, updated_at = ? WHERE id = ?",
                (timestamp, plan_id),
            )
            self._record_event(
                connection, content_item_id=content_item_id, event_type="external_schedule_checked",
                details={"plan_id": plan_id, "original_note": plan["external_confirmation_note"]}, timestamp=timestamp,
            )
            result = self._get_content_item(connection, content_item_id)
            self._remember(connection, "ack_schedule", idempotency_key, payload, result)
            return result

    def _approved_plan(self, connection: Any, content_item_id: str, plan_id: str, version_id: str) -> Any:
        plan = self._require_plan(connection, content_item_id, plan_id)
        current = self._get_content_item(connection, content_item_id)
        if (plan["version_id"] != version_id or current.current_version_id != version_id
                or not current.active_approval or current.active_approval.version_id != version_id):
            raise ConflictError("The plan no longer matches the approved version.")
        return plan

    @staticmethod
    def _require_plan(
        connection: Any,
        content_item_id: str,
        plan_id: str,
    ) -> Any:
        plan = connection.execute(
            "SELECT * FROM publication_plans WHERE id = ? AND content_item_id = ?",
            (plan_id, content_item_id),
        ).fetchone()
        if plan is None:
            raise ConflictError("This publication plan has changed. Review the current plan.")
        return plan

    def _get_content_item(self, connection: Any, content_item_id: str, *, newly_created=False) -> ContentItemDetail:
        scope = " AND confidentiality='shareable' AND ai_allowed=1" if self.ai_only and not newly_created else ""
        row = connection.execute("SELECT * FROM content_items WHERE id = ?" + scope, (content_item_id,)).fetchone()
        if row is None:
            raise NotFoundError(f"Content item '{content_item_id}' was not found.")
        source_rows = connection.execute(
            "SELECT * FROM source_references WHERE content_item_id = ? ORDER BY created_at, id",
            (content_item_id,),
        ).fetchall()
        version_rows = connection.execute(
            "SELECT * FROM draft_versions WHERE content_item_id = ? ORDER BY version_number",
            (content_item_id,),
        ).fetchall()
        feedback_rows = connection.execute(
            "SELECT * FROM review_feedback WHERE content_item_id = ? ORDER BY created_at, id",
            (content_item_id,),
        ).fetchall()
        plan_row = connection.execute(
            "SELECT * FROM publication_plans WHERE content_item_id = ?",
            (content_item_id,),
        ).fetchone()
        event_rows = connection.execute(
            "SELECT * FROM workflow_events WHERE content_item_id = ? ORDER BY created_at DESC, id DESC",
            (content_item_id,),
        ).fetchall()
        performance_rows = connection.execute(
            "SELECT * FROM performance_snapshots WHERE content_item_id = ? ORDER BY recorded_at DESC, id DESC",
            (content_item_id,),
        ).fetchall()
        approval_row = None
        if row["current_version_id"] is not None:
            approval_row = connection.execute(
                """
                SELECT a.* FROM approvals a
                JOIN draft_versions dv ON dv.id = a.version_id AND dv.content_hash = a.content_hash
                WHERE a.content_item_id = ? AND a.version_id = ?
                ORDER BY a.approved_at DESC LIMIT 1
                """,
                (content_item_id, row["current_version_id"]),
            ).fetchone()
        published = plan_row["version_id"] if plan_row and plan_row["status"] == "published" else None
        summary = self._summary_from_row(row, published)
        return ContentItemDetail(
            **summary.model_dump(),
            raw_input=row["raw_input"],
            sources=[
                SourceReference(
                    id=source["id"],
                    url=source["url"],
                    title=source["title"],
                    note=source["note"],
                    created_at=datetime.fromisoformat(source["created_at"]),
                )
                for source in source_rows
            ],
            versions=[
                DraftVersion(
                    id=version["id"],
                    content_item_id=version["content_item_id"],
                    version_number=version["version_number"],
                    body=version["body"],
                    content_hash=version["content_hash"],
                    change_summary=version["change_summary"],
                    created_at=datetime.fromisoformat(version["created_at"]),
                )
                for version in version_rows
            ],
            feedback=[
                ReviewFeedback(
                    id=feedback["id"],
                    content_item_id=feedback["content_item_id"],
                    version_id=feedback["version_id"],
                    message=feedback["message"],
                    created_at=datetime.fromisoformat(feedback["created_at"]),
                )
                for feedback in feedback_rows
            ],
            active_approval=(
                Approval(
                    id=approval_row["id"],
                    content_item_id=approval_row["content_item_id"],
                    version_id=approval_row["version_id"],
                    content_hash=approval_row["content_hash"],
                    approved_at=datetime.fromisoformat(approval_row["approved_at"]),
                )
                if approval_row is not None and row["status"] == ContentStatus.APPROVED.value
                else None
            ),
            publication_plan=(
                PublicationPlan(
                    id=plan_row["id"],
                    content_item_id=plan_row["content_item_id"],
                    version_id=plan_row["version_id"],
                    planned_for=datetime.fromisoformat(plan_row["planned_for"]),
                    timezone=plan_row["timezone"],
                    status=PublicationPlanStatus(plan_row["status"]),
                    external_confirmation_note=plan_row["external_confirmation_note"],
                    published_at=(
                        datetime.fromisoformat(plan_row["published_at"]) if plan_row["published_at"] else None
                    ),
                    post_url=plan_row["post_url"],
                    created_at=datetime.fromisoformat(plan_row["created_at"]),
                    updated_at=datetime.fromisoformat(plan_row["updated_at"]),
                )
                if plan_row is not None
                else None
            ),
            events=[
                WorkflowEvent(
                    id=event["id"],
                    content_item_id=event["content_item_id"],
                    event_type=event["event_type"],
                    details=json.loads(event["details_json"]),
                    created_at=datetime.fromisoformat(event["created_at"]),
                )
                for event in event_rows
            ],
            performance_snapshots=[
                PerformanceSnapshot(
                    id=snapshot["id"],
                    content_item_id=snapshot["content_item_id"],
                    publication_plan_id=snapshot["publication_plan_id"],
                    impressions=snapshot["impressions"],
                    reactions=snapshot["reactions"],
                    comments=snapshot["comments"],
                    reposts=snapshot["reposts"],
                    notes=snapshot["notes"],
                    recorded_at=datetime.fromisoformat(snapshot["recorded_at"]),
                )
                for snapshot in performance_rows
            ],
        )

    @staticmethod
    def _summary_from_row(row: Any, published_version_id: str | None = None) -> ContentItemSummary:
        return ContentItemSummary(
            published_version_id=published_version_id,
            access=Access(confidentiality=row["confidentiality"], ai_allowed=bool(row["ai_allowed"]),
                          publication_allowed=bool(row["publication_allowed"])),
            id=row["id"],
            title=row["title"],
            source_kind=ContentSourceKind(row["source_kind"]),
            status=ContentStatus(row["status"]),
            current_version_id=row["current_version_id"],
            created_at=datetime.fromisoformat(row["created_at"]),
            updated_at=datetime.fromisoformat(row["updated_at"]),
        )


class SQLiteContentRepository(SqlContentRepository):
    def __init__(self, database_path: Path | str) -> None:
        super().__init__(database_path)


class PostgresContentRepository(SqlContentRepository):
    def __init__(self, database_url: str, schema: str | None = None) -> None:
        if not database_url.startswith(("postgresql://", "postgres://")):
            raise ValueError("PostgresContentRepository requires a PostgreSQL connection URL.")
        super().__init__(database_url, schema)
