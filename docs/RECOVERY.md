# Back up and restore local ContentOps

The local workspace is one SQLite database. These commands apply to the default location. If `CONTENTOPS_DB_PATH` points elsewhere, set `$source` to that file. For a hosted database use its own recovery procedure. Never point a recovery test at your working database.

## Make a copy

Run from the repository root after installing the backend. Save pending browser edits first. Close the web and MCP sessions or pause writing so you know which revisions to expect. Choose a private, encrypted location restricted to your Windows account. Files inherit the destination folder's Windows permissions.

```powershell
$source = Join-Path (Get-Location) 'backend\.data\contentops.db'
$vault = Join-Path $env:LOCALAPPDATA 'ContentOps\Backups'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = Join-Path $vault "contentops-$stamp.db"
uv run --frozen --directory backend python -m app.backup "$source" "$backup"
if ($LASTEXITCODE -ne 0) { throw 'Backup failed' }
Get-FileHash -Algorithm SHA256 -LiteralPath $backup
```

The utility opens the source read-only, uses the SQLite backup API, checks integrity and foreign keys, and refuses an existing destination. It transfers committed database state, including history, events, publication information, metrics and retry records. It excludes unsaved browser drafts and the process-local approval code. A lone copy of a live main database file may miss recent WAL writes.

Keep a second protected copy outside the computer, for example on an encrypted removable drive. Check that the copied file's SHA-256 matches. A practical starting policy is one copy per writing week and one before changes to storage, keeping the latest four verified weekly copies. Review old copies manually. No recurring job or deletion is configured.

## Rehearse a restore

In the same PowerShell session, with the original API stopped, copy the selected backup to a **new** file. In a new session set `$backup` to the full path of a verified copy first. Use a new destination name on each attempt.

```powershell
$restored = Join-Path $env:LOCALAPPDATA ("ContentOps\Restore\check-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".db")
uv run --frozen --directory backend python -m app.backup "$backup" "$restored"
if ($LASTEXITCODE -ne 0) { throw 'Restore failed' }
$env:CONTENTOPS_DB_PATH = $restored
$env:CONTENTOPS_DATABASE_URL = ''
uv run --frozen --directory backend uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Confirm the database field reports SQLite via [health](http://127.0.0.1:8000/health). Check the last note, original sources, exact approved version, events and metrics in the workspace. Use a private browser window to avoid mixing old unsaved text with restored data. Leave other MCP writers stopped. When finished, stop the test API and close its terminal to discard the temporary environment override. Restart from the normal setup in a new terminal. To adopt a recovered copy deliberately, set the same new absolute path for both API and MCP. Retain the old file separately.

The automated drill in [test_pilot_safety.py](../backend/tests/test_pilot_safety.py) compares all table counts, hashes, workflow history and metrics and replays an earlier request on the restored copy. Only synthetic data was used for development.
