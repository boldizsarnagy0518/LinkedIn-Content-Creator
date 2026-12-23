# ContentOps

ContentOps is a local-first personal knowledge and editorial workspace for one author. Capture a decision while the details are fresh, keep the evidence beside it, and later turn that record into a LinkedIn post you can check and approve.

The interface is in Hungarian. Your notes and drafts live in SQLite by default. You can write entirely by hand, share a selected brief with ChatGPT or Claude, or connect a local MCP client such as Codex. The application does not call a model or publish to LinkedIn.

[Ötperces kezdés és négyhetes próba](docs/TUDASTAR_HU.md) · [Személyes Codex-kapcsolat](docs/CODEX_HU.md) · [Magyar használati útmutató](docs/HASZNALATI_UTMUTATO.md)

## From a note to a verifiable draft

| Step | What you do | What ContentOps keeps |
|---|---|---|
| Capture | Open **Tudástár → Új jegyzet** and write one sentence. | A private note, an event date and a title derived from the first line. |
| Add evidence | Record a project, tags, a source link and what it supports. | A stable record ID and source IDs. Links are stored without fetching them. |
| Retrieve | Search text, including source notes, and filter by date, type, project or tag. | Experiences, observations, decisions, lessons, opinions, reading notes, milestones and past posts. |
| Write | Choose the material you can share, create an idea and add the relevant sources. | The original brief, revisions, feedback and approval of the exact text. |
| Review | Check facts against sources, approve the final version and post manually. | Publication details and any observations you choose to record. |

For example, write *“The second import skipped rows with matching identifiers.”* Attach the test log and its date. That supports a statement about one run. It leaves recovery after a partial failure untested. ContentOps keeps that distinction available for editorial review. It does not verify claims automatically.

Paste selected mobile notes or your own previously published posts with **Tudástár → Importálás**. Preview duplicates and dates before saving. Keep the full LinkedIn archive out of the repository. The notebook and the editorial workspace have separate, unencrypted JSON exports. Use a [verified SQLite backup](docs/RECOVERY.md) for recovery.

## Privacy and control

- New notes and ideas start private. Opening an item to an assistant and permitting its use in an external post are separate decisions. Editing a notebook record returns it to private.
- MCP can search authorised records and retrieve their evidence. Public-writing searches can require both permissions. Only the author can change access, permanently delete an item, approve a draft or record publication.
- Your computer and the local web interface are trusted. A local connection can still send selected text to the assistant provider. Revocation affects future reads. Backups and copies already shared may remain.
- The [architecture and privacy notes](docs/PHASE_0_1_HU.md) cover deletion, backup retention, search and the limits of the current implementation.

## Start on Windows

On first installation use Node.js 24, Python 3.12 and [uv](https://docs.astral.sh/uv/). In PowerShell, from the repository root, run `uv sync --frozen --directory backend` and `npm.cmd ci`. Before upgrading an existing workspace, [back it up](docs/RECOVERY.md).

| Mode | Launch from the repository root | Web / API |
|---|---|---|
| Personal | Double-click [ContentOps.cmd](ContentOps.cmd) or run `.\ContentOps.cmd --personal` | [3000](http://127.0.0.1:3000) / 18000 |
| Development | `.\ContentOps.cmd --development` | [3100](http://127.0.0.1:3100) / 8000 |
| Trial | `.\ContentOps.cmd --preview-db "$env:LOCALAPPDATA\ContentOps\Proba\trial.db"` | [18627](http://127.0.0.1:18627) / 18626 |

With the personal workspace running, bookmark [quick capture](http://127.0.0.1:3000/?note=1). The launcher checks both services and opens your browser. Keep its window open. Press **B** to reopen the page, **K** to reveal the private owner code for 15 seconds and **Q** to stop. The browser tab remembers the code in memory after its first successful use, until the tab reloads or the launcher restarts. It leaves occupied ports alone. See the [Hungarian startup guide](docs/INDITAS.md) for first-time setup and troubleshooting.

## Manual start

Use Node.js 24 with npm, Python 3.12 and [uv](https://docs.astral.sh/uv/). Start both terminals in the repository root. No environment file is required. With default environment settings the commands below use the development workspace (`backend/.workspaces/development.db`). Use the launcher above for your own writing. The repository MCP configuration always starts development. To connect a personal writing session, follow the [isolated Codex instructions](docs/CODEX_HU.md).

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

**Keep the terminal private.** Local approval requires the 10-character code displayed by the API at startup. It changes on restart. Enter it only in the approval, access and permanent deletion dialogs. Run one API process without reload. Never send the code to a chat. Local mode trusts the machine and other devices that can reach the workspace for most operations. Bind both services to loopback. Do not expose a public tunnel or share the workspace with untrusted users. For phone access keep the computer awake and restrict [Tailscale Serve](docs/TELEFON_TAILSCALE_HU.md) to your own devices.

## From idea to post

1. Choose **Új ötlet**. Write one observation and your view. **Mentés későbbre** saves only the idea. **Mentés és AI-kérés** asks for separate AI access before showing a handoff. New and migrated items default to private.
2. Open **Források** to attach a URL and what it supports. Include a date where relevant. Check the original source yourself. The app records links without browsing them.
3. In **Beállítások → Írási stílus**, set language, intended reader and style. Keep private employer and client details out of the profile. Curate a few examples in **Profil és korábbi posztok**.
4. Choose **AI-kérés → ChatGPT / Claude** to edit and copy the brief into an ordinary chat. Paste the result back into the editor and save. Choose **MCP-kapcsolat** only after connecting a [supported client](docs/MCP_IDEA_WORKFLOW.md). Use **Mit adok át?** to choose individual fields, a writing sample and sources. Ask for two or three angles when you want options before a full draft. No automatic transfer or model call occurs.
5. Give one specific piece of feedback, save the revision and use **Összehasonlítás**. Select the latest version, check the claims and read it aloud. Under **Átnézés**, enter your local code and explicitly approve that version. A new draft or feedback removes approval.
6. Enable **Külső poszthoz felhasználható** in **Hozzáférés és törlés**. **Jóváhagyott szöveg másolása** checks the permission and live approval and copies the approved text. No plan is required. Review the pasted text on LinkedIn yourself. If you edit the post, save the changes and approve again before posting.
7. Only after publication, record it under **Megjelenés** → **Most tettem közzé**. Add the post link and later record a useful reaction or observation. If you use a plan, scheduling on LinkedIn is a separate manual step. Changing a scheduled draft requires checking the external schedule yourself.

Use **Tudástár** for knowledge records and **Ctrl K** to search across stored ideas, revisions, sources and feedback. Select **Archívum** explicitly to find archived items. The eye icon opens an approximate mobile and desktop post preview. Keep unsaved work on the same browser and device. A different tab can recover a local copy with your confirmation. The first SQLite write of each day creates a verified local copy. Save a manual backup before important work.

## Engineering boundaries

```mermaid
flowchart LR
  Owner["Author"] --> Web["Next.js workspace"]
  Web --> Proxy["Same-origin workflow route"]
  Proxy --> API["FastAPI and owner checks"]
  Host["External assistant"] --> MCP["Seven drafting tools and two knowledge readers"]
  API --> Service["ContentWorkflowService"]
  MCP --> Service
  MCP --> Notebook["Authorised knowledge and evidence"]
  API --> Notebook
  Notebook --> Repo
  Service --> Repo["Transactional SQL repository"]
  Repo --> DB[("Local SQLite")]
  Repo -. "optional hosted adapter" .-> PG[("PostgreSQL")]
  Owner -->|"manual paste and post"| LI["LinkedIn"]
```

The server persists the source note, immutable draft versions, feedback, decisions, publication records and manual metrics. Every draft save requires its base version. The web API checks the current version and SHA-256 hash inside the write transaction. The assistant has no approval, publication, export or profile-management tool. Direct access to the operating system, terminal, database or browser remains a separate trust boundary. Keep writing assistants limited to the intended tools.

Development and project MCP use `backend/.workspaces/development.db`. Personal mode defaults to `backend/.data/contentops.db`. Browser working copies live on each device under the current origin, including after sign-out. Use a trusted browser and a consistent hostname. JSON export is useful for reading your work. Use the complete [SQLite copy](docs/RECOVERY.md) for recovery.

## Known limits

- **Local trust.** Only approval, access changes and permanent deletion ask for the owner code. Anyone who can reach the local web app can read, edit and export everything else.
- **Sources.** Links are stored but never opened. Nothing checks that a source supports a claim.
- **Recovery.** Automatic copies sit beside the database on the same disk. JSON exports cannot be restored.
- **Phone and assistants.** Phone capture needs the PC awake and has no offline queue. No test on a physical phone or with a real assistant account is recorded.
- **Stored history.** Retry records keep full copies of saved text until the item is deleted. The activity log does not show whether the web app or an assistant made a change.
- **Profile and CI.** The last writing-style save wins, without a conflict warning. CI runs no browser test and builds the Docker image without starting it.

## Verification and release

```powershell
npm.cmd run check
uv run --frozen --directory backend ruff check app tests dev_mcp.py local_mcp.py launcher.py
uv run --frozen --directory backend pytest -ra
```

Use only a dedicated disposable PostgreSQL test database for `CONTENTOPS_TEST_DATABASE_URL`. Four integration tests skip without it. The [GitHub Actions workflow](.github/workflows/check.yml) runs web checks and backend tests with disposable PostgreSQL 17 on pushes and pull requests. It builds a Docker image without publishing or deploying it. See [the implementation report](docs/PHASE_0_1_HU.md) and [host acceptance cases](docs/MCP_EVALUATION.md).

The optional hosted route requires separate authorization, a private database schema, TLS, Supabase owner and OAuth configuration, live denial and refresh tests, and restore and rollback checks. [Deployment notes](docs/DEPLOYMENT_HU.md) describe that path. No hosted release is claimed.
