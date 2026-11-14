from pathlib import Path

from app.content.ports import ContentRepository
from app.content.repository import PostgresContentRepository, SQLiteContentRepository


def create_content_repository(
    *,
    database_path: Path | str,
    database_url: str | None = None,
    database_schema: str | None = None,
) -> ContentRepository:
    if database_url:
        return PostgresContentRepository(database_url, database_schema or None)
    return SQLiteContentRepository(database_path)
