"""Launch local stdio against an explicit existing ContentOps database, from any working directory."""
import argparse
import os
import sqlite3
from contextlib import closing
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", type=Path, required=True)
    parser.add_argument("--personal", action="store_true", help="Explicitly select the owner's SQLite file.")
    args = parser.parse_args()
    path = args.database
    private = Path(__file__).resolve().parent / ".data"
    if not args.personal and path.resolve().is_relative_to(private.resolve()):
        parser.error("A personal workspace requires --personal.")
    if not path.is_absolute() or not path.is_file():
        parser.error("Choose an existing ContentOps database by absolute path. Start its web workspace first.")
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='content_items'").fetchone():
            parser.error("This is not a ContentOps workspace.")
    os.chdir(Path(__file__).resolve().parent)
    os.environ.update(
        CONTENTOPS_WORKSPACE="personal" if args.personal else "demo",
        CONTENTOPS_DB_PATH=str(path.resolve()), CONTENTOPS_DATABASE_URL="", CONTENTOPS_DATABASE_SCHEMA="",
        APP_ENV="development", AUTH_MODE="local", MCP_HOST="127.0.0.1", MCP_PORT="8001", MCP_PUBLIC_URL="",
    )
    from app.mcp_server import mcp
    mcp.run(transport="stdio")


if __name__ == "__main__":
    main()
