# ContentOps Python backend

The author-facing FastAPI application and nine MCP tools share the editorial service, notebook and SQL adapter. Use Python 3.12 and uv. Run these commands from `backend/` in separate terminals as indicated.

```powershell
uv sync --frozen
uv run --frozen uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Local approval requires the code shown in this API terminal. Keep it private. Approval requires an explicit `human_confirmed: true`, current version ID, exact content hash and local `X-Owner-Code` header. Hosted approval uses the owner's web session. OAuth client tokens cannot enter the web owner API. For local personal use keep one worker and use loopback only.

Optional local HTTP MCP server in another terminal, with the same database configuration.

```powershell
uv run --frozen python dev_mcp.py --transport streamable-http
```

Stdio clients launch `uv run --frozen --quiet python dev_mcp.py --transport stdio` themselves. See [assistant setup](../docs/MCP_IDEA_WORKFLOW.md). For SQLite leave `CONTENTOPS_DATABASE_URL` empty. Development uses `backend/.workspaces/development.db` and ignores personal paths. Personal use requires explicit selection as described in the [startup guide](../docs/TUDASTAR_HU.md). See [backup and recovery](../docs/RECOVERY.md).

## Contract changes

- Supply `expected_current_version_id` for every save. The first draft uses `source`. Re-read on conflict. Never silently rebase a user's edit.
- The owner can attach supporting material with `POST /content-items/{id}/sources`. Existing-item research is also supported through the capture tool. Approved or archived items reject evidence changes.
- A replacement plan gets a new ID. Both external scheduling and publication confirmation require that plan ID and version ID. Outstanding external changes require acknowledgement. The original published version remains attached to its metrics after later edits.
- The additive migration creates `knowledge_records` and adds `confidentiality`, `ai_allowed` and `publication_allowed` to `content_items`. Previously stored items default to private. Existing approvals and history remain. A verified pre-upgrade SQLite backup is required for legacy files.
- `POST /knowledge/search`, `GET /knowledge/{id}` and `GET /knowledge/export` are owner API routes. The two notebook MCP tools expose only authorised search and retrieval, with evidence IDs. MCP captures of new editorial items return a receipt until the owner enables AI access.
- The owner must enable publication separately. The owner code also protects access changes and permanent deletion locally. See the [privacy and retention model](../docs/PHASE_0_1_HU.md).

## Verify

```powershell
uv run --frozen ruff check app tests dev_mcp.py local_mcp.py launcher.py
uv run --frozen pytest -ra
```

Test collection forces a temporary SQLite target and disables the normal database URL. Only configure `CONTENTOPS_TEST_DATABASE_URL` for a dedicated disposable PostgreSQL test instance. The optional [hosted configuration](../deploy/backend.env.example) requires an explicit private schema and TLS with no startup options. Review the [release gates](../README.md#verification-and-release) before considering deployment.
