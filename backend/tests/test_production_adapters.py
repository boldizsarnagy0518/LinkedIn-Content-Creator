import asyncio
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import create_autospec

import jwt
import psycopg
from cryptography.hazmat.primitives.asymmetric import rsa
from jwt import InvalidTokenError
from pytest import raises

from app.auth import SupabaseJwtVerifier
from app.content.repository import _PostgresConnection


def test_postgres_adapter_translates_placeholders_for_single_and_batch_writes() -> None:
    raw = create_autospec(psycopg.Connection, instance=True, spec_set=True)
    cursor = create_autospec(psycopg.Cursor, instance=True, spec_set=True)
    raw.cursor.return_value.__enter__.return_value = cursor
    connection = _PostgresConnection(raw)

    connection.execute("INSERT INTO sample VALUES (?, ?)", ("one", 1))
    connection.executemany("INSERT INTO sample VALUES (?, ?)", [("two", 2), ("three", 3)])

    raw.execute.assert_called_once_with("INSERT INTO sample VALUES (%s, %s)", ("one", 1))
    cursor.executemany.assert_called_once_with("INSERT INTO sample VALUES (%s, %s)", [("two", 2), ("three", 3)])
    raw.cursor.return_value.__exit__.assert_called_once()


def test_supabase_verifier_accepts_only_the_configured_owner() -> None:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    verifier = SupabaseJwtVerifier(
        supabase_url="https://project.supabase.co",
        audience="authenticated",
        owner_user_id="owner-id",
    )
    verifier.jwks = SimpleNamespace(
        get_signing_key_from_jwt=lambda _: SimpleNamespace(key=private_key.public_key())
    )
    base_claims = {
        "aud": "authenticated",
        "iss": "https://project.supabase.co/auth/v1",
        "exp": datetime.now(UTC) + timedelta(minutes=5),
    }
    owner_token = jwt.encode({**base_claims, "sub": "owner-id"}, private_key, algorithm="RS256")
    stranger_token = jwt.encode({**base_claims, "sub": "stranger-id"}, private_key, algorithm="RS256")

    assert asyncio.run(verifier.verify_claims(owner_token))["sub"] == "owner-id"
    with raises(InvalidTokenError):
        asyncio.run(verifier.verify_claims(stranger_token))


def test_postgres_schema_is_selected_inside_every_transaction(monkeypatch) -> None:
    from unittest.mock import MagicMock

    from app.content.repository import PostgresContentRepository

    raw = MagicMock()
    raw.execute.return_value.fetchall.return_value = []
    monkeypatch.setattr(psycopg, "connect", lambda *args, **kwargs: raw)
    repository = PostgresContentRepository("postgresql://user:secret@pooler.test/db", "contentops")

    def statements() -> list[str]:
        return [call.args[0] for call in raw.execute.call_args_list]

    raw.execute.reset_mock()
    with repository._connect():
        pass
    # The isolation level must stay the first statement of a read transaction.
    assert statements() == [
        "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
        'SET LOCAL search_path TO "contentops"',
    ]

    raw.execute.reset_mock()
    with repository._connect(write=True):
        pass
    assert statements() == ['SET LOCAL search_path TO "contentops"', "SELECT pg_advisory_xact_lock(734019265)"]


def test_database_schema_name_is_validated(tmp_path) -> None:
    from app.content.repository import PostgresContentRepository, SqlContentRepository

    for name in ('contentops"; DROP SCHEMA public; --', "Content Ops", ""):
        with raises(ValueError, match="schema"):
            PostgresContentRepository("postgresql://user:secret@pooler.test/db", name)
    with raises(ValueError, match="schema"):
        SqlContentRepository(tmp_path / "local.db", "contentops")
