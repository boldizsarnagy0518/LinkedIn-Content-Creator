"use client";

import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Columns2,
  Copy,
  Ellipsis,
  Eye,
  History,
  Maximize,
  MessageSquareText,
  Minimize,
  PanelLeft,
  Plus,
  RefreshCw,
  Settings2,
  X
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  useCallback
} from "react";
import { StyleReview } from "./style-review";
import { PostPreview } from "./post-preview";
import { StatusMarker, PublicationMarker } from "./status-marker";
import { SidePanel, Sources, Comparison, formatTime } from "./document-tools";
import type { InspectorTab } from "./workflow-inspector";
import { isWorkingCopy, workspaceKey, type WorkingCopy } from "@/lib/workspace-drafts";
import type { ContentItemDetail } from "@/types/content";
import { useWorkingCopies } from "../_hooks/use-working-copies";
import { Recovery } from "./recovery";
import styles from "@/app/workspace.module.css";

export type ReviewState = { itemId: string; currentVersionId: string | null; canReview: boolean; dirty: boolean };
type Props = {
  account: string;
  detail: ContentItemDetail | null;
  busy: boolean;
  loading?: boolean;
  error?: string | null;
  focus?: boolean;
  onFocus?: (focus: boolean) => void;
  onRefresh?: () => void;
  onSettings?: () => void;
  onAccess?: () => void;
  onReuse?: (idea: string) => void;
  renderPanel?: (panel: InspectorTab, open: (panel: InspectorTab) => void) => ReactNode;
  onAddSource?: (item: ContentItemDetail, url: string, note: string) => Promise<ContentItemDetail | null>;
  onSaveVersion: (body: string, summary: string, expectedVersionId: string) => Promise<ContentItemDetail | null>;
  onArchive: () => Promise<unknown>;
  onReviewState: (state: ReviewState) => void;
  onHandoff: () => void;
  onBack: () => void;
  onCapture: () => void;
};

const panels = {
  sources: "Eredeti ötlet",
  history: "Verziók",
  review: "Átnézés",
  publish: "Megjelenés",
  activity: "Eseménynapló"
};
type Panel = keyof typeof panels;
const wide = "(min-width: 1180px)";
function listen(change: () => void) {
  const media = window.matchMedia?.(wide);
  media?.addEventListener("change", change);
  return () => media?.removeEventListener("change", change);
}
const isWide = () => Boolean(window.matchMedia?.(wide).matches);


type ReadingPosition = { key: string; top: number; caret: number; body: string };

export function DraftEditor(props: Props) {
  const position = useRef<ReadingPosition | null>(null);
  const exchangePosition = useCallback((next: ReadingPosition | null) => {
    const previous = position.current;
    position.current = next;
    return previous;
  }, []);
  if (!props.detail)
    return (
      <main className={styles.editorEmpty}>
        <button className={styles.mobile} onClick={props.onBack}>
          <PanelLeft size={18} /> Bejegyzések
        </button>
        {props.loading ? (
          <p role="status" className={styles.loadingBar}>
            Betöltés…
          </p>
        ) : (
          <>
            <BookOpen size={36} />
            <h1>Miről írnál legközelebb?</h1>
            <p>Egy mondat is elég. Később folytathatod.</p>
            <button className={styles.primaryButton} onClick={props.onCapture}>
              <Plus size={16} /> Új ötlet
            </button>
          </>
        )}
      </main>
    );
  return (
    <DraftDocument
      exchangePosition={exchangePosition}
      key={`${props.account}:${props.detail.id}:${props.detail.currentVersionId ?? "source"}`}
      {...props}
      detail={props.detail}
    />
  );
}

function DraftDocument(props: Props & { detail: ContentItemDetail; exchangePosition: (next: ReadingPosition | null) => ReadingPosition | null }) {
  const { detail, busy, onReviewState, focus, onFocus } = props;
  const inline = useSyncExternalStore(listen, isWide, () => false);
  const current = detail.versions.at(-1) ?? null;
  const currentId = current?.id ?? "source";
  const storageKey = workspaceKey(props.account, `draft:${detail.id}`);
  const recovery = useWorkingCopies(storageKey, isWorkingCopy);
  const [copy, setCopy] = useState<WorkingCopy>(() => {
    const recovered = recovery.initial?.value;
    if (recovered && (recovered.body !== (current?.body ?? "") || recovered.summary)) return recovered;
    return { baseVersionId: currentId, body: current?.body ?? "", summary: "" };
  });
  const { stored } = recovery;
  const [version, setVersion] = useState(currentId);
  const [learning, setLearning] = useState(false);
  const [preview, setPreview] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [panel, setPanel] = useState<Panel | null | undefined>();
  const [copyResult, setCopyResult] = useState("");
  const page = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const selected = detail.versions.find((v) => v.id === version) ?? current;
  const historical = version !== currentId;
  const base = detail.versions.find((v) => v.id === copy.baseVersionId);
  const dirty = copy.body !== (base?.body ?? "") || !!copy.summary;
  const conflict = copy.baseVersionId !== currentId;
  const archived = detail.status === "archived";
  const visibleBody = historical ? (selected?.body ?? "") : copy.body;
  const canReview = Boolean(current && !historical && !dirty && !conflict && !comparing && !archived);
  const canCompareStyle = detail.access?.ai_allowed && canReview && detail.activeApproval?.versionId === currentId && detail.versions.length > 1;
  const canSave =
    !archived &&
    !historical &&
    !comparing &&
    !conflict &&
    !!copy.body.trim() &&
    copy.body.trim() !== (current?.body ?? "");
  const compareTo = historical ? selected : dirty || conflict ? current : detail.versions.at(-2);
  const plan = detail.publicationPlan;
  const published = plan?.status === "published";
  const needsCheck = plan?.status === "cancelled" && !!plan.externalConfirmationNote;
  const activePanel = panel === undefined ? (inline && !focus && !comparing ? "sources" : null) : panel;
  const showInline = inline && !comparing && !focus;
  const canRequest =
    !historical && !dirty && !conflict && !busy && !archived && !detail.activeApproval && !comparing;
  const canAdd = !archived && !detail.activeApproval && !historical && !conflict;
  const next = detail.activeApproval ? "publish" : "review";
  const firstLine = detail.rawInput.split(/\r?\n/, 1)[0].trim();
  const automaticTitle = detail.title.endsWith("…") && detail.rawInput.startsWith(detail.title.slice(0, -1));
  const title = !current && automaticTitle && firstLine.length <= 160 ? firstLine : detail.title;
  const { exchangePosition } = props;
  useLayoutEffect(() => {
    const saved = exchangePosition(null);
    if (saved?.key !== storageKey || saved.body !== current?.body || !editor.current || !page.current) return;
    page.current.scrollTop = saved.top;
    editor.current.focus({ preventScroll: true });
    editor.current.setSelectionRange(saved.caret, saved.caret);
  }, [exchangePosition, storageKey, current?.body]);
  const saveLabel = `Mentés · v${(current?.versionNumber ?? 0) + 1}`;

  useEffect(() => {
    onReviewState({ itemId: detail.id, currentVersionId: detail.currentVersionId, canReview, dirty });
  }, [detail.id, detail.currentVersionId, canReview, dirty, onReviewState]);
  useEffect(() => {
    if (!dirty || stored) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, stored]);

  function update(value: WorkingCopy) {
    setCopy(value);
    const original = detail.versions.find((v) => v.id === value.baseVersionId)?.body ?? "";
    const next = value.body === original && !value.summary ? null : value;
    recovery.persist(next);
    setCopyResult("");
  }
  function discard() {
    if (dirty && !window.confirm("Eldobod a helyi módosításokat és megnyitod a legfrissebb mentett verziót?"))
      return;
    update({ baseVersionId: currentId, body: current?.body ?? "", summary: "" });
    setVersion(currentId);
  }
  async function save() {
    if (!canSave || busy) return;
    exchangePosition({
      key: storageKey,
      body: copy.body.trim(),
      top: page.current?.scrollTop ?? 0,
      caret: editor.current?.selectionStart ?? 0
    });
    const result = await props.onSaveVersion(copy.body, copy.summary, copy.baseVersionId);
    if (!result) {
      exchangePosition(null);
      return;
    }
    recovery.persist(null);
  }
  function toggle(target: Panel) {
    setPanel(activePanel === target ? null : target);
  }
  function toggleFocus() {
    setPanel(undefined);
    onFocus?.(!focus);
    requestAnimationFrame(() => editor.current?.focus({ preventScroll: true }));
  }
  function compare() {
    setPanel(undefined);
    setComparing(!comparing);
    if (page.current) page.current.scrollTop = 0;
  }
  function selectVersion(id: string) {
    setVersion(id);
    setComparing(false);
    setCopyResult("");
    if (!showInline) setPanel(null);
    if (page.current) page.current.scrollTop = 0;
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.isComposing || document.querySelector("dialog[open]") || menu.current?.offsetWidth) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
      if (e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFocus();
      }
      if (e.key === "Escape") {
        if (activePanel) setPanel(null);
        else if (comparing) compare();
        else if (historical) selectVersion(currentId);
        else if (focus) toggleFocus();
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });

  async function copyVisible() {
    try {
      await navigator.clipboard.writeText(visibleBody || detail.rawInput);
      setCopyResult("Másolva szerkesztéshez");
    } catch {
      setCopyResult("Másolás sikertelen. Jelöld ki a szöveget.");
    }
  }

  return (
    <>
      <main className={styles.editor} aria-busy={busy}>
        <header className={styles.toolbar}>
          <button className={styles.mobile} onClick={props.onBack} aria-label="Bejegyzések">
            <ArrowLeft size={20} />
          </button>
          <button
            className={styles.desktopIcon}
            aria-label={focus ? "Kilépés a fókusznézetből" : "Fókusznézet"}
            title={focus ? "Kilépés a fókusznézetből (Esc)" : "Fókusznézet (Alt F)"}
            onClick={toggleFocus}
          >
            {focus ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
          <button className={styles.mobile} aria-label="Új ötlet" onClick={props.onCapture}>
            <Plus size={20} />
          </button>
          {current && (
            <button
              className={styles.textButton}
              onClick={() => toggle("history")}
              aria-label={`Verziók · v${selected?.versionNumber}`}
              aria-expanded={activePanel === "history"}
            >
              <History size={17} /> v{selected?.versionNumber}
              <ChevronDown className={styles.optional} size={14} />
            </button>
          )}
          <span className={styles.spacer} />
          {!archived && !detail.activeApproval && (
            <button
              className={styles.textButton}
              disabled={!canRequest}
              data-ai={current ? "revision" : "initial"}
              title={dirty ? "Előbb mentsd a szöveget" : "Kérés a ChatGPT-nek vagy a Claude-nak"}
              aria-label="AI-kérés"
              onClick={props.onHandoff}
            >
              <MessageSquareText size={17} />
              <span className={styles.optional}>AI-kérés</span>
            </button>
          )}
          <button
            className={styles.textButton}
            onClick={() => toggle("sources")}
            aria-label={detail.sources.length ? `Források ${detail.sources.length}` : "Források"}
            aria-expanded={activePanel === "sources"}
          >
            <BookOpen size={17} />
            <span className={styles.optional}>
              Források{detail.sources.length ? ` ${detail.sources.length}` : ""}
            </span>
          </button>
          {current && !archived && !dirty && !conflict && !comparing && !historical && (
            <button
              className={styles.primaryButton}
              onClick={() => toggle(next)}
              aria-expanded={activePanel === next}
            >
              {next === "review" ? "Átnézés" : published ? "Eredmények" : "Megjelenés"}
              <ArrowRight className={styles.optional} size={15} />
            </button>
          )}
          <button
            className={styles.iconButton}
            popoverTarget="post-menu"
            aria-label="További műveletek"
            title="További műveletek"
          >
            <Ellipsis size={20} />
          </button>
          <div
            ref={menu}
            className={styles.menu}
            popover="auto"
            id="post-menu"
            onClick={() => menu.current?.hidePopover()}
          >
            <button onClick={() => void copyVisible()}>
              <Copy size={16} /> Másolás szerkesztéshez
            </button>
            {props.onReuse && (
              <button onClick={() => props.onReuse?.(detail.rawInput)}>
                <Plus size={16} /> Új ötlet ebből
              </button>
            )}
            <button onClick={() => setPanel("activity")}>
              <History size={16} /> Eseménynapló
            </button>
            {detail.activeApproval && (
              <button onClick={() => setPanel("review")}>
                <Check size={16} /> Jóváhagyás
              </button>
            )}
            {plan && !detail.activeApproval && (
              <button onClick={() => setPanel("publish")}>
                <BookOpen size={16} /> Megjelenés
              </button>
            )}
            {canCompareStyle && (
              <button onClick={() => setLearning(true)}>
                <Columns2 size={16} /> Szerkesztési döntések
              </button>
            )}
            <button onClick={props.onRefresh} disabled={busy}>
              <RefreshCw size={16} /> Frissítés
            </button>
            <button onClick={props.onAccess} disabled={busy}>
              <Settings2 size={16} /> Hozzáférés és törlés
            </button>
            <button onClick={props.onSettings}>
              <Settings2 size={16} /> Beállítások
            </button>
            {!archived && (
              <button
                disabled={busy || dirty}
                onClick={() => {
                  if (window.confirm("Archiválod ezt a bejegyzést? A mentett előzmények megmaradnak."))
                    void props.onArchive();
                }}
              >
                <Archive size={16} /> Archiválás
              </button>
            )}
          </div>
        </header>
        <div className={styles.page} ref={page}>
          <div className={comparing ? styles.widePaper : styles.paper}>
            <div className={styles.documentMeta}>
              {historical ? (
                <strong>Korábbi verzió · v{selected?.versionNumber}</strong>
              ) : dirty ? (
                <strong>Helyi módosítás</strong>
              ) : plan && plan.versionId === currentId && plan.status !== "cancelled" && !archived ? (
                <PublicationMarker status={plan.status} />
              ) : (
                <StatusMarker status={detail.status} />
              )}
              <span>·</span>
              <time dateTime={selected?.createdAt ?? detail.updatedAt}>
                {formatTime(selected?.createdAt ?? detail.updatedAt)}
              </time>
              {dirty && current && <span>v{current.versionNumber} alapján</span>}
            </div>
            <h1>{title}</h1>
            {!historical && !comparing && props.onAccess && (
              <button className={styles.inlineAccess} onClick={props.onAccess} disabled={busy}>
                {detail.access?.confidentiality === "shareable"
                  ? `AI ${detail.access.ai_allowed ? "engedélyezve" : "tiltva"} · Közzététel ${detail.access.publication_allowed ? "engedélyezve" : "tiltva"}`
                  : "Privát · Hozzáférés"}
              </button>
            )}
            {historical && (
              <div className={styles.inlineNote}>
                Ez a változat csak olvasható.
                <button className={styles.textButton} onClick={() => selectVersion(currentId)}>
                  Vissza a v{current?.versionNumber} változathoz
                </button>
              </div>
            )}
            {needsCheck && activePanel !== "publish" && activePanel !== "review" && (
              <button className={styles.warning} onClick={() => setPanel("publish")}>
                Ellenőrizd a korábbi LinkedIn-időzítést →
              </button>
            )}
            {published && plan.versionId !== currentId && (
              <p className={styles.inlineNote}>
                Egy korábbi változat már megjelent. A szerkesztés a közzétett posztot nem módosítja.
              </p>
            )}
            {detail.status === "changes_requested" && !historical && (
              <p className={styles.inlineNote}>
                <strong>Kért módosítás</strong>{" "}
                {detail.feedback.filter((f) => f.versionId === currentId).at(-1)?.message}
              </p>
            )}
            {!archived && !historical && !comparing && (
              <Recovery records={recovery.others} remove={recovery.remove} restore={update}
                blocked={busy} current={dirty ? visibleBody || copy.summary : ""} />
            )}
            {conflict && !historical && !comparing && (
              <div className={styles.conflictBanner} role="status">
                <strong>Új mentett verzió érkezett. A helyi szövegedet megőriztük.</strong>
                <p>Hasonlítsd össze a két szöveget, majd válaszd ki, melyikkel folytatod.</p>
                <div className={styles.actionRow}>
                  <button className={styles.secondaryButton} onClick={discard}>
                    Mentett verzió megnyitása
                  </button>
                  <button
                    className={styles.secondaryButton}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Átnézted a legfrissebb verziót? A helyi szöveged új változatként lesz menthető. A korábbi változatok megmaradnak."
                        )
                      )
                        update({ ...copy, baseVersionId: currentId });
                    }}
                  >
                    Helyi szöveg megtartása
                  </button>
                </div>
              </div>
            )}
            {visibleBody.length > 3000 && (
              <p className={styles.conflictBanner} role="alert">
                A szöveg hosszabb 3000 karakternél. Közzététel előtt rövidítsd.
              </p>
            )}
            {dirty && detail.activeApproval && (
              <p className={styles.inlineNote}>Az új verzió mentése után ismét jóvá kell hagynod a szöveget.</p>
            )}
            {!current && (activePanel !== "sources" || canRequest) && (
              <section className={styles.brief}>
                {detail.rawInput !== title && !automaticTitle && !archived && activePanel !== "sources" && (
                  <p>{detail.rawInput}</p>
                )}
                {activePanel !== "sources" && (
                  <button className={styles.textButton} onClick={() => setPanel("sources")}>
                    <BookOpen size={16} /> Ötlet és források ({detail.sources.length})
                  </button>
                )}
                {canRequest && (
                  <button className={styles.textButton} onClick={props.onHandoff}>
                    <MessageSquareText size={16} /> Kérés előkészítése
                  </button>
                )}
              </section>
            )}
            {comparing && compareTo ? (
              <Comparison
                from={`v${compareTo.versionNumber} · ${historical ? "Kiválasztott" : dirty ? "Mentett" : "Előző"}`}
                to={
                  historical || (!dirty && !conflict)
                    ? `v${current?.versionNumber} · Legfrissebb`
                    : "Helyi munkapéldány"
                }
                before={compareTo.body}
                after={historical ? (current?.body ?? "") : copy.body}
              />
            ) : (
              <textarea
                className={styles.manuscript}
                id="post-body"
                ref={editor}
                aria-label="Poszt szövege"
                value={visibleBody}
                placeholder={archived ? "" : "Kezdj el írni, vagy illeszd be a szöveget…"}
                onChange={(e) => update({ ...copy, body: e.target.value })}
                readOnly={historical || archived || busy}
                maxLength={50000}
                spellCheck
              />
            )}
          </div>
        </div>
        <footer className={styles.editorFooter}>
          {dirty && !historical && !archived && !comparing && (
            <div className={styles.saveTools}>
              <input
                aria-label="Változás rövid leírása"
                value={copy.summary}
                onChange={(e) => update({ ...copy, summary: e.target.value })}
                placeholder="Mi változott?"
                maxLength={2000}
                disabled={busy}
              />
              {!conflict && (
                <button
                  className={styles.iconButton}
                  onClick={discard}
                  aria-label="Helyi módosítások elvetése"
                  title="Helyi módosítások elvetése"
                >
                  <X size={16} />
                </button>
              )}
              <button
                className={styles.primaryButton}
                onClick={() => void save()}
                aria-keyshortcuts="Control+s Meta+s"
                title={saveLabel + " (Ctrl S)"}
                aria-label={saveLabel}
                disabled={!canSave || busy}
              >
                Mentés<span className={styles.optional}> · {current ? `v${current.versionNumber + 1}` : "v1"}</span>
              </button>
            </div>
          )}
          <div className={styles.stats}>
            <span className={styles.saveState} role="status" aria-live="polite">
              {copyResult ||
                (historical ? (
                  `v${selected?.versionNumber} · Csak olvasható`
                ) : dirty ? (
                  stored ? (
                    "Csak ezen az eszközön"
                  ) : (
                    "Nincs helyi mentés. Ments vagy másolj bezárás előtt."
                  )
                ) : (
                  <>
                    <Check size={16} />
                    {archived ? "Archiválva" : "Mentve"}
                  </>
                ))}
            </span>
            {!comparing && (
              <span className={styles.count}>
                <span className={styles.optional}>{visibleBody.match(/\S+/gu)?.length ?? 0} szó　·　</span>
                {visibleBody.length.toLocaleString("hu")} karakter
              </span>
            )}
            {visibleBody.trim() && !comparing && (
              <button className={styles.textButton} onClick={() => setPreview(true)} aria-label="LinkedIn-előnézet" title="LinkedIn-előnézet">
                <Eye size={16} /><span className={styles.optional}>Előnézet</span>
              </button>
            )}
            {compareTo && (
              <button
                className={styles.textButton}
                aria-pressed={comparing}
                onClick={compare}
                title={comparing ? "Vissza a szöveghez" : "Összehasonlítás"}
                aria-label={comparing ? "Vissza a szöveghez" : "Összehasonlítás"}
              >
                {comparing ? (
                  <>
                    <X size={16} /> Vissza
                  </>
                ) : (
                  <>
                    <Columns2 size={16} />
                    <span className={styles.optional}>Összehasonlítás</span>
                  </>
                )}
              </button>
            )}
          </div>
        </footer>
      </main>
      {learning && canCompareStyle && <StyleReview item={detail} close={() => setLearning(false)} />}
      {preview && <PostPreview body={visibleBody} account={props.account}
        label={!historical && dirty ? "Helyi módosítás" : `v${selected?.versionNumber}`}
        close={() => setPreview(false)} />}
      {activePanel && (
        <SidePanel
          key={activePanel}
          inline={showInline}
          title={panels[activePanel]}
          onClose={() => setPanel(null)}
          error={props.error}
        >
          {activePanel === "sources" ? (
            <Sources detail={detail} busy={busy} canAdd={canAdd} onAddSource={props.onAddSource} />
          ) : activePanel === "history" ? (
            <nav className={styles.timeline} aria-label="Szövegverziók">
              {detail.versions.toReversed().map((v) => (
                <button
                  key={v.id}
                  aria-label={`v${v.versionNumber} ${v.id === currentId ? "· Aktuális" : ""}`.trim()}
                  aria-pressed={version === v.id}
                  onClick={() => selectVersion(v.id)}
                >
                  <strong>
                    v{v.versionNumber} {currentId === v.id && "· Aktuális"}
                  </strong>
                  <time dateTime={v.createdAt}>{formatTime(v.createdAt)}</time>
                  {v.changeSummary && <span>{v.changeSummary}</span>}
                  {detail.activeApproval?.versionId === v.id && <span>Jóváhagyva</span>}
                  {detail.feedback
                    .filter((f) => f.versionId === v.id)
                    .map((f) => (
                      <em key={f.id}>{f.message}</em>
                    ))}
                </button>
              ))}
              <button className={styles.textButton} onClick={() => setPanel("activity")}>
                <History size={16} /> Eseménynapló
              </button>
            </nav>
          ) : (
            props.renderPanel?.(activePanel, setPanel)
          )}
        </SidePanel>
      )}
    </>
  );
}
