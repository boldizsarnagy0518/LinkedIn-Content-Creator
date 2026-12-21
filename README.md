# ContentOps

A private LinkedIn writing desk for one author. Save a rough idea, work through revisions with an external assistant, and approve the exact words you want to share. Publication stays manual. The local setup uses SQLite and has no model API key or hosting bill.

[Magyar útmutató](docs/HASZNALATI_UTMUTATO.md) · [41 kipróbálható feladat](docs/PROBA_HU.md) · [Phone access](docs/TELEFON_TAILSCALE_HU.md) · [Asszisztens bekötése](docs/MCP_HU.md) · [SetPrism-próba](docs/SETPRISM_HU.md) · [Backup and recovery](docs/RECOVERY.md) · [Ellenőrzés és változások](docs/ELLENORZES_HU.md) · [Earlier pilot](docs/PILOT.md)

## Start on Windows

Double-click [ContentOps.cmd](ContentOps.cmd) for your personal SQLite workspace (`backend/.data/contentops.db`) at http://127.0.0.1:3000. The launcher checks both services and opens your browser. Keep its window open. Press **B** to reopen the page, **K** to reveal the private owner code for 15 seconds and **Q** to stop. The browser tab remembers the code in memory after its first successful use, until the tab reloads or the launcher restarts. It leaves occupied ports alone. See the [Hungarian startup guide](docs/INDITAS.md) for first-time setup and troubleshooting.

## Manual start

Use Node.js 24 with npm, Python 3.12 and [uv](https://docs.astral.sh/uv/). Start both terminals in the repository root. No environment file is required. A manual start always uses the separate development workspace (`backend/.workspaces/development.db`), never your personal data. Use the launcher for your own writing.

**Terminal 1** starts the Python API. Leave it open.

```powershell
uv sync --frozen --directory backend
uv run --frozen --directory backend uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2** installs the locked web dependencies and builds and starts the web app.

```powershell
npm.cmd ci
npm.cmd run serve:local
```

Open [the development workspace](http://127.0.0.1:3100). Check [API readiness](http://127.0.0.1:8000/ready) if the list fails to load. After setup, repeat the last API command and run `npm.cmd run start:local` in terminal 2. Repeat setup after dependency or code updates. Use Ctrl+C in each terminal to stop.

**Keep the terminal private.** Local approval requires the 10-character code displayed by the API at startup. It changes on restart. Enter it only where the workspace asks for it: approval, access changes and permanent deletion. Run one API process without reload. Never send the code to a chat. Local mode trusts the machine and other devices that can reach the workspace for most operations. Bind both services to loopback. Do not expose a public tunnel or share the workspace with untrusted users. For phone access keep the computer awake and restrict [Tailscale Serve](docs/TELEFON_TAILSCALE_HU.md) to your own devices.

## From idea to post

1. Choose **Új ötlet**. Write one observation and your view. **Mentés későbbre** saves only the idea. **Mentés és AI-kérés** also opens a handoff for your review.
2. Open **Források** to attach a URL and what it supports. Include a date where relevant. Check the original source yourself. The app records links without browsing them.
3. In **Beállítások → Írási stílus**, set language, intended reader and style. Keep private employer and client details out of the profile. Curate a few examples in **Profil és korábbi posztok**.
4. Choose **AI-kérés → ChatGPT / Claude** to edit and copy the brief into an ordinary chat. Paste the result back into the editor and save. Choose **MCP-kapcsolat** only after connecting a [supported client](docs/MCP_IDEA_WORKFLOW.md). Use **Mit adok át?** to choose individual fields, a writing sample and sources. Ask for two or three angles when you want options before a full draft. No automatic transfer or model call occurs.
5. Give one specific piece of feedback, save the revision and use **Összehasonlítás**. Select the latest version, check the claims and read it aloud. Under **Átnézés**, enter your local code and explicitly approve that version. A new draft or feedback removes approval.
6. **Jóváhagyott szöveg másolása** checks the live approval and copies the approved text. No plan is required. Review the pasted text on LinkedIn yourself. If you edit the post, save the changes and approve again before posting.
7. Only after publication, record it under **Megjelenés** → **Most tettem közzé**. Add the post link and later record a useful reaction or observation. If you use a plan, scheduling on LinkedIn is a separate manual step. Changing a scheduled draft requires checking the external schedule yourself.

Use **Ctrl K** to search across stored ideas, revisions, sources and feedback. Select **Archívum** explicitly to find archived items. The eye icon opens an approximate mobile and desktop post preview. Keep unsaved work on the same browser and device. A different tab can recover a local copy with your confirmation. The first SQLite write of each day creates a verified local copy. Save a manual backup before important work.

## Engineering boundaries

```mermaid
flowchart LR
  Owner["Author"] --> Web["Next.js workspace"]
  Web --> Proxy["Same-origin workflow route"]
  Proxy --> API["FastAPI and owner checks"]
  Host["External assistant"] --> MCP["Seven MCP drafting tools"]
  API --> Service["ContentWorkflowService"]
  MCP --> Service
  Service --> Repo["Transactional SQL repository"]
  Repo --> DB[("Local SQLite")]
  Repo -. "optional hosted adapter" .-> PG[("PostgreSQL")]
  Owner -->|"manual paste and post"| LI["LinkedIn"]
```

The server persists the source note, immutable draft versions, feedback, decisions, publication records and manual metrics. Every draft save requires its base version. The web API checks the current version and SHA-256 hash inside the write transaction. The assistant has no approval, publication, export or profile-management tool. Direct access to the operating system, terminal, database or browser remains a separate trust boundary. Keep writing assistants limited to the intended tools.

Local data defaults to `backend/.data/contentops.db`. Browser working copies live on each device under the current origin, including after sign-out. Use a trusted browser and a consistent hostname. JSON export is useful for reading your work. Use the complete [SQLite copy](docs/RECOVERY.md) for recovery.

## Verification and release

```powershell
npm.cmd run check
uv run --frozen --directory backend ruff check app tests
uv run --frozen --directory backend pytest -ra
```

Use only a dedicated disposable PostgreSQL test database for `CONTENTOPS_TEST_DATABASE_URL`. Four integration tests skip without it. See [the implementation report](docs/PILOT.md), [host acceptance cases](docs/MCP_EVALUATION.md), [original audit](AUDIT.md) and [roadmap](ROADMAP.md).

The optional hosted route requires separate authorization, a private database schema, TLS, Supabase owner and OAuth configuration, live denial and refresh tests, and restore and rollback checks. [Deployment notes](docs/DEPLOYMENT_HU.md) describe that path. No hosted release is claimed.
