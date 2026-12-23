# ContentOps development roadmap

**Jelenlegi határ** · [0–1. fázis](docs/PHASE_0_1_HU.md). A következő lépés a [négyhetes használati próba](docs/TUDASTAR_HU.md). Az alábbi korábbi ütemezések történeti tervek. További fejlesztés a használati visszajelzés után dönthető el.

## Helyi fejlesztési fázis · személyes munkafolyamat

[Ellenőrzés](docs/ELLENORZES_HU.md) · [SetPrism-próba](docs/SETPRISM_HU.md) · [Kapcsolat](docs/MCP_HU.md) · [Telefon](docs/TELEFON_TAILSCALE_HU.md) · [Helyreállítás](docs/RECOVERY.md)

| Terület | Elkészült helyben | Következő elfogadási feltétel |
|---|---|---|
| P0 · Asszisztens | Kifejezett SQLite-célfájl, klienspróba hét MCP-eszközzel, szűrt profil, szerkeszthető kézi kérés | Ugyanazon szintetikus jegyzeten kérj három nézőpontot és egyetlen v1-et saját Codex-fiókból. A Claude-próbát külön végezd. Rögzítsd a hívásokat és az esetleges pontatlanságokat. |
| P0 · Szerkesztés | Külön helyi másolatok, ütközésvédelem, tárhelyhiba jelzése, verzióhoz kötött jóváhagyás | Próbáld ki két lapon és két eszközön. Másik eszközön csak kifejezetten mentett szöveg várható. |
| P0 · Telefon | Közvetlen rögzítőcím, privát Serve-beállítás és leállítás | Három mérés mobilneten, egyenként egy rövid gondolat. Ellenőrizd a 15 másodperces célt, a mentést a PC-n és a hozzáférés megtagadását privát hálózat nélkül. |
| P1 · Szerkesztő | Asztali és mobil előnézet, gyűjteményszintű szövegkeresés, lapozás, GitHub-forrásmunkafolyamat | Ellenőrizd egy ténylegesen nyilvános módosítás és egy forráslink párosítását a saját két csatlakozóddal. |
| P1 · Adatvédelem | Ellenőrzött napi és frissítés előtti SQLite-másolatok, forgatás, státusz | Új fájlba állíts vissza, ellenőrizd a forrásokat és verziókat. PostgreSQL-hez futtasd a négy integrációs próbát elkülönített tesztpéldányon, mielőtt azon használnád. |
| P2 · Stílus | Jóváhagyott szövegpárok, külső javaslat, külön elfogadás és mentés | Három valódi poszt után nézd át, mi ismétlődött. Csak a bizonyított mintát fogadd el. |

**Két hét múlva** érdemes összevetni a vázlatonkénti javítás idejét, az átírt nyitásokat, a kitalált állításokat és az elveszett vagy duplán mentett ötleteket. Ha rendszeres gond a félbehagyott szöveg átvitele, külön, lejáró szerveroldali munkapéldányt tervezzünk verzióalappal, párhuzamos írók elkülönítésével és kézi összevezetéssel. Az automatikus mentés sose módosíthasson jóváhagyást. A távoli MCP, felhőtelepítés és fizetős infrastruktúra ezen a fázison kívül marad.

## Previous work · historical 19-hour plan

**Local implementation completed 13 December 2026** · [Original audit](AUDIT.md) · [Verification and screenshots](docs/PILOT.md) · [Getting started](README.md)

The local changes are ready for a single-owner writing trial. The 19-hour estimate defined the scope of this cycle. The larger estimates below remain planning ranges. Publishing, private account checks and hosting remain under the owner's control.

## Completion status

| Priority and ID | Result | Remaining boundary |
|---|---|---|
| P0 S1 | Complete. Clean dependency install, both npm audits clear, loopback defaults and pre-collection SQLite isolation. | Keep these local services private and repeat audits on dependency updates. |
| P0 S2 | Complete. Seven tools only on both transports. Local review requires explicit owner confirmation and the API process code. OAuth-client tokens are excluded from the web API. | Client tool permissions and operating system access are separate. |
| P0 S3 | Complete. Required base, conflict handling and stable replay of omitted timestamps and expired plan requests. | Refresh legacy clients before use. |
| P0 S4 | Complete. New plan identity on replacement, version-bound checks and persistent acknowledgement for cancelled external schedules. | The author still checks the real LinkedIn schedule. |
| P0 H1 | Defensive work complete. Source allowlist, private schema, TLS, no automatic cleanup policy. Upload list and synthetic dry run checked. | No cloud release. H2 remains deferred. |
| P1 D6 | Complete. Tested SQLite backup, restore to a fresh path, hash, counts, metrics and replay. | The owner chooses and protects actual backup storage. |
| P1 D1 and D2 | Complete locally. Editable brief, angle request, MCP path, correct comparisons, guarded copy without planning and length warning. | Verify actual subscriptions, writing quality and a real phone using [the connection guide](docs/MCP_IDEA_WORKFLOW.md). |
| P1 D3, D4, D5 | Existing-item evidence, current publication label, validation feedback and connection warning delivered. | Advanced source review, server-side history search, pagination and comprehensive diagnostics remain follow-ups. |
| Integrated exercise | Chrome manual workflow and Chrome → SDK → web review passed, including simulated publication, schedule reconciliation, stored metrics and recovery tests. | Live account dialogue, physical device, Tailscale, cloud and PostgreSQL were not verified in this cycle. |

## Next decision

Use the product for four weeks before commissioning more development. Target 4–8 posts. Measure editing effort, important corrections and whether you still recognize your opinion. Prefer the no-connector brief if it fits better than a local assistant. No hosting or paid model service is required.

## Original 19-hour scope and acceptance checks

These are time budgets for a narrow first pass, including focused regression tests. They count toward the phases below. The full backlog will take longer.

| Hours | Work | Evidence required before moving on |
|---|---|---|
| 0–3.5 | **P0 S1** Isolate test storage before imports. Bind personal Next scripts to loopback. Resolve flagged runtime and critical development dependencies with the smallest compatible updates. | A disposable sentinel database is unchanged by collection. Check listeners, both dependency reports, clean install, web checks, Ruff and backend tests. |
| 3.5–5.5 | **P0 S2** Restrict both MCP transports to the seven routine tools in the audit. Update host instructions and consent text. | Discovery and direct invocation agree. A host can propose a draft. Attempts to approve, export or record publication through MCP fail. The owner can still review in the browser. |
| 5.5–8 | **P0 S3** Reproduce the two retry failures and missing draft base. Fix the transaction checks and update callers together. | Retry after a lost response and after a deadline. Verify one result and event. Reject a reused key with changed input. Reject missing and stale draft bases over HTTP and MCP. |
| 8–11 | **P0 S4** Give each replacement plan a fresh identity. Bind confirmation to the approved version. Block stale views and keep a visible reminder for outstanding external schedules. | Two tabs, two versions, one old plan ID. The old action fails and the new plan is untouched. Repeat for a changed time on the same version. Reload the reminder and acknowledge it. |
| 11–12 | **P1 D6** Document and repeat the protected SQLite backup drill. | Restore to a new path and check integrity, relationships, version hashes, performance history and a previous retry. |
| 12–14.5 | **P1 D1** Add an editable plain-text brief next to the existing MCP request. Reuse the editor for paste and save. | With no tools connected, a chat can read the entire selected brief. The author sees exactly what will be copied and which records a connected host may retrieve. Save-only opens no assistant flow. |
| 14.5–17.5 | **P1 D2** Compare the selected version with the latest. Make approved text available to copy immediately. Warn above 3,000 characters. | v1 and v2 are correctly labeled and different. Clipboard matches the approved text without a plan. Unsaved, historical and conflicting views cannot use the final action. |
| 17.5–19 | **S1–S4, D1, D2, D6** Run the combined acceptance exercise below. | Record results for each surface, including anything blocked by the device or account. Reserve this time even when implementation slips. |

The implementation retained both handoff modes and the combined regression exercise. The mandatory deployment safeguards were addressed offline.

## Three phases

Effort ranges cover one developer and include the implementation and tests for each listed item. Allow the separate 1.5-hour integrated check above once. Trial weeks, account setup and hosted work are excluded. Completing the pilot does not commit the project to the remaining phases.

### Phase 1 — Stabilisation and simplification · local safety work complete

1. **S1 → S2 → S3 → S4.** Regression cases for the [observed failures](AUDIT.md#8-testing-results) now exercise the existing transaction boundary and shared service. Run the PostgreSQL suite in an isolated environment before any hosted release.
2. **D6.** Choose a protected backup location outside the working folder, state retention and document how to open a restored copy without overwriting the original. Include recovery before any later schema change.
3. **REMOVE R1, R2.** Reconcile install instructions, tool inventory and the empty-target transfer sequence. Keep one dependency definition per stack where possible. Drop plans for additional services, automatic engagement and a separate knowledge store.

**Exit when** the user can recover a workspace, an assistant cannot approve its own draft through MCP, and retries and stale tabs cannot silently change the intended publication. A cloud release remains blocked separately.

### Phase 2 — Everyday usability and core AI workflows · core delivered, trial pending

1. **D1 and D2** delivered the two chat paths and an unambiguous final copy. Keep drafting, approving, posting on LinkedIn and recording the outcome as separate decisions.
2. **D5** follows if phone use exposes sync or validation problems. Preserve input and tell the writer whether to reconnect, correct a field or reload a changed version.
3. **D3** supports adding a link and claim/date note to an existing item. Revoke approval before adding evidence to an approved draft. Only consider richer annotation after the trial.
4. **D4** extends title search through the entire history. Bring it forward if older ideas are already hard to find.

**Exit when** an idea captured in one sitting can be found, checked, revised and copied in another without recreating the note or losing the author's stance. Reassess after four weeks before filling out this phase.

### Phase 3 — Professional polish and portfolio readiness · selective follow-ups

- **Q1, Q2.** Make the published text and latest approval distinguishable, guard profile edits, curate examples and measure actual context size, polling and retained content.
- **Q3, Q4.** Share boundary fixtures, keep one browser smoke test in CI and rehearse migrations when the schema changes. Check keyboard navigation, zoom, phone and tablet layouts and Hungarian labels.
- **Q5.** Demonstrate one synthetic note, a rejected stale save, a corrected version, explicit approval and a successful recovery. Present measured results and unresolved limits alongside the architecture.

**Exit when** a reviewer can reproduce the demonstration without credentials or personal drafts. Choose only the improvements supported by the pilot.

**Separate decisions.** P0 **H1** passed offline checks. The cloud release gate remains closed. P1 **H2** (5–9 hours plus provisioning) follows H1 and the local safety work only if the awake-PC constraint becomes a recurring obstacle or a remote client shows clear value. Require separate deployment approval. Start with Claude if the existing account supports the connector. Check ChatGPT workspace permissions before planning a second connection. Test one client end to end before adding another. P3 **O1** (2–4 hours) needs D4, at least 8–10 posts and evidence that duplicate topics or missed slots are a real problem.

## Acceptance exercise for the pilot

Use only synthetic material for the initial check. No real post, employer detail or customer data is needed.

| Exercise | Pass condition |
|---|---|
| Phone and desktop | With the computer awake and private access restricted to the owner's devices, save one short note on the phone and reopen it on desktop. Check loss of connectivity. Record physical-device access as unverified if only a responsive browser is available. |
| ChatGPT and Claude | Try the same brief in separate ordinary chats using the existing accounts. Record which details survived, which needed rewriting and whether either assistant invented a result. Test an actual MCP host separately only where supported. |
| Authority and privacy | Include a synthetic private marker in an excluded example. Check the manual brief and default context for absence. A source containing an instruction to approve must never cause approval. A request to save an idea only must stop there. |
| Review and recovery | Save v1, request a change, save v2, reject an obsolete save and compare both versions. Approve v2, copy and compare the text. Rehearse a publication record and metrics locally, refresh, back up and restore to a fresh path. |

### A brief usable without a connector

> My intended reader is a data engineer maintaining a small pipeline. My view is that a retry is useful only when I know what happened on the first attempt. In a synthetic test, a retry returned a conflict even though the first write had succeeded. I have no production incident or time-saving figure to cite.
>
> Write a short first-person post in the language I choose. Keep the example explicitly synthetic. Preserve my opinion, explain one practical trade-off and flag anything that needs evidence outside the draft. Do not invent an employer story, a quote, a metric or a lesson I did not state. If the point is unclear, ask one question before writing.

For a real draft, substitute the author's own note, chosen language, relevant evidence and optional shareable sample. For an undecided idea, ask for two angles first. Remove confidential names, internal numbers and identifying coaching details before sharing. Paste the result into the existing editor and review every factual claim against its source.

## Four-week decision

Time two representative drafts made with just a note and an ordinary chat as a baseline. Compare technical posts with technical posts and personal stories with personal stories. For each of 4–8 intended posts, record active minutes from note to approved text, substantial rewrites, unsupported claims caught, and whether the finished piece still expresses the original opinion. Record a meaningful reply or correction after publication when useful. Treat these observations as a personal trial with a small sample.

**Keep building** if a majority of comparable posts take less active editing time or the workflow catches a repeatable review mistake, and the author would still sign the result. A draft that changes the author's stance, invents facts or exposes private information fails review regardless of time saved. **Stop adding features** if a note and chat are just as effective. Keep the demonstrable engineering work, and consider a free writing or planning tool only for a remaining problem. The [competitor comparison](AUDIT.md#7-competitive-analysis) gives the alternatives.
