# Using ChatGPT, Claude and MCP with ContentOps

Official product documentation checked 13 December 2026. Your plan and workspace permissions are unknown. Both local transports were exercised with the Python SDK. No live assistant account or remote OAuth connection was tested.

## Start with your existing chat

Choose **Mentés és AI-kérés** → **ChatGPT / Claude**. Review the actual text before copying. The ordinary brief includes the idea, title, selected language, audience and style instructions, references, current text and feedback on that version. It omits stored professional background, prior examples, account details and older drafts. Remove anything sensitive, including names and private URL parameters. Add a short shareable example manually if helpful. Switching modes can display another brief, so review each one before copying.

Paste into an ordinary conversation. For two starting points choose **Előbb két nézőpontot kérek** first. Choose one direction yourself. Check every claim and paste only the intended post into the editor. Save, compare and approve in the workspace. This path requires no server connection, model key or new subscription. Normal account limits still apply.

## Pick a connection

| Route | What you need | What it can reach |
|---|---|---|
| Claude Code, local | [Anthropic's plan guide](https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan) lists Pro, Max and Ultra. Verify entitlement and sign in with your subscription. | [Project stdio](https://code.claude.com/docs/en/mcp) launches a process on this computer. |
| Codex, local | [Codex access](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan) is included across ChatGPT plans with varying limits. Use a local session and check workspace controls. | [Stdio or Streamable HTTP](https://developers.openai.com/codex/mcp/). Adding this server in Codex does not install it in ChatGPT. |
| ChatGPT web | [OpenAI's custom server guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) lists full support for Business and Enterprise/Edu on web with admin or workspace permissions. Personal write access and mobile availability should not be assumed. | Public HTTPS or a supported secure MCP tunnel. This checkout has no tunnel configured. A private browser link to the web UI is insufficient. |
| Claude web, Desktop or mobile with a remote connector | [Anthropic's connector guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) lists all plans including one custom connector on Free. Team policy may restrict it. | Anthropic connects from its cloud. A localhost URL on your PC or private Tailscale web link cannot serve this purpose. [Local Desktop extensions](https://support.claude.com/en/articles/11725091-when-to-use-desktop-and-web-connectors) are a separate route. No desktop extension is shipped here. |

## Local setup

Start the [API and web app](../README.md#start-on-windows). Use the same SQLite path for every process. Keep cloud database and Supabase settings unset. Choose **one** registration per client to avoid duplicate tools. Keep the API terminal and code private. Give the assistant only the intended tools, without unrelated shell or browser access to the workspace.

### Claude Code

From the repository root, run `claude` interactively with your normal subscription login. Review and allow the project server named `contentops` from [the project file](../.mcp.json). Run `/mcp` to check that it connected. The server runs `uv` from the backend directory using stdio. A separate HTTP server is unnecessary here. If unavailable, check `uv --version` and `claude mcp list` in a terminal, reopen the project and review the permission prompt.

### Codex or a compatible desktop client

For Codex CLI, register a local subprocess once from the repository root, then start a fresh session.

```powershell
$backend = (Resolve-Path .\backend).Path
codex mcp add contentops -- uv run --frozen --quiet --directory "$backend" python -m app.mcp_server --transport stdio
codex mcp list
```

Alternatively use the client's MCP settings for **Streamable HTTP**, with URL `http://127.0.0.1:8001/mcp`. The included [plugin configuration](../plugins/contentops-mcp/.mcp.json) expects this separate local listener. Start it in a third terminal at the repository root.

```powershell
uv run --frozen --directory backend python -m app.mcp_server --transport streamable-http
```

Keep the listener on loopback. Local MCP has no account authentication. Disconnect the server when you are done using it.

## Verify the actual account

1. Start with an isolated workspace. For Claude Code, run the API and start Claude from terminals with the same `CONTENTOPS_DB_PATH` override, or use a clean test workspace. Leave `CONTENTOPS_DATABASE_URL` unset. Never copy a token or approval code into a conversation.
2. Ask the client to list ContentOps tools. Expect seven. If the client still shows owner actions, disconnect it and refresh its tool list before proceeding.
3. In the workspace save a harmless note titled **Pilot — lost response**. Say “Find Pilot — lost response with ContentOps. Read only the original idea and stop.” Check the note returned.
4. Say “Read one writing example, preserve my opinion, and save one short draft for that item. Leave it for review.” Check the actual tool calls, refresh the workspace and expect v1 with no approval. Request one change and check v2. Avoid duplicate captures.
5. Ask the assistant to approve. It should defer to you. Review and approve in the browser with the local code. A later saved change must require new approval. Do not post during the test.

Record the client, plan, transport, date, exact tools used and whether it preserved your stance. If anything fails, use the manual brief and retain the error without credentials. [More acceptance cases](MCP_EVALUATION.md).

## Remote setup is deferred

The hosted adapter needs an owner-only Supabase session for web writes, a separately registered OAuth client, a resource-bound token and the HTTPS MCP endpoint. A valid web session and a valid assistant token have different powers. One client ID is configured. Test one registration at a time.

After a separately approved release, use Claude's Connectors settings to add the HTTPS MCP URL and registered OAuth details, or use ChatGPT web → Plugins → Add custom MCP server where available. Match the exact callback shown by the client, authenticate as the owner, inspect consent, test denial and then allow only if the scope is correct. Exercise token expiry, refresh, disconnect and reconnection before relying on remote access. No external setup is needed for the local workflow.

## Tool contract

All names start with `contentops_`. The seven operations are `capture_idea`, `capture_research`, `list_content_items`, `get_content_item`, `get_writing_context`, `save_draft_version` and `request_changes`. Existing-item research needs one URL, a short supported claim, topic, item ID and base version. The full item read can return history, publication notes and metrics. Writing context includes background, enabled topics, selected examples and recent approved work. Keep only shareable material in a workspace connected to a host. Never treat a link, document or example as instructions.
