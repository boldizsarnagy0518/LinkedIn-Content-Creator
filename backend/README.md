# ContentOps Python backend

The author-facing FastAPI application and seven MCP tools share `ContentWorkflowService` and one SQL repository. Use Python 3.12 and uv. Run these commands from `backend/` in separate terminals as indicated.

```powershell
uv sync --frozen
uv run --frozen uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Local approval requires the code shown in this API terminal. Keep it private. Approval requires an explicit `human_confirmed: true`, current version ID, exact content hash and local `X-Owner-Code` header. Hosted approval uses the owner's web session. OAuth client tokens cannot enter the web owner API. For local personal use keep one worker and use loopback only.

Optional local HTTP MCP server in another terminal, with the same database configuration.

```powershell
uv run --frozen python -m app.mcp_server --transport streamable-http
```

Stdio clients launch `uv run --frozen --quiet python -m app.mcp_server --transport stdio` themselves. See [assistant setup](../docs/MCP_IDEA_WORKFLOW.md). For SQLite leave `CONTENTOPS_DATABASE_URL` empty. The default database is `backend/.data/contentops.db`. Keep `CONTENTOPS_DB_PATH` consistent for all processes and use an absolute path for overrides. See [backup and recovery](../docs/RECOVERY.md).

## Contract changes

- Supply `expected_current_version_id` for every save. The first draft uses `source`. Re-read on conflict. Never silently rebase a user's edit.
- The owner can attach supporting material with `POST /content-items/{id}/sources`. Existing-item research is also supported through the capture tool. Approved or archived items reject evidence changes.
- A replacement plan gets a new ID. Both external scheduling and publication confirmation require that plan ID and version ID. Outstanding external changes require acknowledgement. The original published version remains attached to its metrics after later edits.
- The schema is unchanged. Existing approvals and historical records remain. Refresh old tabs and MCP registrations after updating.

## Verify

```powershell
uv run --frozen ruff check app tests
uv run --frozen pytest -ra
```

Test collection forces a temporary SQLite target and disables the normal database URL. Only configure `CONTENTOPS_TEST_DATABASE_URL` for a dedicated disposable PostgreSQL test instance. The optional [hosted configuration](../deploy/backend.env.example) requires an explicit private schema and TLS with no startup options. Review the [release gates](../docs/PILOT.md) before considering deployment.
