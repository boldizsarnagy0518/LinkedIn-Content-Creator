# ContentOps technical and product audit

**12 December 2026 · [main at bcfa643](https://github.com/boldizsarnagy0518/LinkedIn-Content-Creator/tree/bcfa64346c80b9d235e7e18ee4c548c8e53923cd) · Single owner · [Development plan](ROADMAP.md)**

> **Pre-implementation snapshot.** This report describes commit `bcfa643`. For subsequent changes, current checks and limitations see [the pilot report](docs/PILOT.md) and [updated roadmap](ROADMAP.md).

## 1. Executive summary

**Keep the project for one 19-hour improvement cycle, then judge it on four weeks of writing. Hold off on public deployment.** For one or two posts a week, the case for maintaining ContentOps is being able to reopen an idea, see what you actually meant, check its evidence and know exactly which words you approved. A scheduler alone is cheaper to get elsewhere.

The local editor is usable with synthetic data. I took a phone-width note through two versions, review, approval, a simulated publication and a saved observation. I also ran a real web API → MCP → web API round trip with scripted text. Neither exercise establishes that a model can write in your voice or that a subscription can reach this installation.

Three decisions drive the plan.

1. **Protect the workspace before real use.** The locked web runtime has critical advisories. Local mode trusts everyone who can reach it. A Cloud SDK file listing included a dummy database and environment file. Fix local defaults first and block the current source deployment path until its package is safe.
2. **Make the record trustworthy.** A stale plan confirmation marked the wrong version published in a controlled test. Two identical direct-publication requests returned 200 then 409. A connected client could approve its own draft. None of these operations contacted LinkedIn.
3. **Support the two assistants you use.** Start with the computer awake, private phone access and a short, editable copy/paste path for both ChatGPT and Claude. Keep MCP for clients that can actually connect. Use one assistant per draft by default to limit duplicate work and disclosure.

### Scorecard

Scores are judgments against the stated weekly use case. A 5 means usable with material caveats, 8 means dependable for the intended scope, and 10 would require sustained evidence. A release blocker outweighs any average.

| Area | /10 | Reason |
|---|---:|---|
| Architecture | 7 | One Python write path for two adapters. Deployment has more moving pieces than the first use case needs. |
| Code quality | 7 | Clear models, readable transactions and meaningful tests. Several boundary conditions are inconsistent or implicit. |
| Maintainability | 6 | Locks and CI help. A 1,276-line SQL class, manual contracts and duplicated instructions raise change cost. |
| Reliability | 6 | Concurrency and recovery tests passed. Replays, plan replacement and historical comparison failed targeted checks. |
| Security | 4 | Owner, audience and client checks exist. Dependency warnings, broad local trust and unsafe source packaging block exposure. |
| AI integration | 6 | Both MCP transports worked with the SDK. Retrieval is coarse, privileges broad and real host quality unmeasured. |
| User experience | 6 | Fast capture and focused writing. Review and final copy take hunting, especially on a small screen. |
| Practical usefulness | 7 | The manual loop works today. Research enrichment and ordinary chat handoff still involve avoidable copying. |
| Production readiness | 4 | PostgreSQL and image build have CI evidence. Hosted OAuth, private packaging, restore and release procedures remain open. |
| Portfolio value | 7 | The shared-state and race tests make a demonstrable engineering story. Real use and measured voice fidelity are missing. |

**Scope and evidence.** I reviewed the checked-out source, routes, CSS, configuration and lock metadata, inline schema and SQL, deployment scripts, both READMEs, guides, ADRs, earlier review, manifests, skill references and test suites. I compared the checkout with the corresponding GitHub Actions run. I excluded existing private data, generated output and credentials. Section 8 distinguishes direct verification from CI and inspection. The backlog uses **confirmed** for an observation or deterministic code path, **risk** for a plausible outcome requiring conditions, and **option** for a product choice. No account access, deployment or external publishing was exercised.

## 2. Current application architecture

The project evolved from provider-driven generation to a private, persistent editorial workspace. [ADR 001–012](documentations/ADR.md) and [project context](documentations/context.md) explain the intended split. The old generation routes return 404 in the tests. The [September review](docs/PRODUCT_REVIEW_2026-09-08.md) is historical. Its cursor, write-serialization, first-draft, filter, working-copy and manual metrics findings have since received fixes. Its proposed background model runner was superseded.

```mermaid
flowchart LR
  Owner["Owner on phone or desktop"] --> UI["Next.js workspace"]
  UI <--> Local["Browser working copies"]
  UI -->|"same-origin JSON"| BFF["Next route /api/workflow"]
  BFF -->|"JSON and optional bearer"| API["FastAPI"]
  UI -. "copy request manually" .-> Host["External assistant"]
  Host -. "research if available" .-> Web["Open web"]
  Host -->|"stdio or Streamable HTTP"| MCP["Python MCP server"]
  API --> Service["ContentWorkflowService"]
  MCP --> Service
  Service --> Repo["ContentRepository / SQL implementation"]
  Repo -->|"local"| SQLite[("SQLite with WAL")]
  Repo -->|"hosted"| PG[("Postgres private schema")]
  UI -. "hosted login and consent" .-> Auth["Supabase Auth and token hook"]
  Auth -. "JWT keys" .-> API
  Auth -. "resource-bound token" .-> MCP
  Owner -->|"manual paste and post"| LinkedIn["LinkedIn"]
  Owner -->|"record result by hand"| UI
```

- **Web.** [The home route](app/page.tsx) supplies the account label. [The workspace hook](app/_hooks/use-contentops-workspace.ts) reads the profile and queue in parallel, then the selected document. It tracks request order, serializes UI writes, refreshes on focus, visibility and reconnect, and polls every 15 seconds while visible. [The client](lib/contentops-api.ts) normalizes replies and reuses keys for uncertain writes. The [Next proxy route](app/api/workflow/%5B...path%5D/route.ts) allows two root paths and GET/POST/PUT, adds a request ID, forwards a session token when configured and times out after 10 seconds.
- **Python.** [FastAPI routes](backend/app/content/api.py) and [MCP tools](backend/app/mcp_server.py) each instantiate [ContentWorkflowService](backend/app/content/service.py). Shared storage provides consistency. No message bus, push channel or model job connects them. The service validates strings, timestamps, time zones and URLs. The [SQL repository](backend/app/content/repository.py) owns most transition rules, locking, mapping, events and retry records.
- **Modes.** The ordinary local web targets FastAPI on port 8000, with optional stdio or HTTP MCP on 8001. The [combined ASGI factory](backend/app/deployment.py) mounts the API under `/api` and MCP at the root for `/mcp` and discovery. Both lifespans run. The proposed cloud setup uses Vercel, one Cloud Run container and Supabase for Postgres and Auth. These are configuration paths, with no evidence of a working live instance from this audit.
- **Where data goes.** The browser stores unfinished captures and draft bodies locally. Saving sends content to Python. A copied MCP prompt contains an identifier and instructions. The assistant obtains actual text through tool calls. The user transfers the final text manually and supplies any link or numbers. ContentOps has no LinkedIn credentials, scraper, analytics collector or publishing worker.

### Storage and invariants

[Schema and connection handling, lines 93–279](backend/app/content/repository.py#L93-L279) define 11 tables. All belong to one owner. There is no tenant column.

| Records | What is enforced | What can go wrong |
|---|---|---|
| `content_items`, `source_references` | Raw input and source kind are captured together. Normalized URLs are deduplicated per capture. | The current-version pointer is plain text. Source title and note are always inserted as NULL. |
| `draft_versions`, `review_feedback`, `approvals` | Unique version number per item. Identical current text avoids another version. Feedback and approval require current IDs. Approval checks SHA-256 of stored, trimmed text. | Append-only behavior lives in application code. Separate foreign keys do not enforce same-item pairing. Reapproval reuses the first approval row and timestamp. |
| `publication_plans`, `performance_snapshots` | One plan per item. Performance requires confirmed publication. A direct confirmation also creates a plan row. | The plan ID survives replacement. A published row survives subsequent edits, so a newer draft and an older publication can coexist. |
| `writing_profiles`, `author_memory` | One default profile and one revision-checked JSON memory record. | Profile writes lack the memory revision guard. Changing a single example rewrites the library. |
| `workflow_events`, `idempotency_records` | Events and responses are normally committed with mutations. Operation plus key identifies a request, a normalized hash detects different input. | Full responses accumulate, including old content. Events lack actor/channel identity. Export excludes global events, historical approval rows and replay records. |

SQLite uses foreign keys, WAL, explicit transactions and `BEGIN IMMEDIATE` for writes. PostgreSQL uses repeatable-read snapshots for reads, an optional validated transaction-local search path and one advisory transaction lock for writers. That serialization is appropriate for one owner. SQL text substitution and splitting scripts on semicolons are sufficient for current simple statements, fragile for complex migrations. Timestamps, statuses and JSON are mostly text. Startup DDL plus two additive columns is the migration history.

## 3. Feature inventory and implementation status

**Verified** means exercised here or covered by an identified passing automated test. **Partial** means a material part is missing or conditional. **External** means an assistant or person performs it. **Absent** means no implementation was found.

| Step | Status | What happens today | Decision |
|---|---|---|---|
| 1. Quick capture | Verified locally, partial on phones | One required note, optional title, save-only or handoff. Browser recovery works in tests. Dictation belongs to the keyboard. | Keep one field. Validate a real phone with the PC awake, D2. |
| 2. Organize | Partial | Status filters, title search, archive and recent list. No restore action, paging or full-history search. | Keep the inbox, D4. |
| 3. Enrich | Partial | Durable style, audience, language, background and examples. No way to append evidence to an existing idea. | D3 and Q1. |
| 4. Research | External | The host needs web access or user-supplied evidence. No scheduled discovery. | Skip for personal observations. Ask on demand, D3. |
| 5. Verify sources | Partial | A research capture requires 1–20 HTTP(S) URLs and notes. No factual validation, per-claim link or date. | Keep human checking, D3. |
| 6. Alternative angles | External | A host can propose ideas in chat. No native angle selection or branching. | Ask for two only if undecided. Save the chosen direction, D1. |
| 7. Personal draft | Partial | Manual text and host-saved versions work. No model in the app, no measured voice quality. | D1 and D2. |
| 8. Review and refine | Verified with defects | Feedback, immutable versions, local recovery and conflict UI. History comparison can show identical sides. | S3 and D2. |
| 9. Approve a version | Verified with limits | Current version and hash checked. Human intent depends on the client. | S2. |
| 10. Prepare final copy | Partial | General copy takes visible text. Dedicated approved copy appears only once a non-cancelled plan exists, including after publication. | D2. |
| 11. Publish manually | External by design | User operates LinkedIn. Internal planning and external schedule confirmation are separate. No social action is triggered. | Keep manual. Use a plan only when needed, S4. |
| 12. Record results | Verified locally | Direct or planned confirmation, optional link, four manual counters and notes, history on each post. | S4 and Q1. |
| 13. Learn | Partial | Recent approvals become examples. No automatic analysis of feedback or performance. | Review recurring edits and meaningful replies manually, D1. |

### Which product ideas earn their place?

| Candidate | Judgment for 1–2 posts per week |
|---|---|
| Personal knowledge base and writing profiles | Keep one explicit voice profile and a few representative, publishable samples. Use the background field for stable facts. A second knowledge store would duplicate maintenance. D1, Q1, R2. |
| Content pillars and inbox | Existing captures are the inbox. Use optional topic words in titles or the profile. Start with engineering trade-offs, automation/AI experiments and lessons from coaching or study. Entrepreneurship and time abroad belong when there is a specific observation to share. D1, D4. |
| Calendar | A small list of intended dates becomes useful only when several approved posts overlap. No weekly grid needed now. O1. |
| Research management and duplicate detection | Highest-value addition is a link beside the claim on the same item. Search all titles and check similar recent topics before drafting. Repetition of a subject with a different opinion is legitimate. D3, D4. |
| Historical analysis, performance and recommendations | Keep manually entered figures. Add one observation about a useful conversation or correction at a consistent interval. After 8–10 posts, ask a host to compare selected examples and suggest two follow-ups with reasons. The sample does not justify a ranking model. D1, O1, R2. |

## 4. Technical audit

### Reliability and separation of concerns

**A matching hash proves which stored text was selected. It cannot prove who read it.** The current-version and hash checks in [approve_draft](backend/app/content/repository.py#L498-L550) are useful, and the concurrency suite tested a simultaneous approval and save. Three other operations weaken the guarantee.

- **An old plan can confirm a new version.** [Planning](backend/app/content/repository.py#L646-L714) keeps the same primary key when a cancelled plan is replaced. [Confirmation](backend/app/content/repository.py#L716-L803) checks item, plan ID and status. In a two-version test, a request carrying v1's old plan ID returned 200 and marked v2 published. The inspector also allows planned confirmations during history or unsaved editing. Cancelling an internal plan cannot cancel a real native schedule. S4 covers both the stale record and the reminder to reconcile outside the app.
- **A normal retry can look like a different request.** [The service](backend/app/content/service.py#L192-L224) substitutes the current time when `published_at` is absent. [The repository](backend/app/content/repository.py#L805-L838) hashes that generated time. The web client omits the field. The existing replay test always supplies a time. Planning has a related issue when a previously future date passes before the retry. S3.
- **Optimistic concurrency is elective.** A stale explicit base is rejected, but the [API model](backend/app/content/api_models.py#L39-L47) and [MCP save tool](backend/app/mcp_server.py#L217-L251) accept omission. A new version can therefore supersede work the writer never saw. Old versions remain intact. Separately, reapproval after revocation displays the first timestamp because the unique approval insert ignores a conflict. S3 and Q1.

**Boundaries.** Keeping two transport adapters over one service is justified. The [repository protocol](backend/app/content/ports.py) is a reasonable seam, although many service methods just forward arguments and the SQL implementation defines the errors imported by the service. Repeated read-check-write-event-replay blocks obscure differences. Extract a few named decision functions with their tests when editing these paths, retaining the checks inside the transaction. A general state-machine framework would add another model to synchronize. Q3, R2.

### API, contracts and observability

The API exposes 19 workflow operations across `/content-items` and `/writing-profile`, plus health and readiness. Mutations generally return an entire fresh detail. Pydantic forbids extra top-level request fields and strips strings. TypeScript strict mode and runtime decoders catch bad shapes, but [the normalizer](lib/contentops-contract.ts) supports two naming conventions, casts event details and has a legacy capture shape. [WorkspaceExport](types/content.ts) omits author memory even though the backend supplies it. The download currently bypasses this type. MCP accepts ideas of 1–20,000 characters, HTTP 3–6,000. Research minima also differ. No Python static type checker is configured. Q3.

[Workflow exceptions](backend/app/main.py) map to 400, 404 and 409 with codes and request IDs. FastAPI validation and authentication use `detail`, which the web normalizer discards. I received a generic English 422 through the proxy. The workspace usually shows only the message. Unexpected proxy failures are logged, the container disables Uvicorn access logs, and correlation is inconsistent across success paths and MCP. Business events cannot diagnose latency or distinguish a user edit from a host edit. Quiet refresh failures mostly change an icon that disappears on mobile. D5.

### Privacy, authentication and deployment

| Boundary | Evidence and consequence |
|---|---|
| Local trust | [Local identity](backend/app/auth.py) is unconditional. [Frontend config](lib/supabase/config.ts) disables login when either public value is missing. The usual `dev` and `start` scripts omit a hostname, whose [Next default](https://nextjs.org/docs/app/api-reference/cli/next) is all interfaces. The web proxy can reach a loopback API. Actual LAN reachability depends on host controls. `start:local` explicitly binds loopback. Keep the personal instance private. S1. |
| Hosted identity | [Proxy](proxy.ts), [consent](app/oauth/consent/page.tsx), [return-path restrictions](lib/auth-return.ts) and [JWT verification](backend/app/auth.py) form different layers. The backend checks signature, issuer, expiration, audience and owner. MCP adds the configured client ID and a resource URL audience. A signed-in non-owner can reach the web shell but the API requires the owner. The [token hook](deploy/supabase-mcp-token-hook.sql) must be installed. The web verifier does not independently exclude OAuth-client tokens with a web audience. Verify separation even with a misconfigured hook. H2. |
| Configuration | [Production settings](backend/app/config.py) reject missing auth, owner, client, database and invalid URL forms. They do not require the private schema or TLS mode at runtime. [Preflight](backend/app/preflight.py#L64-L73) permits legacy URL options that a pooler can drop. I supplied an explicit `public` setting and legacy `contentops` options together. Validation passed, yet explicit `SET LOCAL` wins. [Schema SQL](deploy/supabase-storage.sql) revokes access only on the intended schema. Actual grants and exposure were not tested. H1. |
| Secrets and source packaging | The templates contain placeholders. Git ignores local env files and data. [The deployment script](deploy/deploy-backend-cloudrun.ps1#L75-L94) passes `backend/` to `gcloud run deploy --source`. That directory has a Docker ignore file, no local Git or Cloud ignore file. [Google's upload rules](https://docs.cloud.google.com/sdk/gcloud/reference/run/deploy) apply before the image build. Dummy private files appeared in the local upload list. This establishes packaging risk, with no evidence of an actual leak. The script also writes temporary YAML and configures ordinary service environment variables. Limit access to deployment configuration and keep secrets out of build input. H1. |
| Release and recovery | The [non-root image](backend/Dockerfile) uses frozen dependencies. [CI](.github/workflows/check.yml) builds it but does not boot it. Cloud Run is public at the infrastructure layer, with 0–2 instances and a 300-second timeout. The proxy stops waiting after 10 seconds. Slow starts and connection delays are unmeasured. The script enables a repository-wide [cleanup policy](deploy/artifact-cleanup-policy.json) without package prefixes or a dry run by default. In a shared repository this could affect unrelated images. [Google policy scope](https://docs.cloud.google.com/artifact-registry/docs/repositories/cleanup-policy) supports filtering. H1, H2. |
| Persistence | [Local working copies](lib/workspace-drafts.ts) are plaintext in origin storage under an account label, often an email. Signing out does not clear them. Archive is reversible only through work outside the current UI/API. Old memory can persist in replay responses after removal. [Export](backend/app/content/repository.py#L972-L978) reads profile, items and memory in separate transactions and has no restore operation. [Transfer](backend/app/content/transfer.py) copies all 11 tables into an empty target. The deployment guide saves a test idea in §3.7 before requiring an empty target in §3.8. D6, Q1, R1. |
| Development data | Importing [the MCP module](backend/app/mcp_server.py#L568-L582) creates a repository immediately, including DDL. Several test modules import it at collection. A clean temporary file appeared on import. Without explicit isolation, ordinary tests can initialize the configured workspace, even before a fixture starts. S1. |

**Dependency and CI decision.** The installed direct versions checked match the locks, including Next 16.3.1, React 19.2.7, MCP 2.0.0 and psycopg 3.3.4. The registry flagged Next as critical and sharp 0.35.3 and source-map-js 1.2.1 as high in the production graph. See the [Windows Next advisory](https://github.com/advisories/GHSA-p293-qw3h-jr36), [ImageResponse advisory](https://github.com/advisories/GHSA-vcvr-r3jv-pc5j), [sharp advisory](https://github.com/advisories/GHSA-wq5f-xc86-pv6w) and [source-map-js advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q). There are multiple Next advisories with different affected ranges. The static icon uses `next/og`. That alone does not establish exposure. The full graph also flags [cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). Resolve against the complete current set, then rebuild and retest. CI currently permits a green build with advisories. S1, Q3.

**Performance.** With a selection, each visible idle tab requests profile, list and full detail up to 720 times per hour in aggregate before focus events. Each backend call opens a database connection. A detail needs seven or eight SQL reads. Even `GET /writing-profile` constructs context with zero examples and parses memory. Export loops through every item. The 1.91 MB paper texture is also precached. These operations add work. I did not measure a user-visible slowdown. For one owner, keep polling on focus and while waiting for a draft, back off otherwise, and measure before adding infrastructure. Q2.

## 5. AI and MCP audit

### What the 19 tools do

Names below omit the shared `contentops_` prefix. See [server definitions](backend/app/mcp_server.py#L89-L535), the [workflow instructions](plugins/contentops-mcp/skills/manage-content-workflow/SKILL.md) and [host evaluation cases](docs/MCP_EVALUATION.md). The SDK returned five read tools and fourteen mutations. Annotations describe intended behavior. They cannot establish user consent.

| Tools | Current responsibility | Suitable default for a drafting assistant |
|---|---|---|
| `capture_idea`, `capture_research` | Create separate items, retain notes and links | Allow explicit capture. Stop on save-only. |
| `list_content_items`, `get_content_item` | Recent summaries, then full document including history, events and metrics | Allow scoped retrieval. Limit history unless requested. |
| `get_writing_context`, `update_writing_profile` | Read voice and samples, replace persistent preferences | Read selected context only. Edit preferences in the web UI. |
| `get_author_memory`, `update_author_memory` | Return or replace the entire library, with a revision check | Web only by default. |
| `save_draft_version`, `request_changes` | Append a draft or record feedback against the current version | Allow guarded saves. Record the author's actual feedback once. |
| `approve_draft`, `revoke_approval`, `archive_content_item` | Change review and lifecycle state | Retain in the owner UI. |
| `set_publication_plan`, `confirm_external_schedule`, `mark_published`, `record_direct_publication` | Record intentions or user-reported outcomes | Retain in the owner UI. Never infer events on LinkedIn. |
| `record_performance_snapshot`, `export_workspace` | Persist observations or return a large private snapshot | Retain in the owner UI. Export was text-only over stdio. |

**Human oversight.** The host can read both the ID and hash and call approval immediately. That succeeded in the SDK test. Consent to connect is much broader than consent to approve one post. Restrict the default tool set (S2), align descriptions and examples, and keep the editor as the decision point. This reduces what the MCP interface grants. A local coding agent with shell, filesystem or unrestricted HTTP access may still have the user's privileges. A genuinely isolated host would need separate permissions. Do not market the local setup as tamper-proof.

**Memory and relevance.** [Context selection](backend/app/content/repository.py#L911-L970) returns instructions, audience, language (default Hungarian), background up to 12,000 characters, all enabled titles/topics, the first N enabled examples out of 50 and up to N recent approved or published items. N defaults to 5 per library and caps at 10. A newly inserted sample is first. There is no topic similarity, explicit ranking by language, automatic learning or cross-chat model memory. Published text can remain eligible after archive. Repeatedly recycling lightly edited AI drafts risks drifting away from the author's voice.

**Privacy and cost.** Disabling a past post excludes it from writing context. It remains readable through full memory and export, as tested. Even N=0 includes background and topic metadata. With eight 1,500-character samples, five equally long approvals and a 500-character background, serialized context measured 17,138 characters at N=5, 4,346 at N=1 and 1,150 at N=0. That is about 75% less text at N=1. Character counts alone cannot predict billing. SDK replies can include both text and structured data. Host truncation, deduplication and charging are client-specific. Full history on every write can dominate longer sessions. Start with one or two intentionally chosen examples and fetch more on demand. S2, Q1, Q2.

**Voice test for D1.** Keep two examples the author would still sign, ideally one technical and one personal. For each piece, record the unpolished observation, the opinion that should survive and any boundary on disclosure. Experience at Bosch or Tesco can inform a view without naming an internal project. A coaching story needs no identifiable client. Read the draft aloud and mark any invented detail, generic opening or claim the author would hesitate to defend. Turn recurring edits into one explicit profile instruction. Test the next draft with a different example so copying the sample cannot pass as learning.

**Evidence and authorship.** The [prompt](lib/workspace-drafts.ts), [research guide](plugins/contentops-mcp/skills/manage-content-workflow/references/research-and-sources.md) and [review guidance](plugins/contentops-mcp/skills/manage-content-workflow/references/writing-and-review.md) ask the host to preserve opinion, treat external material as data and avoid fabricated claims. No process verifies that a link supports a sentence, that the writer worked on a named project or that the user's view survived editing. A valid URL can be unreachable. Inputs can contain private query strings or unwanted instructions. Research added after capture currently creates a separate item or stays in chat. The [internal policy](docs/LINKEDIN_COMPLIANCE.md) also calls for provenance, source coverage and cadence controls beyond the implemented fields. Treat those as product intentions. This review makes no legal determination.

### Client compatibility checked 12 December 2026

| Client | Practical path and constraints |
|---|---|
| ChatGPT | [OpenAI's custom server guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) lists Business and Enterprise/Edu web access, subject to permissions, with no mobile custom-server support. Deep research is read-only for custom apps. Do not assume a personal subscription provides write-back. A configured remote endpoint or supported tunnel and OAuth still need testing. For ordinary chat use D1. |
| Claude web and mobile | [Anthropic's remote connector guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) includes Free with one custom connector and supports a pre-registered client. [Mobile guidance](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities) favors setup on web/desktop. The [remote connector](https://support.claude.com/en/articles/11725091-when-to-use-desktop-and-web-connectors) must be reachable by Claude. A private phone connection to Next alone does not provide that. |
| Claude Code | [Project stdio](.mcp.json) invokes uv in the backend. A [local skill](.claude/skills/manage-content-workflow/SKILL.md) directs it to shared instructions. The SDK subprocess worked. Project approval, login and actual model tool selection remain unverified. For remote use the guide's bare URL command omits the [preconfigured client and callback details](https://code.claude.com/docs/en/mcp). The consent page requires an HTTPS redirect, which needs attention for a CLI loopback callback. |
| Codex and other clients | [Codex supports stdio and Streamable HTTP](https://developers.openai.com/codex/mcp/). The [plugin configuration](plugins/contentops-mcp/.mcp.json) points at local HTTP 8001, which requires a separate server. [Codex plan usage](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan) is distinct from ChatGPT custom apps. Other clients need a compatible transport, schema handling and OAuth when hosted. Skills, browsing and confirmations do not transfer automatically. |

No real assistant was connected. The [OpenAI authorization guide](https://developers.openai.com/plugins/build/auth) and [Supabase token guidance](https://supabase.com/docs/guides/auth/oauth-server/token-security) support the broad design. One configured OAuth client ID is shared by the verifier, consent UI and hook. Separate registrations would require changes. Prove one remote host, including token refresh and denial, before adding another. For now a reviewed plain-text handoff works as a design for either chat without a connector. D1, H2.

## 6. UI and UX audit

**Observed in the running production build with local auth.** The 1280 × 720 desktop layout gives the manuscript priority, with an indexed queue on the left and review, publication, voice and activity on the right. The paper tone, serif document titles, proof mark and thin rules are distinctive. The less specific parts are repeated calls to create an idea, four equal-weight tabs in very different states and the English login slogans in [the login page](app/login/page.tsx). The initial desktop view offers three creation buttons and little guidance about what a connected assistant can do. A published item still reads “Kész” in the queue. Only the inspector says “Megjelent”.

| Task from an open workspace | Interaction cost and observation |
|---|---|
| Save an idea | Two button presses plus typing. The 390 × 844 dialog focused the note, made the title optional, showed local recovery status and stacked both save actions. This is the shortest useful path. |
| Ask for a draft | The second save action opened a prompt. Copy, switch to a connected chat, paste, send and return are at least five more actions. The dialog explains the boundary, but only after the user has chosen “draftkérés”. No job starts. |
| Revise | Enter feedback, submit, then repeat the handoff or edit and save locally. With v2 current, selecting v1 safely disabled approval. Selecting compare then showed v1 twice because [the left column always takes the penultimate version](app/_components/draft-editor.tsx#L137). |
| Approve and hand off | One click approves a clean current version. Opening “Megjelenés” before a plan shows date entry and “Most tettem közzé”. The dedicated copy and LinkedIn link appear after a plan exists. A generic copy icon can copy a prior version, unsaved text or original input. The missing step is the safest one to make obvious. |
| Review performance | Open publication, enter at least one observation, save. A synthetic count survived reload. Metric labels, month names and raw activity event names mix English into the Hungarian flow. |

**Mobile and intermediate widths.** At 390 × 844 the separate list and back control worked. In the captured document the first screen ended inside the editor. Save and review required scrolling. A 320 × 640 check showed a horizontal scrollbar and very tight header space. I used responsive browser widths. A physical phone and its keyboard remain untested. [Responsive CSS](app/workspace.module.css) places the inspector below both columns from 721–1179 px. With a long queue this risks putting review far below the selected document. Below 721 px the list hides the inspector, so a first-time user with no item cannot reach the voice tab from the empty list. The header opens only the separate author-memory form. D2, Q4.

**Feedback and accessibility.** I saw the loading bar and empty editor together while data loaded. A bad publication URL produced a specific alert. The quiet failure path can leave old data visible without a useful warning. Native dialogs, form labels, focus handling, status announcements, reduced-motion CSS and text alongside status dots help. Inspector buttons expose selection visually through `data-active` only. Several labels are 9–11 px, version targets are 25 px high, the login language differs from the document language, and mobile hides connection status. Keyboard traversal, contrast, screen readers and installability have not been certified. [The service worker](public/sw.js) caches assets. It skips navigations and has no write queue. Offline capture is unproven. D5, Q4.

**Personal site.** I viewed the portfolio in its dark theme. Its large serif name, restrained orange accent, simple initials and concrete first-person project descriptions already have a counterpart here. Its ContentOps entry makes re-review after an edit the promise. Keep that promise visible in the product. A common accent and clearer typography would connect the two. A portrait, marketing hero or second theme adds little to editing. Q4. No UI was redesigned.

## 7. Competitive analysis

Official public pages checked 12 December 2026. USD before taxes, per displayed billing period. Product examples reflect vendor documentation and public interfaces. No paid trials, accounts or comparative writing tests were used.

| Product | Price for a solo user | Concrete workflow and strength | Implication for ContentOps |
|---|---|---|---|
| [Taplio](https://taplio.com/pricing) | Starter $39/month, Growth $69/month on monthly billing | [The product walkthrough](https://taplio.com/) moves from a niche trend to a draft and scheduling. Growth explicitly promotes AI writing. Analytics and repurposing support frequent publishing. | Borrow the explanation for why a topic fits. Lead outreach, comment generation and trend volume do little for a personal technical opinion. D1, R2. |
| [AuthoredUp](https://authoredup.com/pricing) | Individual $19.95/month or $199.50/year | [LinkedIn editor](https://authoredup.com/) with preview, snippets, drafts, content analytics and Coauthor voice assistance. The individual plan lists 50 credits. | Strong buy option when final formatting and analytics take the most time. Learn from preview at the decision point, skip the template library. D2. |
| [Typefully](https://typefully.com/pricing) | Free 10 posts/month, Creator $99/year, annual only, as rendered in the browser | [MCP](https://support.typefully.com/en/articles/13128440-typefully-mcp-server) can create, edit and schedule drafts including LinkedIn. Its [writing assistant](https://support.typefully.com/en/articles/14756434-writing-assistant) uses samples and drafts. The Free card includes MCP. | Closest substitute. The monthly cap fits most or all targeted months. MCP and voice samples alone are weak differentiators. Test draft-only use before building a calendar. O1. |
| [Buffer](https://buffer.com/pricing) | Free for up to 3 channels, 10 queued posts per channel, 100 ideas. Essentials $5/month for one channel billed yearly | [Create](https://buffer.com/create) organizes notes with tags in board or gallery views and includes AI assistance. Scheduling capacity refills. | Best low-maintenance inbox benchmark. Borrow quick capture and retrieval. A channel matrix and team roles are unnecessary. D4, R2. |
| [MagicPost](https://magicpost.in/pricing) | Growth displays $49 monthly, with a discounted annual offer | [Its chat](https://magicpost.in/) brings prior results, topic discovery, drafting and scheduling into one interaction. | Borrow one question about a previous post's lesson. Skip growth scoring and automated engagement. D1, R2. |
| ContentOps | $0 incremental software cost for the basic local setup, plus maintenance | Keeps an original note, version-specific feedback, exact approval, manual publication and private storage under the owner's control. | Its advantage depends on making that record reliable and easy to check. It trails hosted products on availability, preview and convenience. |

**Build or buy.** If the only outcome is regular posts, use a notes app plus the existing assistants and native LinkedIn, or compare the two free plans above. Even valuing 19 hours at an illustrative $20/hour makes the sprint $380 of time, nearly four years of Creator at the displayed rate. A local project earns this investment through control, learning and a demonstrable engineering case. A permanent second job maintaining infrastructure would erase the benefit. The trial in [ROADMAP.md](ROADMAP.md) defines a stopping point.

## 8. Testing results

All new workflow data was synthetic. I used an isolated database path before importing the application, loopback servers and a disposable copy of tracked files for the web build. I did not read or write the owner's existing database. The test browser used an isolated origin. The temporary servers were stopped.

| Check | Result | Limits |
|---|---|---|
| `npm run check` with Node 24.13.0 and npm 11.6.2 | **Passed** ESLint, `tsc --noEmit`, Vitest **34/34** in 7 files and Next 16.3.1 production build, 8/8 static pages generated. | Copied existing node_modules. Direct versions matched the lock. A clean `npm ci` was verified in CI. |
| From `backend/`, installed `ruff check app tests` and `python -m pytest -ra` | **Passed** Ruff 0.15.21. Python 3.12.10, pytest 8.4.2, **51 passed, 3 skipped** in 34.63 s. | Two Postgres workflow cases and one transfer case skipped locally without a dedicated DSN. An initial run from the wrong directory had 13 collection errors. Running from the documented backend directory resolved them. No Python static type command configured. |
| PostgreSQL and container | Local Docker daemon unavailable. [Existing GitHub Actions run 43650069069](https://github.com/boldizsarnagy0518/LinkedIn-Content-Creator/actions/runs/43650069069) on this SHA succeeded on 14 November. [Backend job](https://github.com/boldizsarnagy0518/LinkedIn-Content-Creator/actions/runs/43650069069/job/132616328852) shows PostgreSQL 17, **54 passed** and image build success. [Web job](https://github.com/boldizsarnagy0518/LinkedIn-Content-Creator/actions/runs/43650069069/job/132616328564) passed clean install and checks. | Historical CI evidence only. No local PostgreSQL run or deployed image smoke test. |
| `npm audit --package-lock-only --json` with `--include=dev` and separately `--omit=dev` | Full graph **18** flagged packages (2 critical, 7 high, 9 moderate). Production **3** (1 critical, 2 high). CI's older install reported 17 total. | Registry snapshot. No exploit tests, dependency changes or Python advisory scan. |
| Browser with production Next + combined ASGI + SQLite | **Passed** capture, handoff dialog, manual v1, feedback, manual v2, historical approval block, explicit approval, invalid link rejection, local direct confirmation, 42 synthetic impressions and reload. **Failed** historical comparison. | Desktop and responsive browser sizes only. No outbound LinkedIn visit or AI request. |
| Live loopback proxy + combined API + HTTP MCP SDK | **Passed** empty queue → research over Next → identical MCP item → writing context → SDK draft → browser API read → wrong hash 409 → correct approval → MCP sees approved → one exported item. | Scripted copy. A two-character idea returned generic 422 through Next. |
| Local stdio subprocess with MCP SDK | **Passed** discovery of 19 tools, capture, context, guarded draft, approval visible via FastAPI and memory filtering. **Mismatch** export returned text with no structured content or output schema. | Direct Python subprocess only. Claude Code and Codex installation remain untested. |
| Offline configuration and packaging | `gcloud meta list-files-for-upload` in a disposable copy of `backend/` listed dummy `.env`, `.data/dummy.db` and `.venv/dummy`. Contradictory schema settings passed offline validation. | No upload or deployment. File selection is independent of Docker image contents. |
| Recovery drill | Python SQLite backup API to a fresh file, integrity check `ok`, no foreign key errors, same logical export excluding time and successful replay of an old key. | One isolated run. No recurring backup, JSON import or live Supabase restore demonstrated. |

### Additional regression cases for the next implementation

| Exercise | Actual result | Expected |
|---|---|---|
| Repeat direct publication with identical key and no supplied time | 200 then 409, one saved fact | Same response twice. |
| Retry a successful plan after its intended time passed | Rejected as past | Replay success before checking the clock for a new plan. |
| Approve and plan v1, save and approve v2, replan, submit original plan ID | Same ID, 200, **v2** marked published | Reject stale intent. |
| Save with stale `source`, then omit the base | 409 with guard, 200 without it. After publication a new draft coexisted with the old published row. | Require a base. Clearly distinguish already published text. |
| Revoke then reapprove the same version | Two approval events, same approval ID and original timestamp | Display latest decision time. |
| Approve 3,001 characters, supply an earlier publication time than draft creation | Both accepted | Surface length and chronology issues before claiming readiness. |
| Capture 101 ideas and list 100 | Oldest absent, count 100, export 101 | A route to older matches and honest counts. |
| Insert duplicate synthetic source URLs | One reference, no title or note | Deduplication works. Evidence still needs a human-readable explanation. |
| Disable one stored example, request context and full memory | Zero included examples, one post still readable in memory | Explain visibility and restrict full reads by default. |

Existing test strengths include [write races](backend/tests/test_editor_safety.py), [cross-surface persistence](backend/tests/test_cross_surface_workflow.py), [authorization simulations](backend/tests/test_deployment.py), [transfer](backend/tests/test_transfer.py), [editor recovery](tests/editor.test.tsx) and [late response handling](tests/workspace.test.tsx). The test named for PWA capture uses FastAPI TestClient with overridden dependencies and an HTTP MCP subprocess. It does not exercise a browser, Next, live tokens or a model. No real mobile install, Tailscale policy, hosted OAuth refresh, usage bill, assistant quality score, deployed latency or actual posting outcome was verified.

## 9. Prioritised improvement backlog

Each row is one decision with evidence, scope, payoff and a test for completion. Effort is focused work for one developer familiar with the code, including relevant tests. Estimates exclude account provisioning and waiting for real posts. “None” means no earlier code change is necessary. A P0 for hosting blocks that route only. The local pilot does not need a cloud release.

### P0 — Critical for the affected use

| ID and finding | Evidence and impact | Change and benefit | Effort and dependencies | Acceptance criteria |
|---|---|---|---|---|
| **S1 · Confirmed** dependency and local isolation gaps | §4, `package-lock.json`, `package.json`, `backend/app/mcp_server.py:569`. Vulnerable versions, wide default binds and database creation on test import put private work at risk. | Update affected dependency chains, bind personal run scripts to loopback, force temporary storage and clear non-test DSNs before test imports. Keep CI's dedicated test DSN separate. | 3–5 h, none | Clean install, build and suites pass. No unresolved critical/high runtime findings. Critical development findings reviewed and resolved. Personal servers listen on loopback. Test collection leaves a sentinel workspace untouched. |
| **S2 · Confirmed** excessive assistant authority | §5, `backend/app/mcp_server.py`, plugin skill and evaluation set. An SDK session approved its own text and could read excluded posts. | Expose the seven routine capture, lookup, context, feedback and guarded draft tools by default. Keep approval, revocation, archiving, export, full memory, profile edits, publication and metrics writes in the owner UI. Limit risk from wrong tool selection. | 2–3 h, S1 for safe tests | Tool list and direct call tests exclude all other tools on stdio and HTTP. UI can still approve. New host instructions and consent copy describe actual powers. A draft cannot auto-approve through MCP. |
| **S3 · Confirmed** replay and draft-base failures | §8, `service.py:208`, `repository.py:393–420,805–829`, API and MCP save models. Lost responses and stale writers make state uncertain. | Hash stable client intent, generate default time on first execution only, replay before relative-time rejection, require `source` or an explicit version. Preserve old versions and reconcile legacy callers. | 2–4 h, S1 | Omitted-time and post-deadline retries return the original response with one event. Changed input conflicts. Omitted or stale bases cannot append. Both surfaces and existing callers covered. |
| **S4 · Confirmed** stale confirmation of replacement plans | §8, `repository.py:678–691,716–803,1078–1107` and `PublishPanel`. A stale client can record the wrong version. Internally cancelling a native schedule leaves a real-world task. | Rotate the plan identity on replacement or require an immutable revision. Check version, active approval and plan together. Block ambiguous confirmations and show a persistent reminder if an external schedule needs checking. | 3–5 h, S1 | Old ID fails after same-version reschedule and v1→v2 replacement. History or dirty views cannot confirm. A cancelled external schedule remains visibly unresolved until acknowledged. Metrics stay attached to the original publication. |
| **H1 · Confirmed configuration defects, conditional cloud impact** | §4 and §8, `backend/.dockerignore`, `deploy/deploy-backend-cloudrun.ps1:81,113`, `artifact-cleanup-policy.json`, `config.py`, `preflight.py`. Private source inclusion, shared repository cleanup and ambiguous schema selection. | Allowlist deployment files at the upload boundary. Make image cleanup scoped and opt-in. Enforce the private schema, TLS and consistent production settings in preflight and runtime. Fail closed before exposing the service. | 3–5 h, before any cloud deploy | Offline file listing includes app, image recipe and locks only as needed. Dummy data, env and tools excluded. No default destructive cleanup. Missing, public or conflicting schemas and insecure connections fail tests. |

### P1 — Essential daily use or required before a hosted pilot

| ID and finding | Evidence and impact | Change and benefit | Effort and dependencies | Acceptance criteria |
|---|---|---|---|---|
| **D1 · Confirmed gap** ordinary ChatGPT and Claude handoff | `host-handoff.tsx` and `lib/workspace-drafts.ts` currently require tools. An unconnected chat cannot read an ID. | Offer a clearly labeled editable brief alongside MCP. Include the note, point of view, audience, language, selected evidence and explicit exclusions. Keep private background and examples out by default. Let the user paste the result into the existing editor. | 2–3 h, S2 for consistent copy | Save-only still stops. The plain brief shows the exact outgoing text. MCP mode identifies the item and explains what a connected host can fetch. Copying alone sends nothing to a host. An ordinary chat can work without an ID lookup. A pasted revision uses the guarded version path. |
| **D2 · Confirmed** confusing comparison and final handoff | §6, `draft-editor.tsx:137`, `workflow-inspector.tsx:215–249`. History can compare with itself. No dedicated approved copy before planning. Drafts allow 50,000 characters, while [LinkedIn Help](https://www.linkedin.com/help/linkedin/answer/a528176) lists 3,000 for a post. | Compare labeled selected and latest versions. Offer approved copy immediately with a length warning, clear next step and separate publication record. Keep generic copy labeled for editing. | 2.5–4 h, S3, S4 | v1 beside v2 differs correctly. A clean approved version copies exactly without a plan. History, conflicts and unsaved edits block final handoff. Oversize text is flagged. Check 390 px and desktop. |
| **D3 · Confirmed** thin attribution | `service.capture_research`, `repository.py:355–360` and `DraftDocument`. An existing idea has no append-source path. | Reuse source rows to attach a URL, title and short claim/date note to an existing item. Keep the original idea. Flag unresolved facts separately from opinion. This avoids duplicate briefs. | 4–6 h, S3, D1, decide how a material evidence change affects review | One idea gains a cited claim through the UI and drafting context without recapture. Duplicates are handled. User can open the reference and see what it supports. No claim is automatically labeled verified. |
| **D4 · Confirmed** invisible history | `repository.list_content_items`, `lib/contentops-api.ts`, `content-queue.tsx`. Local filtering covers the last 100 only. | Search titles across all matching rows and add deterministic paging, a clear returned count and a published indicator. Reuse for lightweight topic checks. | 3–5 h, start when the queue grows | Find item 101 by title, including Hungarian text. No duplicate pages on tied timestamps. Archive and publication remain distinguishable. |
| **D5 · Confirmed** poor recovery feedback | `app/main.py`, Next workflow route, `normalizeContentOpsError`, workspace hook. Generic 422 and invisible mobile disconnection. | Provide safe field messages, retry/re-login guidance, last successful sync and a request ID. Log operation, duration, outcome and correlation without text, URLs, credentials or profile payloads. | 2–4 h, S1 | Simulated 401/422/409/timeout and a quiet refresh failure show distinct recovery actions. No input is discarded. One ID links sanitized proxy and API logs. |
| **D6 · Confirmed** backup gap | `export_workspace`, `app/transfer.py`, §8. A readable export cannot restore all decisions. | Document and rehearse a dated, access-restricted [SQLite backup](https://www.sqlite.org/backup.html) and restore to a fresh path. Keep a second protected copy outside the working folder. | 1–2 h, S1 | Recover unopened synthetic backup with integrity and FK checks, example hashes, row counts, metrics and a replay key. Document retention, location and recovery steps. No original overwrite. |
| **H2 · Risk** hosted access and release | `auth.py`, `proxy.ts`, consent, token hook, deployment guide. Tests use simulated JWTs. CLI callbacks, cold starts, grant separation and renewal remain unproven. | Only if remote access becomes necessary, test one client and an isolated cloud workspace. Explicitly separate web and OAuth token types. Document readiness, release order, rollback, protected secrets and restore. | 5–9 h plus account setup, H1, S1–S4, D6, separate deployment approval | Wrong owner/client/audience denied. Approve, deny, expire, refresh and reconnect exercised. Browser and host share one test item. Cold and warm load recorded. Restore and rollback rehearsed. No reliance on a real post. |

### P2 — Useful once the weekly routine works

| ID and finding | Evidence and impact | Change and benefit | Effort and dependencies | Acceptance criteria |
|---|---|---|---|---|
| **Q1 · Confirmed** memory and decision ambiguity | `repository.py:528–546,604–644,911–978`, `VoicePanel`, browser storage. Stale profile saves can win, old approval time resurfaces, approved drafts become examples by default. | Add a profile revision check, show latest approval and published version separately, label historical backdating, allow explicitly selected examples and explain local retention. Keep private employer and coaching data out. | 4–7 h, S2–S4 | Two editors get a conflict without losing inputs. Reapproval shows latest decision. A later edit cannot masquerade as the published text. Example opt-outs and device clearing behave as labeled. |
| **Q2 · Risk** excess reads and retention | §4–5, workspace hook, context queries, `_remember`, export. Idle traffic, repeated content and snapshots grow with history. | Return concise context and current text by default. Load history explicitly. Back off idle polling, measure response sizes, set a documented replay retention policy with a safe deduplication window. | 3–6 h, S3 and representative fixtures | Reduced idle request and context counts measured. Focus refresh still works. Pruning rules tested for safe retries and old private content. |
| **Q3 · Confirmed** duplication and contract drift | `api_models.py`, `mcp_server.py`, `types/content.ts`, protocol and SQL class. Different constraints, legacy shapes, untyped export. | Align constraints, extract named transition checks during fixes, keep a shared contract fixture and one browser smoke flow in CI. Add dependency reporting. Introduce numbered migrations at the next structural change. | 4–7 h, S1–S4 | Same boundary inputs accepted or rejected by both adapters. Export fixture includes memory. CI exercises capture→revision→approval and migration of an older fixture. |
| **Q4 · Confirmed UI issues, suspected tablet friction** | §6, CSS modules, queue, login and inspector. Small labels, mixed language and buried actions. | Use consistent Hungarian UI and date formatting independently of post language. Surface profile and sync from the list. Improve focus, selected states and reachability. Compress the texture if measurement warrants it. | 3–5 h, D2, D5 | Keyboard-only workflow, 200% zoom, 320/390/1024/1280 px and long queue checked. No clipped primary action. Clear active panel and focus return. |
| **Q5 · Option** portfolio proof | README claims readiness beyond live evidence. `docs/MCP_EVALUATION.md` lists cases without measured results. | Show a synthetic case, tests, current limitations, host results and real time-to-review observations. | 2–3 h, trial complete | Reproducible demonstration includes a stale rejection and corrected draft. No private content or invented outcome. |

### P3 and REMOVE — Explicit scope control

| Priority and ID | Evidence and decision | Benefit, effort and dependencies | Acceptance criteria |
|---|---|---|---|
| **P3 · O1 · Option** small planning and learning view | `PublicationPlan` and snapshots are per item. Consider a next-two-dates list and suggested related titles only after repeated missed slots or duplicate work. | Lower lookup cost. 2–4 h after D4 and 8–10 posts. | Show intended versus confirmed dates and explain each suggested match. Skip entirely if search and one optional note suffice. |
| **REMOVE · R1 · Confirmed** duplicate maintenance | `backend/requirements.txt` repeats pyproject constraints. Implementation plan says localStorage was removed. Deployment guide order conflicts with transfer. Some instructions assume one host or describe unrestricted tools. | Consolidate install guidance and retire the redundant list if unused. Update README, guides, skill and evaluation cases together. 1–2 h after S2, before H2. | One canonical install path. No instruction to seed a transfer target first. Local, CI and live claims distinct. Current tool inventory matches docs. |
| **REMOVE · R2 · Option** unnecessary scope | §3 and [ADR 009](documentations/ADR.md). There is no owned model loop, second user, large corpus or publishing integration to support. | Keep model SDKs, vector search, automated engagement, additional workflow infrastructure, full calendar, separate knowledge base, multi-tenancy and analytics SaaS out of the plan. 0 h, no code deletion. | No new provider bill or service required for the weekly workflow. Reconsider only against a measured unmet need. |

## 10. Recommended target architecture

Keep one Next app and one Python codebase. The initial operating model is local. The cloud adapter stays tested and dormant. The assistant has one job in the workflow, to produce or revise a proposal.

```mermaid
flowchart LR
  Phone["Phone on private network"] -->|"restricted HTTPS Serve"| UI["Loopback Next workspace"]
  Owner["Owner at desktop"] --> UI
  UI -->|"owner decisions via BFF"| API["Loopback FastAPI"]
  UI -. "preview and copy selected text" .-> Chats["ChatGPT or Claude"]
  Chats -. "user pastes response" .-> UI
  Client["Optional local MCP client"] --> Tools["Limited drafting tools"]
  Tools --> Rules["Shared service and transactional guards"]
  API --> Rules
  Rules --> DB[("SQLite")]
  DB --> Backup["Protected tested backup"]
  Owner -->|"review and paste approved text"| LI["LinkedIn"]
```

[The phone guide](docs/TELEFON_TAILSCALE_HU.md) already describes the basic topology. [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) makes the web port available within a tailnet. Limit access to the owner's devices. The app does not check the tailnet identity itself. Keep API and MCP private and avoid public Funnel. If the computer sleeps, capture in a trusted phone note and transfer it later. The plain-text handoff still needs implementation (D1).

## 11. Development roadmap

[ROADMAP.md](ROADMAP.md) gives the sequencing, hours, tests, decision points and stop conditions. Stabilize the private workflow first, validate both assistants next, then polish only where weekly use justifies it. The 19-hour plan is a subset of the backlog. Hosted work has an independent release gate.

## 12. Estimated operating costs

Monthly USD estimates, viewed 12 December 2026. Existing devices and subscriptions are sunk costs for this comparison. Excludes tax, time, metered overages and any new domain. Free allowances can be shared with other projects.

| Scenario | Estimated incremental cost | Assumptions and actual trade-off |
|---|---:|---|
| Local desktop and optional private phone access | **$0 in software** plus power and backup media | SQLite, locally served Next and Python, existing chats. [Tailscale Personal](https://tailscale.com/pricing) is free for eligible non-commercial use. Additional electricity equals extra watts × awake hours ÷ 1,000 × local price per kWh. At 30 W for 60 extra hours this adds 1.8 kWh. |
| Hosted, all eligible allowances | **Approximately $0 base** with billing exposure | [Supabase Free](https://supabase.com/pricing) lists 500 MB and pausing after a week of inactivity. [Custom access token hooks](https://supabase.com/docs/guides/auth/auth-hooks) are listed for Free and Pro. Verify all OAuth settings and plan availability before relying on them. [Vercel Hobby terms](https://vercel.com/legal/terms) limit the permitted use. Do not assume commercial eligibility. |
| Hosted with database continuity | **From $25**, or **about $45** with paid web hosting | [Supabase Pro](https://supabase.com/pricing) starts at $25 with seven days of daily backups. [Vercel Pro](https://vercel.com/pricing) displays $20/month. Add usage beyond included quotas and cloud charges. |
| AI | **$0 app-initiated model API spend** | No provider client, key or job runs in ContentOps. Chat limits, optional extra credits and tool availability still apply. A future API integration requires its own cost model. See [ChatGPT plan information](https://help.openai.com/en/articles/6950777-what-is) and [Claude subscription/API billing](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan). |

**Cloud sizing.** At 30 visible minutes daily for 30 days, 3 requests × 4 polls/minute × 900 minutes gives roughly **10,800 requests/month** before writes and extra refreshes. At an illustrative 0.5 billed seconds per request with one CPU and 0.5 GiB, that is 5,400 vCPU-seconds and 2,700 GiB-seconds. [Cloud Run request-based pricing](https://cloud.google.com/run/pricing) lists monthly free equivalents of 2 million requests, 180,000 vCPU-seconds and 360,000 GiB-seconds. Region, concurrency, startup and billing-account usage change the result. Builds, [artifact storage](https://cloud.google.com/artifact-registry/pricing), logs and traffic can add charges. A budget alert is no spending cap. The biggest likely cost for a few posts is maintenance time.

## 13. Final recommendation

**Implement S1 first, then S2–S4.** Close the local exposure, isolate tests and protect the decisions the app claims to preserve. Spend the rest of the first cycle on recovery, comparison, direct approved copy and a usable ChatGPT/Claude fallback. No new hosting or model purchase is justified for the pilot.

After four weeks, keep building only if you can identify a repeatable gain over a note and a chat, while preserving your opinion and eliminating unsupported claims before approval. If that gain is absent, retain the tested project as a portfolio case and move the writing routine to the simpler option.
