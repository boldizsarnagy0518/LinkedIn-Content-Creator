"""Isolate imports and MCP subprocesses before collecting any test modules."""
import os
from tempfile import TemporaryDirectory

# Keep CONTENTOPS_TEST_DATABASE_URL available only to explicitly opted-in tests.
_storage = TemporaryDirectory(prefix="contentops-test-")
os.environ.update(
    CONTENTOPS_WORKSPACE="test", APP_ENV="development", AUTH_MODE="local", CONTENTOPS_DATABASE_URL="",
    CONTENTOPS_DB_PATH=f"{_storage.name}/collection.db", CONTENTOPS_DATABASE_SCHEMA="",
    MCP_PUBLIC_URL="", MCP_HOST="127.0.0.1", MCP_PORT="8001",
)
