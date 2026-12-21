"use client";

import {
  CalendarClock,
  Check,
  Clipboard,
  MessageSquareText,
  RotateCcw,
  Send,
  SlidersHorizontal
} from "lucide-react";
import { useRef, useState } from "react";
import { forgetOwnerCode, getContentItem } from "@/lib/contentops-api";
import { useOwnerCodeRemembered } from "@/app/_hooks/use-owner-code";
import { PublicationMarker } from "@/app/_components/status-marker";
import type { ContentItemDetail, WritingProfile } from "@/types/content";
import styles from "@/app/workspace.module.css";

export type InspectorTab = "review" | "publish" | "activity";

type Props = {
  detail: ContentItemDetail | null;
  panel: InspectorTab;
  onPanel: (panel: InspectorTab) => void;
  busy: boolean;
  reviewBlocked: boolean;
  onRequestChanges: (feedback: string) => Promise<unknown>;
  local?: boolean;
  onAcknowledge?: () => Promise<unknown>;
  onApprove: (code: string) => Promise<unknown>;
  onRevokeApproval: () => Promise<unknown>;
  onPlan: (plannedFor: string, timezone: string) => Promise<unknown>;
  onConfirmExternal: (note: string) => Promise<unknown>;
  onMarkPublished: (note?: string, postUrl?: string) => Promise<unknown>;
  onPublishNow: (postUrl?: string, note?: string) => Promise<unknown>;
  onRecordPerformance: (metrics: {
    impressions?: number;
    reactions?: number;
    comments?: number;
    reposts?: number;
    notes?: string;
  }) => Promise<unknown>;
};

function eventLabel(value: string) {
  const labels: Record<string, string> = {
    access_changed: "Hozzáférés módosítva",
    content_archived: "Archiválva",
    content_captured: "Ötlet mentve",
    source_added: "Forrás hozzáadva",
    draft_version_saved: "Új szövegváltozat",
    changes_requested: "Visszajelzés mentve",
    draft_approved: "Szöveg jóváhagyva",
    approval_revoked: "Jóváhagyás visszavonva",
    publication_planned: "Megjelenés tervezve",
    publication_confirmed: "Közzététel rögzítve",
    publication_plan_cancelled: "Terv érvénytelenítve",
    external_schedule_checked: "Időzítés ellenőrizve",
    external_schedule_confirmed: "Időzítés visszaigazolva",
    performance_snapshot_recorded: "Eredmények mentve"
  };
  return labels[value] ?? value.replaceAll("_", " ");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("hu", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function WorkflowInspector(props: Props) {
  const { panel, detail } = props;
  const plan = detail?.publicationPlan;
  const needsCheck = plan?.status === "cancelled" && plan.externalConfirmationNote;
  return (
    <div id="review">
      {needsCheck && (
        <section className={styles.conflictBanner} role="alert">
          <strong>Ellenőrizd a korábbi időzítést</strong>
          <p>
            A helyi terv már érvénytelen. A LinkedInen a bejegyzés továbbra is időzítve lehet. Ellenőrizd, és
            szükség esetén töröld ott.
          </p>
          <button
            className={styles.secondaryButton}
            disabled={props.busy || props.reviewBlocked}
            onClick={() => void props.onAcknowledge?.()}
          >
            Ellenőriztem a LinkedInen
          </button>
        </section>
      )}
      {panel === "review" && <ReviewPanel key={detail?.currentVersionId} {...props} />}
      {panel === "publish" && (
        <PublishPanel key={`${detail?.id}:${detail?.currentVersionId}:${plan?.id}`} {...props} />
      )}
      {panel === "activity" && <ActivityPanel detail={detail} />}
    </div>
  );
}

function ApprovedCopy({ detail, disabled }: { detail: ContentItemDetail; disabled: boolean }) {
  const [message, setMessage] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const current = detail.versions.at(-1);
  const approval = detail.activeApproval;
  if (
    !current ||
    !approval ||
    detail.status !== "approved" ||
    current.id !== approval.versionId ||
    current.contentHash !== approval.contentHash ||
    current.id !== detail.currentVersionId
  )
    return null;
  if (!detail.access?.publication_allowed) return <p className={styles.handoffNote}>
    A közzététel tiltva van. A ⋯ menü Hozzáférés pontjában engedélyezheted.
  </p>;
  async function copyApproved() {
    setMessage("");
    try {
      const fresh = await getContentItem(detail.id);
      const latest = fresh.versions.at(-1);
      if (
        !button.current ||
        button.current.disabled ||
        !fresh.access?.publication_allowed ||
        fresh.status !== "approved" ||
        fresh.currentVersionId !== current?.id ||
        latest?.id !== current?.id ||
        fresh.activeApproval?.versionId !== current?.id ||
        fresh.activeApproval?.contentHash !== current?.contentHash ||
        latest?.contentHash !== current?.contentHash ||
        latest?.body !== current?.body ||
        !latest
      ) {
        setMessage("A szöveg vagy a jóváhagyás megváltozott. Frissíts, majd nézd át újra.");
        return;
      }
      await navigator.clipboard.writeText(latest.body);
      setMessage(`A v${latest.versionNumber} szövege a vágólapon. A közzétételt külön rögzítsd.`);
    } catch {
      setMessage("Nem sikerült ellenőrizni vagy másolni a szöveget. Frissíts, és ellenőrizd a vágólap engedélyét.");
    }
  }
  return (
    <div className={styles.finalCopy}>
      <button ref={button} className={styles.primaryButton} disabled={disabled} onClick={() => void copyApproved()}>
        <Clipboard size={16} /> Jóváhagyott szöveg másolása
      </button>
      {message && !disabled && <p role="status">{message}</p>}
      {!disabled && (
        <a href="https://www.linkedin.com/feed/?shareActive=true" target="_blank" rel="noreferrer">
          LinkedIn megnyitása ↗
        </a>
      )}
    </div>
  );
}

function ReviewPanel(props: Props) {
  const [code, setCode] = useState("");
  const remembered = useOwnerCodeRemembered();
  const [feedback, setFeedback] = useState("");
  const current = props.detail?.versions.at(-1) ?? null;
  const canReview = Boolean(current && props.detail?.status !== "archived" && !props.reviewBlocked);
  const canApprove = Boolean(
    current && props.detail?.status === "draft" && !props.reviewBlocked && !props.detail.activeApproval
  );

  if (!props.detail) return <InspectorEmpty label="Válassz egy szöveget az átnézéshez" />;
  if (!current) return <InspectorEmpty label="Az első mentett vázlat után itt nézheted át a szöveget" />;

  return (
    <section className={styles.inspectorSection}>
      <p className={styles.reviewTitle}>{props.detail.title}</p>
      {!props.detail.activeApproval && <strong>v{current.versionNumber} · Mentett változat</strong>}
      <p className={styles.reviewText}>{current.body}</p>
      {props.reviewBlocked && (
        <p className={styles.inlineNote}>
          Jóváhagyáshoz a legfrissebb mentett verziót nyisd meg. A helyi módosításokat előbb mentsd.
        </p>
      )}
      {props.detail.activeApproval ? (
        <div className={styles.approvalStamp}>
          <Check size={20} />
          <div>
            <strong>Jóváhagyva · v{current.versionNumber}</strong>
            <span>{formatDate(props.detail.activeApproval.approvedAt)}</span>
          </div>
          <button
            className={styles.iconButton}
            title="Jóváhagyás visszavonása"
            aria-label="Jóváhagyás visszavonása"
            onClick={() => {
              if (window.confirm("Visszavonod a jóváhagyást? A hozzá tartozó helyi terv is érvényét veszti."))
                void props.onRevokeApproval();
            }}
            disabled={props.busy || props.reviewBlocked}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      ) : (
        <div className={styles.inspectorForm}>
          {props.local && canApprove && remembered && (
            <p className={styles.inlineNote}>
              A jóváhagyási kódot ez a lap megjegyezte.{" "}
              <button type="button" className={styles.textButton} disabled={props.busy} onClick={forgetOwnerCode}>
                Elfelejtés
              </button>
            </p>
          )}
          {props.local && canApprove && !remembered && (
            <label>
              Jóváhagyási kód
              <input
                type="password"
                aria-label="Jóváhagyási kód"
                autoComplete="off"
                maxLength={10}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="10 karakter"
              />
              <small>
                Nyomd meg a K billentyűt a ContentOps indítóablakában. Kézi indításnál a kód az API termináljában
                látható. Csak itt add meg.
              </small>
            </label>
          )}
          <button
            className={styles.approveButton}
            disabled={!canApprove || props.busy || Boolean(props.local && !remembered && !code.trim())}
            onClick={() => {
              void props.onApprove(code.trim());
              setCode("");
            }}
          >
            <Check size={17} /> v{current.versionNumber} jóváhagyása
          </button>
        </div>
      )}
      {props.detail.publicationPlan?.status !== "published" && (
        <ApprovedCopy detail={props.detail} disabled={props.busy || props.reviewBlocked} />
      )}
      {props.detail.activeApproval && (
        <button className={styles.secondaryButton} onClick={() => props.onPanel("publish")}>
          <CalendarClock size={16} /> Megjelenés
        </button>
      )}
      {props.detail.status === "changes_requested" && (
        <p className={styles.inlineNote}>A visszajelzés után új változatot kell menteni.</p>
      )}

      <form
        className={styles.inspectorForm}
        onSubmit={async (event) => {
          event.preventDefault();
          const result = await props.onRequestChanges(feedback);
          if (result) setFeedback("");
        }}
      >
        <label>
          <span>Mit változtatnál?</span>
          <textarea
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            rows={3}
            placeholder="Legyen rövidebb, saját példával."
            disabled={!canReview}
          />
        </label>
        <button
          className={styles.secondaryButton}
          disabled={!canReview || feedback.trim().length === 0 || props.busy}
        >
          <MessageSquareText size={16} /> Mentés és AI-kérés
        </button>
      </form>

      <div className={styles.feedbackList}>
        {props.detail.feedback.toReversed().map((item) => (
          <article key={item.id}>
            <span>
              v{props.detail?.versions.find((version) => version.id === item.versionId)?.versionNumber ?? "?"}
            </span>
            <p>{item.message}</p>
            <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
          </article>
        ))}
      </div>
    </section>
  );
}

function PostUrlField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span>A poszt linkje (nem kötelező)</span>
      <input
        type="url"
        inputMode="url"
        placeholder="https://www.linkedin.com/..."
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function PublishPanel(props: Props) {
  const [plannedFor, setPlannedFor] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [publicationNote, setPublicationNote] = useState("");
  const [postUrl, setPostUrl] = useState("");
  const [metrics, setMetrics] = useState({ impressions: "", reactions: "", comments: "", reposts: "", notes: "" });
  const detail = props.detail;
  const current = detail?.versions.at(-1) ?? null;

  if (!detail) return <InspectorEmpty label="Válassz egy szöveget a megjelenéshez" />;

  const plan = detail.publicationPlan;
  const published = plan?.status === "published";
  const blocked =
    props.busy ||
    props.reviewBlocked ||
    !detail.access?.publication_allowed ||
    !detail.activeApproval ||
    (plan?.status === "cancelled" && Boolean(plan.externalConfirmationNote));
  const cannotConfirm = blocked || plan?.versionId !== current?.id;

  return (
    <section className={styles.inspectorSection}>
      <header>
        <p className={styles.reviewTitle}>{detail.title}</p>
        <p className={styles.handoffNote}>
          A LinkedInen kézzel teheted közzé. Itt a tervet és a megjelenést rögzítheted.
        </p>
        {plan && <PublicationMarker status={plan.status} />}
      </header>

      {detail.activeApproval && !published && (
        <button className={styles.textButton} onClick={() => props.onPanel("review")}>
          Jóváhagyás részletei
        </button>
      )}
      {!published && <ApprovedCopy detail={detail} disabled={blocked} />}
      {!plan || plan.status === "cancelled" ? (
        <>
          <form
            className={styles.inspectorForm}
            onSubmit={(event) => {
              event.preventDefault();
              if (!blocked && current && plannedFor)
                void props.onPlan(
                  new Date(plannedFor).toISOString(),
                  Intl.DateTimeFormat().resolvedOptions().timeZone
                );
            }}
          >
            <label>
              <span>Tervezett időpont</span>
              <input
                type="datetime-local"
                required
                value={plannedFor}
                onChange={(event) => setPlannedFor(event.target.value)}
              />
            </label>
            <button className={styles.primaryButton} disabled={blocked || !plannedFor}>
              <CalendarClock size={16} /> Terv mentése
            </button>
          </form>
          <form
            className={styles.inspectorForm}
            onSubmit={async (event) => {
              event.preventDefault();
              if (blocked) return;
              const result = await props.onPublishNow(postUrl, publicationNote);
              if (result) {
                setPostUrl("");
                setPublicationNote("");
              }
            }}
          >
            <p className={styles.handoffNote}>Ha már közzétetted, terv nélkül is rögzítheted.</p>
            <PostUrlField value={postUrl} onChange={setPostUrl} />
            <button className={styles.approveButton} disabled={blocked}>
              <Send size={16} /> Most tettem közzé
            </button>
          </form>
        </>
      ) : (
        <div className={styles.planSummary}>
          <span>{Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
          <strong>{formatDate(plan.plannedFor)}</strong>
          <span>
            {published ? "Megjelent" : "Tervezett"} változat · v
            {detail.versions.find((v) => v.id === plan.versionId)?.versionNumber}
          </span>
        </div>
      )}

      {plan?.status === "planned" && (
        <form
          className={styles.inspectorForm}
          onSubmit={async (event) => {
            event.preventDefault();
            if (cannotConfirm || !confirmation.trim()) return;
            const result = await props.onConfirmExternal(confirmation);
            if (result) setConfirmation("");
          }}
        >
          <label>
            <span>LinkedIn-időzítés visszaigazolása</span>
            <textarea rows={3} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
          </label>
          <button className={styles.secondaryButton} disabled={!confirmation.trim() || cannotConfirm}>
            <Check size={16} /> Időzítettem a LinkedInen
          </button>
        </form>
      )}

      {(plan?.status === "scheduled_externally" || plan?.status === "planned") && (
        <form
          className={styles.inspectorForm}
          onSubmit={async (event) => {
            event.preventDefault();
            if (cannotConfirm) return;
            const result = await props.onMarkPublished(publicationNote, postUrl);
            if (result) {
              setPublicationNote("");
              setPostUrl("");
            }
          }}
        >
          <label>
            <span>Publikálási megjegyzés</span>
            <textarea
              rows={3}
              value={publicationNote}
              onChange={(event) => setPublicationNote(event.target.value)}
            />
          </label>
          <PostUrlField value={postUrl} onChange={setPostUrl} />
          <button className={styles.approveButton} disabled={cannotConfirm}>
            <Send size={16} /> Már közzétettem
          </button>
        </form>
      )}

      {published && plan && (
        <p className={styles.handoffNote}>
          Közzétéve{plan.publishedAt ? `: ${formatDate(plan.publishedAt)}` : ""}
          {plan.postUrl && (
            <>
              {" "}
              ·{" "}
              <a href={plan.postUrl} target="_blank" rel="noopener noreferrer">
                Poszt megnyitása
              </a>
            </>
          )}
        </p>
      )}

      {detail.performanceSnapshots.length > 0 && (
        <div className={styles.snapshotList}>
          <h3>Korábbi eredmények</h3>
          {detail.performanceSnapshots
            .toSorted((a, b) => b.recordedAt.localeCompare(a.recordedAt))
            .map((snapshot) => (
              <article key={snapshot.id}>
                <time dateTime={snapshot.recordedAt}>{formatDate(snapshot.recordedAt)}</time>
                <p>
                  {snapshot.impressions ?? "–"} megjelenés · {snapshot.reactions ?? "–"} reakció ·{" "}
                  {snapshot.comments ?? "–"} hozzászólás · {snapshot.reposts ?? "–"} megosztás
                </p>
                {snapshot.notes && <p>{snapshot.notes}</p>}
              </article>
            ))}
        </div>
      )}
      {published && (
        <form
          className={styles.metricsGrid}
          onSubmit={async (event) => {
            event.preventDefault();
            const number = (value: string) => (value === "" ? undefined : Number(value));
            const result = await props.onRecordPerformance({
              impressions: number(metrics.impressions),
              reactions: number(metrics.reactions),
              comments: number(metrics.comments),
              reposts: number(metrics.reposts),
              notes: metrics.notes
            });
            if (result) setMetrics({ impressions: "", reactions: "", comments: "", reposts: "", notes: "" });
          }}
        >
          {(["impressions", "reactions", "comments", "reposts"] as const).map((metric) => (
            <label key={metric}>
              <span>
                {
                  {
                    impressions: "Megjelenések",
                    reactions: "Reakciók",
                    comments: "Hozzászólások",
                    reposts: "Megosztások"
                  }[metric]
                }
              </span>
              <input
                type="number"
                min="0"
                value={metrics[metric]}
                onChange={(event) =>
                  setMetrics((currentMetrics) => ({ ...currentMetrics, [metric]: event.target.value }))
                }
              />
            </label>
          ))}
          <label className={styles.metricsNotes}>
            <span>Megfigyelés</span>
            <textarea
              rows={3}
              value={metrics.notes}
              onChange={(event) => setMetrics((value) => ({ ...value, notes: event.target.value }))}
            />
          </label>
          <button className={styles.secondaryButton} disabled={props.busy}>
            Eredmények mentése
          </button>
        </form>
      )}
    </section>
  );
}

export function VoicePanel(props: {
  profile: WritingProfile | null;
  busy: boolean;
  onSaveProfile: (style: string, audience: string, language: string) => Promise<void>;
}) {
  const [style, setStyle] = useState(props.profile?.styleInstructions ?? "");
  const [audience, setAudience] = useState(props.profile?.targetAudience ?? "");
  const [language, setLanguage] = useState(props.profile?.language ?? "en");
  const [proposal, setProposal] = useState("");

  return (
    <section className={styles.inspectorSection}>
      <h3>Írási stílus</h3>
      <form
        className={styles.inspectorForm}
        onSubmit={(event) => {
          event.preventDefault();
          void props.onSaveProfile(style, audience, language);
        }}
      >
        <label>
          <span>Stílus és kerülendő fordulatok</span>
          <textarea rows={4} value={style} onChange={(event) => setStyle(event.target.value)} />
        </label>
        <label>
          <span>Közönség</span>
          <input value={audience} onChange={(event) => setAudience(event.target.value)} />
        </label>
        <label>
          <span>Nyelv</span>
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="hu">Magyar</option>
            <option value="en">Angol</option>
          </select>
        </label>
        <details className={styles.disclosure}>
          <summary>Új stílusjavaslat átnézése</summary>
          <label>Egy javasolt szabály
            <textarea rows={3} value={proposal} maxLength={500} disabled={props.busy}
              onChange={e => setProposal(e.target.value)} />
          </label>
          <p className={styles.handoffNote}>Csak visszatérő, saját döntést fogadj el. A hozzáadott sor a profil mentésekor lép életbe.</p>
          <button type="button" className={styles.secondaryButton} disabled={!proposal.trim() || props.busy}
            onClick={() => {
              setStyle([style.trim(), proposal.trim()].filter(Boolean).join("\n"));
              setProposal("");
            }}>Jóváhagyom és hozzáadom</button>
        </details>
        <button className={styles.primaryButton} disabled={!style.trim() || props.busy}>
          <SlidersHorizontal size={16} /> Profil mentése
        </button>
      </form>
    </section>
  );
}

function ActivityPanel({ detail }: { detail: ContentItemDetail | null }) {
  if (!detail) return <InspectorEmpty label="Válassz egy szöveget az előzményekhez" />;
  return (
    <section className={styles.inspectorSection}>
      <ol className={styles.activityList}>
        {detail.events
          .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((event) => (
            <li key={event.id}>
              <span aria-hidden="true" />
              <div>
                <strong>{eventLabel(event.eventType)}</strong>
                <time dateTime={event.createdAt}>{formatDate(event.createdAt)}</time>
              </div>
            </li>
          ))}
      </ol>
    </section>
  );
}

function InspectorEmpty({ label }: { label: string }) {
  return <div className={styles.inspectorEmpty}>{label}</div>;
}
