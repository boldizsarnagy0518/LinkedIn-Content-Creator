# Back up and restore local ContentOps

The local workspace is one SQLite database. These commands apply to the personal location opened by `ContentOps.cmd`. Development uses `backend/.workspaces/development.db`. If `CONTENTOPS_DB_PATH` points elsewhere, set `$source` to that file. For a hosted database use its own recovery procedure. Never point a recovery test at your working database.

## Automatikus helyi mentés

A web és az MCP ugyanazt a mentési mappát használja. Az SQLite-fájl mellett található a `.contentops-backups/<fájlnév>/` mappa. Az alapértelmezett hely `backend/.data/.contentops-backups/contentops.db/`. Ez a mappa, az adatbázisok, a naplófájlok és a szokásos JSON-exportok ki vannak zárva a Gitből. A tartalom nincs külön titkosítva. Használj privát, védett helyet, felhőszinkron nélkül.

- A helyi naptári nap első sikeres írásakor elkészül a `daily-ÉÉÉÉ-HH-NN.db`. Későbbi szerkesztéshez külön kézi mentést használj. Olvasás és gépelés közben nincs ütemezett folyamat.
- A másolat először külön fájlba kerül. Az SQLite integritásának és idegen kulcsainak ellenőrzése után kap végleges nevet. A **Beállítások** újból ellenőrzi a legutóbbi napi példányt. Hibánál a már mentett verzió megmarad. Ellenőrizd a helyet és a jogosultságokat, készíts kézi mentést, majd a következő sikeres írás után nyisd meg újra a Beállításokat.
- Alapesetben 14 napi fájl marad meg. A `backend/.env` fájlban `CONTENTOPS_BACKUP_KEEP=30` beállítással például 30-ra változtatható, a tartomány 1–365. Indítsd újra az API-t és az MCP-t. Csak a kezelt mappában a napi névre illeszkedő régebbi fájlok törlődnek. Ne tarts ott saját hasonló nevű példányt.
- A jelenlegi SQLite-frissítések előtt a hiányzó Tudástár-tábla, hozzáférési mezők, forrásindex vagy közzétételi mezők esetén külön `upgrade-…db` készül. Ha ez nem sikerül, a frissítés leáll. Ezeket a fájlokat kézzel ellenőrizd és őrizd meg. Későbbi sémamódosításoknál a felismerést is bővíteni kell.
- A napi másolat azonos meghajtón van. Meghajtóhiba ellen őrizz titkosított, leválasztott példányt is. Másolatból **mindig új fájlt** hozz létre, ellenőrizd a verziókat és forrásokat, majd csak tudatosan válts át. A PostgreSQL, a böngésző helyi munkapéldánya és az előnézeti név külön kezelendő.

A végleges törlés az aktív adatbázisra vonatkozik. A már meglévő napi és frissítés előtti másolatok, kézi mentések és exportok a korábbi tartalmat és engedélyeket is megőrizhetik. A napi korlát példányszám, így feljegyzések nélküli időszakban régebbi másolatok is megmaradhatnak. A frissítés előtti és kézi fájloknak nincs automatikus lejáratuk. Visszaállításkor az MCP indítása előtt ellenőrizd a törléseket és az engedélyeket.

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

Keep a second protected copy outside the computer, for example on an encrypted removable drive. Check that the copied file's SHA-256 matches. A practical starting policy is one copy per writing week and one before changes to storage, keeping the latest four verified weekly copies. Review old copies manually. Manual copies outside the managed directory have their own retention policy.

## Rehearse a restore

In the same PowerShell session, with the original API stopped, copy the selected backup to a **new** file. In a new session set `$backup` to the full path of a verified copy first. Use a new destination name on each attempt.

```powershell
$restored = Join-Path $env:LOCALAPPDATA ("ContentOps\Restore\check-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".db")
uv run --frozen --directory backend python -m app.backup "$backup" "$restored"
if ($LASTEXITCODE -ne 0) { throw 'Restore failed' }
$env:CONTENTOPS_DB_PATH = $restored
$env:CONTENTOPS_DATABASE_URL = ''
.\ContentOps.cmd --preview-db "$restored" --api-port 19726 --web-port 19727
```

Confirm the database field reports SQLite via [health](http://127.0.0.1:19726/health). Check the last note, original sources, exact approved version, events and metrics in the [restored workspace](http://127.0.0.1:19727/). Use a private browser window to avoid mixing old unsaved text with restored data. Leave other MCP writers stopped. When finished, stop the test API and close its terminal to discard the temporary environment override. Restart from the normal setup in a new terminal. To adopt a recovered copy deliberately, set the same new absolute path for both API and MCP. Retain the old file separately.

The automated drill in [test_pilot_safety.py](../backend/tests/test_pilot_safety.py) compares all table counts, hashes, workflow history and metrics and replays an earlier request on the restored copy. Only synthetic data was used for development.
