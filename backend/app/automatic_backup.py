"""Local-only snapshots. Never let a daily copy error change an already committed write."""
import os
import re
import sqlite3
from contextlib import closing
from datetime import date, datetime
from pathlib import Path
from threading import Lock
from uuid import uuid4

from app.backup import copy_workspace

_DAILY = re.compile(r"daily-\d{4}-\d{2}-\d{2}\.db")
_ERRORS = (OSError, sqlite3.Error, ValueError)


class LocalBackups:
    def __init__(self, path: Path, keep: int):
        self.path = path.resolve()
        self.directory = self.path.parent / ".contentops-backups" / self.path.name
        self.keep = keep
        self.failed = False
        self._lock = Lock()
        self._verified: Path | None = None

    def before_upgrade(self):
        if not self.path.is_file() or not self.path.stat().st_size:
            return
        with closing(sqlite3.connect(self.path.as_uri() + "?mode=ro", uri=True)) as db:
            if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='content_items'").fetchone():
                return
            columns = {row[1] for row in db.execute("PRAGMA table_info(publication_plans)")}
            access = {row[1] for row in db.execute("PRAGMA table_info(content_items)")}
            knowledge = db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='knowledge_records'"
            ).fetchone()
            indexed = db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_sources_item'"
            ).fetchone()
        if (not indexed or not knowledge or not {"published_at", "post_url"} <= columns
                or not {"confidentiality", "ai_allowed", "publication_allowed"} <= access):
            # Deliberately fail closed before changing a legacy database.
            stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
            self._publish(self.directory / f"upgrade-{stamp}-{uuid4().hex}.db")

    def _publish(self, target: Path):
        # Independent unique staging files for the web and MCP processes. Only a
        # complete, integrity-checked backup is ever visible under the daily name.
        temp = self.directory / f".pending-{uuid4().hex}.db"
        copy_workspace(self.path, temp)
        try:
            os.replace(temp, target)
        finally:
            temp.unlink(missing_ok=True)

    def _daily_files(self):
        if not self.directory.is_dir():
            return []
        return sorted(
            (p for p in self.directory.iterdir() if _DAILY.fullmatch(p.name) and not p.is_symlink() and p.is_file()),
            reverse=True,
        )

    def _verify(self, target: Path) -> bool:
        if not target.is_file() or target.is_symlink():
            return False
        if self._verified == target:
            return True
        try:
            with closing(sqlite3.connect(target.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
                db.execute("SELECT 1 FROM content_items LIMIT 1")
                return (db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
                        and not db.execute("PRAGMA foreign_key_check").fetchone())
        except sqlite3.DatabaseError:
            return False

    def after_write(self):
        with self._lock:
            try:
                target = self.directory / f"daily-{date.today().isoformat()}.db"
                if not self._verify(target):
                    self._publish(target)
                if self._verified != target or self.failed:
                    for old in self._daily_files()[self.keep:]:
                        if old < target:
                            old.unlink(missing_ok=True)
                self._verified = target
                self.failed = False
            except _ERRORS:
                self.failed = True

    def status(self):
        with self._lock:
            try:
                files = self._daily_files()
                if not files:
                    return {"state": "error" if self.failed else "pending", "keep": self.keep}
                latest = files[0]
                self._verified = None
                if self.failed or not self._verify(latest):
                    return {"state": "error"}
                self._verified = latest
                return {"state": "verified", "date": latest.stem[6:], "keep": self.keep}
            except _ERRORS:
                return {"state": "error"}
