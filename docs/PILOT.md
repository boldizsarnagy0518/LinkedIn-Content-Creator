# Local pilot report

**13 December 2026 · Single owner · [Start the app](../README.md)**

**Ready for a private desktop writing trial.** A complete manual loop works with the computer awake. Connecting a real assistant, judging writing quality and testing a physical phone are outstanding. Keep this release private. There was no deployment, live post, external account connection, paid activation or change to the owner's database.

## Before and after

| Before the cycle | Implemented and checked |
|---|---|
| The web runtime had a critical npm finding and two high findings. Default Next scripts could listen beyond the machine. | Next and eslint-config-next 16.5.1, updated lockfile, fresh install and zero npm findings for both dependency sets at the time checked. Personal start and development scripts specify loopback. |
| Test collection could initialize configured storage. | Tests set isolated storage before application imports. A run with a sentinel path and invalid ordinary PostgreSQL URL left the sentinel absent. Only the dedicated test database variable can opt into PostgreSQL cases. |
| A tool session could approve its own proposal and read the complete memory library. | Both transports expose seven drafting operations. Calls to removed tools fail. Local web approval requires an explicit confirmation, a process-local owner code, the current version and a matching hash. A hosted web token carrying a client ID is refused. |
| Writers could omit the base version. Two valid retries failed as time passed. | HTTP and MCP saves require a base. The transaction detects a stale writer. Direct publication hashes the supplied intent before generating a timestamp. Plans replay an earlier success before deadline validation. |
| Replacing a plan reused its identity. An old action could confirm a different draft. | Every new plan gets a fresh ID. Confirmation validates the item, plan, exact version, current approval and allowed status in one transaction. Reapproval updates the decision time. Previous decisions remain in the event history. |
| External scheduling could outlive a cancelled local plan. | A reminder remains after reload. Acknowledgement records a separate event. The app cannot cancel a LinkedIn schedule. The author must check it directly. |
| The prompt needed an MCP client and research often became a second item. | The author can choose a private, editable chat brief or a connected request, optionally asking for two angles. An existing item can gain a link and claim/date note. Approval must be revoked before attaching more evidence. |
| Historical comparison showed v1 twice. The final copy action depended on planning. | Selected and latest versions are labeled separately. The live approved text can be copied without a plan. Unsaved, conflicted or historical views block that action. A warning appears above 3,000 characters. Publication and metrics remain separate manual records. |
| Source packaging included dummy private files. A shared image cleanup policy could be applied automatically. | A source allowlist excludes local files. The script no longer changes repository policies. Production settings and preflight require the private schema and TLS, and reject URL startup options. Only offline checks ran. |
| JSON export could not recover the complete database. | [SQLite copy and restore](RECOVERY.md) preserves table counts, hashes, decisions, metrics and replay history. The utility refuses to overwrite an existing destination. No migration or destructive data change was needed. |

## Verification record

All writing data was synthetic, using a fresh SQLite path for each browser run. Chrome ran against the production build on loopback. The test driver was installed separately from the project. It blocked external browser navigation. The production-style test used one Python process, one Next process and a separate local MCP subprocess.

| Check | Result |
|---|---|
| Clean `npm.cmd ci` and registry audit for the full lock and production graph | Passed. Zero findings in both reports. This result is time-specific and covers the npm registry advisories checked. |
| `npm.cmd run check` | ESLint, TypeScript, **41 web tests** and Next production build passed. Eight static pages generated. Vite reported a future configuration-loader warning. |
| From `backend/`, `ruff check app tests` and `python -m pytest -ra` | Ruff passed. **66 backend tests passed, three skipped**. The two PostgreSQL workflow tests and PostgreSQL transfer test require a disposable database. No Python static type checker is configured. |
| SDK checks | Stdio and Streamable HTTP discovery, rejection of all 12 removed operations and rejection of missing and stale draft bases passed. Cross-surface tests exercised capture, context, feedback, revision and API approval. These tests use scripted text. |
| Chrome manual path | Captured a Hungarian note, attached a source, switched chat and MCP modes, saved two drafts, compared v1 and v2, rejected a wrong owner code and approved v2. Clipboard matched v2. Dirty copy was blocked. A simulated publication and 42 impressions survived reload. |
| Chrome and MCP path | Saved the note and evidence in Chrome. The stdio SDK retrieved the same record and writing context and saved v1. The browser added feedback and v2. A simulated external schedule was invalidated, the reminder survived reload and the author acknowledged it. Reapproval, direct record and metrics passed. |
| Layout review | Screenshots at 1,440 × 940 and 390 × 844. Also checked 320 and 1,024 pixel widths. No horizontal page overflow in the tested states. This does not certify screen reader support, mobile Safari clipboard permissions or real device keyboards. |
| Deployment rehearsal | Offline preflight and PowerShell `-DryRun` passed with invented values. The actual `gcloud meta list-files-for-upload` listing contained only Dockerfile, Python dependency files and application Python sources. A separate disposable fixture excluded dummy secrets, database, virtual environment and cache files. No upload occurred. |
| Recovery drill | Backed up a populated test workspace and restored to a new path. Checked SQLite integrity and foreign keys, table counts, approval hash, events, metric values and retry equivalence. An overwrite attempt failed safely. |

The initial check in each area informed subsequent fixes. The stdio test needed the SDK's transport context manager. A first upload filter also excluded application code. Both were corrected and the checks repeated.

## Screenshots

[Desktop workspace](screenshots/workspace.png) · [Version comparison](screenshots/compare.png) · [Phone capture](screenshots/mobile-capture.png) · [Phone editor](screenshots/mobile-editor.png)

![Checking the author-approved version before copying](screenshots/workspace.png)

![Version one compared with version two](screenshots/compare.png)

## Remaining limits

- The local code protects approval. Most other local actions trust anyone with network access. Restrict access to your devices, use a trusted browser and never give a writing assistant unrelated terminal, database or browser privileges. The application cannot isolate a process running as the same operating system user.
- The [client guide](MCP_IDEA_WORKFLOW.md) distinguishes documented capabilities from verification. No paid or live account was exercised. The ordinary chat path is the lowest-friction way to start. Try one client at a time with the synthetic [acceptance cases](MCP_EVALUATION.md).
- Phone capture requires an awake PC and private connectivity. A responsive browser viewport does not establish a working Tailscale policy or offline access. Test a real phone over mobile data before relying on it.
- Search still covers the latest 100 matching rows. Approval examples may influence later writing. Keep client material out, curate memory and check factual claims yourself. The app does not verify references, import LinkedIn results or schedule posts on your behalf.
- Hosted release requires a fresh PostgreSQL and container run, verified deployment permissions, real OAuth denial and renewal tests, restore and rollback. Existing CI evidence ([run 43650069069](https://github.com/boldizsarnagy0518/LinkedIn-Content-Creator/actions/runs/43650069069) on `bcfa643`) predates these changes.
- No recurring backup was configured. Use the [recovery procedure](RECOVERY.md) with protected storage. Existing browser working copies remain tied to their browser origin and account label.

## Four-week decision

Write one or two posts per week. Track active editing minutes, major rewrites, unsupported details and whether each final text still expresses your original view. Compare with two similar posts prepared in a note and an ordinary chat. Continue development only when a specific repeated problem justifies it.
