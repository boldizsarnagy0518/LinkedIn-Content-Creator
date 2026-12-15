"""Make a consistent SQLite copy. Restoring uses the same operation to a new path."""
import argparse
import sqlite3
from contextlib import closing
from pathlib import Path


def copy_workspace(source: Path, destination: Path) -> None:
    if not source.is_file():
        raise FileNotFoundError("The source workspace does not exist.")
    # Use SQLite's online backup API so committed WAL pages travel with the copy.
    with closing(sqlite3.connect(f"{source.resolve().as_uri()}?mode=ro", uri=True)) as original:
        if not original.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='content_items'").fetchone():
            raise ValueError("This is not a ContentOps workspace.")
        destination.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        destination.touch(mode=0o600, exist_ok=False)
        try:
            with closing(sqlite3.connect(destination)) as backup:
                original.backup(backup)
                if backup.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                    raise ValueError("SQLite integrity check failed.")
                if backup.execute("PRAGMA foreign_key_check").fetchone():
                    raise ValueError("SQLite foreign key check failed.")
        except Exception:
            destination.unlink(missing_ok=True)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    copy_workspace(args.source, args.destination)
    print("New copy verified. Check file permissions before retaining it.")
