"""Small owner-managed notebook. Evidence is local data, never fetched by the server."""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from datetime import UTC, date, datetime
from typing import Literal
from urllib.parse import urlsplit
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.content.models import Access
from app.content.repository import ConflictError, NotFoundError, SqlContentRepository, WorkflowError

Kind = Literal["experience", "observation", "decision", "lesson", "opinion", "reading", "milestone", "published_post"]


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class EvidenceInput(InputModel):
    url: str = Field(max_length=2000)
    note: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def check_url(self):
        value = urlsplit(self.url)
        if (value.scheme not in ("http", "https") or not value.hostname or value.username is not None
                or "\\" in self.url or any(c.isspace() or ord(c) < 32 for c in self.url)):
            raise ValueError("Invalid source URL")
        _ = value.port
        return self


class Evidence(EvidenceInput):
    id: str


class Note(InputModel):
    body: str = Field(min_length=1, max_length=20000)
    title: str = Field(default="", max_length=160)
    experienced_on: date = Field(default_factory=date.today, strict=False)
    kind: Kind = "experience"
    project: str = Field(default="", max_length=100)
    tags: list[str] = Field(default_factory=list, max_length=20)
    evidence: list[EvidenceInput] = Field(default_factory=list, max_length=10)

    @field_validator("experienced_on", mode="before")
    @classmethod
    def validate_date(cls, value):
        if type(value) is not date and (not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value)):
            raise ValueError("Use YYYY-MM-DD")
        return value

    @model_validator(mode="after")
    def validate_note(self):
        if not self.title:
            self.title = self.body.splitlines()[0][:100]
        if any(not t or len(t) > 60 for t in self.tags):
            raise ValueError("Invalid tag")
        self.tags = list(dict.fromkeys(self.tags))
        if len({s.url for s in self.evidence}) != len(self.evidence):
            raise ValueError("Repeated source")
        return self

    def fingerprint(self):
        body = " ".join(unicodedata.normalize("NFC", self.body).split())
        prefix = "post" if self.kind == "published_post" else self.experienced_on.isoformat()
        return hashlib.sha256(f"{prefix}\n{body}".encode()).hexdigest()


class Record(Note):
    id: str
    created_at: datetime
    updated_at: datetime
    access: Access
    evidence: list[Evidence]


class Match(BaseModel):
    id: str
    title: str
    experienced_on: date
    project: str
    kind: Kind
    tags: list[str]
    access: Access
    updated_at: datetime


class Matches(BaseModel):
    items: list[Match]
    has_more: bool


class Search(InputModel):
    q: str = Field(default="", max_length=200)
    project: str = Field(default="", max_length=100)
    tag: str = Field(default="", max_length=60)
    kind: Kind | None = None
    since: date | None = None
    until: date | None = None
    offset: int = Field(default=0, ge=0, le=10000000)
    limit: int = Field(default=30, ge=1, le=100)
    for_publication: bool = False


def fold(value: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", value.casefold()) if not unicodedata.combining(c))


def unpack(row) -> Record:
    return Record(**{k: row[k] for k in ("id", "title", "body", "experienced_on", "kind", "project",
                                        "created_at", "updated_at")},
                  tags=json.loads(row["tags_json"]), evidence=json.loads(row["evidence_json"]),
                  access=Access(confidentiality=row["confidentiality"], ai_allowed=bool(row["ai_allowed"]),
                                publication_allowed=bool(row["publication_allowed"])))


def fields(note: Note, previous: Record | None = None):
    prior = {s.url: s.id for s in previous.evidence} if previous else {}
    sources = [{**s.model_dump(), "id": prior.get(s.url) or uuid4().hex} for s in note.evidence]
    return (note.title, note.body, note.experienced_on.isoformat(), note.kind, note.project,
            json.dumps(note.tags, ensure_ascii=False), json.dumps(sources, ensure_ascii=False), note.fingerprint())


class Notebook:
    def __init__(self, repository: SqlContentRepository):
        self.repository = repository

    @property
    def scope(self):
        return " AND confidentiality='shareable' AND ai_allowed=1" if self.repository.ai_only else ""

    def _owner(self):
        if self.repository.ai_only:
            raise NotFoundError("Unavailable.")

    def _one(self, db, key: str, expected: datetime | None = None):
        row = db.execute("SELECT * FROM knowledge_records WHERE id=?" + self.scope, (key,)).fetchone()
        if not row:
            raise NotFoundError("A jegyzet nem érhető el.")
        record = unpack(row)
        if expected and expected != record.updated_at:
            raise ConflictError("A jegyzet másik lapon megváltozott. Másold ki a módosításaidat, majd nyisd meg újra.")
        return record

    def get(self, key: str) -> Record:
        with self.repository._connect() as db:
            return self._one(db, key)

    def search(self, filters: Search) -> Matches:
        if filters.since and filters.until and filters.since > filters.until:
            raise WorkflowError("A kezdőnap nem lehet később a zárónapnál.")
        query = "SELECT * FROM knowledge_records WHERE 1=1" + self.scope
        params = []
        if filters.for_publication:
            query += " AND publication_allowed=1 AND confidentiality='shareable'"
        for expr, value in (("kind=?", filters.kind), ("experienced_on>=?", filters.since),
                            ("experienced_on<=?", filters.until)):
            if value:
                query += " AND " + expr
                params.append(str(value))
        query += " ORDER BY experienced_on DESC, created_at DESC, id DESC"
        items = []
        skip = filters.offset
        key, project, tag = map(fold, (filters.q, filters.project, filters.tag))
        with self.repository._connect() as db:
            for row in db.execute(query, params):
                note = unpack(row)
                if project and fold(note.project) != project or tag and tag not in map(fold, note.tags):
                    continue
                text = [note.title, note.body, note.project, *note.tags,
                        *(v for source in note.evidence for v in (source.url, source.note))]
                if key and not any(key in fold(v) for v in text):
                    continue
                if skip:
                    skip -= 1
                    continue
                if len(items) == filters.limit:
                    return Matches(items=items, has_more=True)
                items.append(Match.model_validate(note, from_attributes=True))
        return Matches(items=items, has_more=False)

    def export(self) -> list[Record]:
        self._owner()
        with self.repository._connect() as db:
            return [unpack(r) for r in db.execute("SELECT * FROM knowledge_records ORDER BY created_at, id")]

    def ingest(self, notes: list[Note], *, preview: bool):
        self._owner()
        seen = set()
        results = []
        with self.repository._connect(write=not preview) as db:
            for note in notes:
                fingerprint = note.fingerprint()
                row = db.execute("SELECT id FROM knowledge_records WHERE fingerprint=?", (fingerprint,)).fetchone()
                duplicate = bool(row or fingerprint in seen)
                seen.add(fingerprint)
                key = row["id"] if row else None
                if not preview and not duplicate:
                    key = uuid4().hex
                    now = datetime.now(UTC).isoformat()
                    db.execute("INSERT INTO knowledge_records (id,title,body,experienced_on,kind,project,tags_json,"
                               "evidence_json,fingerprint,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                               (key, *fields(note), now, now))
                results.append({"id": key, "title": note.title, "duplicate": duplicate})
        return results

    def update(self, key: str, expected: datetime, note: Note) -> Record:
        self._owner()
        with self.repository._connect(write=True) as db:
            current = self._one(db, key, expected)
            if db.execute("SELECT 1 FROM knowledge_records WHERE fingerprint=? AND id<>?",
                          (note.fingerprint(), key)).fetchone():
                raise ConflictError("Ez a szöveg már szerepel a gyűjteményben.")
            # Changed evidence or words must be reviewed before sharing again.
            db.execute("UPDATE knowledge_records SET title=?,body=?,experienced_on=?,kind=?,project=?,tags_json=?,"
                       "evidence_json=?,fingerprint=?,updated_at=?,confidentiality='private',ai_allowed=0,"
                       "publication_allowed=0 WHERE id=?", (*fields(note, current), datetime.now(UTC).isoformat(), key))
            return self._one(db, key)

    def access(self, key: str, expected: datetime, access: Access) -> Record:
        self._owner()
        with self.repository._connect(write=True) as db:
            self._one(db, key, expected)
            db.execute("UPDATE knowledge_records SET confidentiality=?,ai_allowed=?,publication_allowed=?,"
                       "updated_at=? WHERE id=?", (access.confidentiality, int(access.ai_allowed),
                                                  int(access.publication_allowed), datetime.now(UTC).isoformat(), key))
            return self._one(db, key)

    def delete(self, key: str, expected: datetime):
        self._owner()
        with self.repository._connect(write=True) as db:
            self._one(db, key, expected)
            db.execute("DELETE FROM knowledge_records WHERE id=?", (key,))
