"use client";

import { Download, LogOut, RefreshCw, UserRound, X } from "lucide-react";
import { AccessDialog } from "./access-dialog";
import { Notebook } from "./notebook";
import { forgetItem } from "../_hooks/use-working-copies";
import { BackupStatus } from "./backup-status";
import { AuthorMemoryDialog } from "@/app/_components/author-memory";
import { useRouter } from "next/navigation";
import { useCallback, useState, useEffect } from "react";
import { CaptureDialog } from "@/app/_components/capture-dialog";
import { ContentQueue } from "@/app/_components/content-queue";
import { DraftEditor, type ReviewState } from "@/app/_components/draft-editor";
import { HostHandoff } from "@/app/_components/host-handoff";
import { Modal } from "./modal";
import { WorkflowInspector, VoicePanel } from "@/app/_components/workflow-inspector";
import { useContentOpsWorkspace } from "@/app/_hooks/use-contentops-workspace";
import * as api from "@/lib/contentops-api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ContentItemDetail } from "@/types/content";
import styles from "@/app/workspace.module.css";

type Props = { accountLabel?: string; authEnabled?: boolean };

export function ContentOpsWorkspace({ accountLabel = "Local workspace", authEnabled = false }: Props) {
  const router = useRouter();
  const workspace = useContentOpsWorkspace(accountLabel);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [handoff, setHandoff] = useState<{ item: ContentItemDetail; revision: boolean } | null>(null);
  const [notebook, setNotebook] = useState<"new" | "list" | null>(null);
  const [permission, setPermission] = useState<{ item: ContentItemDetail; ai: boolean } | null>(null);
  const [settings, setSettings] = useState(false);
  const [focus, setFocus] = useState(false);
  const [mobileView, setMobileView] = useState<"list" | "document">("document");
  const [prefill, setPrefill] = useState("");
  const capture = () => {
    setPrefill("");
    setCaptureOpen(true);
  };
  useEffect(() => {
    if (new URLSearchParams(location.search).get("note") === "1") {
      const open = requestAnimationFrame(() => setNotebook("new"));
      return () => cancelAnimationFrame(open);
    }
    if (new URLSearchParams(location.search).get("capture") === "1") {
      const open = requestAnimationFrame(() => setCaptureOpen(true));
      return () => cancelAnimationFrame(open);
    }
  }, []);
  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if (event.isComposing || document.querySelector("dialog[open]")) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setFocus(false);
        setMobileView("list");
        requestAnimationFrame(() => (document.getElementById("find-post") as HTMLInputElement | null)?.select());
      }
      if (event.altKey && !event.ctrlKey && event.key.toLowerCase() === "n") {
        event.preventDefault();
        capture();
      }
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, []);
  const [review, setReview] = useState<ReviewState | null>(null);
  const onReviewState = useCallback(
    (state: ReviewState) =>
      setReview((previous) => (JSON.stringify(previous) === JSON.stringify(state) ? previous : state)),
    []
  );
  const current = workspace.detail?.versions.at(-1) ?? null;
  const plan = workspace.detail?.publicationPlan ?? null;
  const busy = Boolean(workspace.busy) || workspace.loading;
  const reviewBlocked =
    !workspace.connected ||
    !review ||
    review.itemId !== workspace.detail?.id ||
    review.currentVersionId !== workspace.detail?.currentVersionId ||
    !review.canReview;

  async function downloadExport() {
    if (!window.confirm("A posztok, a profil és a privát ötletek titkosítatlan JSON-fájlba kerülnek. A jegyzeteket a Tudástárban külön mentheted. Folytatod?")) return;
    try {
      const response = await fetch("/api/workflow/content-items/export", { cache: "no-store" });
      if (!response.ok) throw new Error("Export failed");
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `contentops-confidential-export-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      workspace.showNotice("Az export nem sikerült. Próbáld újra.");
    }
  }
  const withDetail = (action: (id: string) => Promise<ContentItemDetail | null>) =>
    workspace.detail ? action(workspace.detail.id) : Promise.resolve(null);
  function openHandoff(item: ContentItemDetail, revision = false) {
    if (!item.access?.ai_allowed) setPermission({ item, ai: true });
    else setHandoff({ item, revision });
  }

  useEffect(() => {
    function removed(e: StorageEvent) {
      if (e.key !== "contentops:erased" || !e.newValue) return;
      const id = e.newValue;
      forgetItem(accountLabel, id);
      api.clearPendingWrites(id);
      if (id === workspace.detail?.id) window.location.reload();
    }
    window.addEventListener("storage", removed);
    return () => window.removeEventListener("storage", removed);
  }, [workspace.detail?.id, accountLabel]);

  return (
    <div className={styles.workspace} data-focus={focus && !!workspace.detail} data-mobile-view={mobileView}>
      <a className={styles.skip} href="#post-body">
        Ugrás a szöveghez
      </a>
      {!workspace.connected && !workspace.loading && (
        <div role="status" className={styles.offline}>
          Nincs kapcsolat. Az adatok elavulhattak.{" "}
          <button onClick={() => void workspace.refresh()}>Újrapróbálás</button>
        </div>
      )}
      <div className={styles.workspaceGrid}>
        <ContentQueue
          account={accountLabel}
          items={workspace.items}
          selectedId={workspace.detail?.id ?? null}
          dirty={Boolean(review?.dirty && review?.itemId === workspace.detail?.id)}
          filter={workspace.filter}
          onSearch={workspace.search}
          query={workspace.query}
          offset={workspace.offset}
          hasMore={workspace.hasMore}
          loading={workspace.loading}
          onSettings={() => setSettings(true)}
          onNotebook={() => setNotebook("list")}
          onFilterChange={workspace.setFilter}
          onSelect={(id) => {
            if (busy) return;
            setMobileView("document");
            if (id !== workspace.detail?.id) void workspace.selectItem(id);
          }}
          onCapture={capture}
        />
        <DraftEditor
          account={accountLabel}
          detail={workspace.detail}
          busy={busy}
          onReviewState={onReviewState}
          focus={focus}
          onFocus={setFocus}
          loading={workspace.loading}
          error={workspace.error}
          onBack={() => {
            setMobileView("list");
            setFocus(false);
          }}
          onCapture={capture}
          onReuse={(idea) => {
            setPrefill(idea);
            setCaptureOpen(true);
          }}
          onRefresh={workspace.refresh}
          onSettings={() => setSettings(true)}
          onAccess={() => workspace.detail && setPermission({ item: workspace.detail, ai: false })}
          onHandoff={() => {
            if (workspace.detail) openHandoff(workspace.detail, Boolean(current));
          }}
          onAddSource={(item, url, note) =>
            workspace.mutate("Forrás hozzáadva", () => api.addSource(item, url, note))
          }
          onSaveVersion={(body, summary, expected) =>
            withDetail((id) =>
              workspace.mutate("Szöveg elmentve", () => api.saveDraftVersion(id, body, summary, expected))
            )
          }
          onArchive={() =>
            withDetail((id) => workspace.mutate("Ötlet archiválva", () => api.archiveContentItem(id)))
          }
          renderPanel={(panel, open) => (
            <WorkflowInspector
              panel={panel}
              onPanel={open}
              local={!authEnabled}
              detail={workspace.detail}
              busy={busy}
              reviewBlocked={reviewBlocked}
              onRequestChanges={async (feedback) => {
                if (!current || reviewBlocked) return null;
                const result = await withDetail((id) =>
                  workspace.mutate("Visszajelzés elmentve", () => api.requestChanges(id, current.id, feedback))
                );
                if (result) openHandoff(result, true);
                return result;
              }}
              onApprove={(code) =>
                current && !reviewBlocked
                  ? withDetail((id) =>
                      workspace.mutate("Szöveg jóváhagyva", () =>
                        api.approveDraft(id, current.id, current.contentHash, code)
                      )
                    )
                  : Promise.resolve(null)
              }
              onRevokeApproval={() =>
                withDetail((id) => workspace.mutate("Jóváhagyás visszavonva", () => api.revokeApproval(id)))
              }
              onPlan={(plannedFor, timezone) =>
                current && !reviewBlocked
                  ? withDetail((id) =>
                      workspace.mutate("Megjelenés tervezve", () =>
                        api.setPublicationPlan(id, current.id, plannedFor, timezone)
                      )
                    )
                  : Promise.resolve(null)
              }
              onAcknowledge={() =>
                plan && !reviewBlocked
                  ? withDetail((id) =>
                      workspace.mutate("Ellenőrzés rögzítve", () => api.acknowledgeSchedule(id, plan.id))
                    )
                  : Promise.resolve(null)
              }
              onConfirmExternal={(note) =>
                plan && !reviewBlocked
                  ? withDetail((id) =>
                      workspace.mutate("Időzítés visszaigazolva", () =>
                        api.confirmExternalSchedule(id, plan.id, plan.versionId, note)
                      )
                    )
                  : Promise.resolve(null)
              }
              onMarkPublished={(note, postUrl) =>
                plan && !reviewBlocked
                  ? withDetail((id) =>
                      workspace.mutate("Publikálás visszaigazolva", () =>
                        api.markPublished(id, plan.id, plan.versionId, note, postUrl)
                      )
                    )
                  : Promise.resolve(null)
              }
              onPublishNow={(postUrl, note) =>
                current && !reviewBlocked
                  ? withDetail((id) =>
                      workspace.mutate("Közzététel rögzítve", () =>
                        api.recordDirectPublication(
                          id,
                          current.id,
                          Intl.DateTimeFormat().resolvedOptions().timeZone,
                          postUrl,
                          note
                        )
                      )
                    )
                  : Promise.resolve(null)
              }
              onRecordPerformance={(metrics) =>
                withDetail((id) =>
                  workspace.mutate("Eredmények elmentve", () => api.recordPerformance(id, metrics))
                )
              }
            />
          )}
        />
      </div>
      {settings && (
        <Modal titleId="settings-title" onClose={() => setSettings(false)}>
          <header className={styles.dialogHeader}>
            <h2 id="settings-title">Beállítások</h2>
            <button className={styles.iconButton} aria-label="Bezárás" onClick={() => setSettings(false)}>
              <X size={19} />
            </button>
          </header>
          <div className={styles.captureForm}>
            <div className={styles.actionRow}>
              <button className={styles.secondaryButton} onClick={() => setMemoryOpen(true)}>
                <UserRound size={16} /> Profil és korábbi posztok
              </button>
              <button className={styles.textButton} onClick={() => void downloadExport()}>
                <Download size={16} /> Posztok és profil mentése
              </button>
              <button className={styles.textButton} disabled={busy} onClick={() => void workspace.refresh()}>
                <RefreshCw size={16} /> Frissítés
              </button>
            </div>
            <BackupStatus />
            <VoicePanel
              key={workspace.profile?.updatedAt}
              busy={busy}
              profile={workspace.profile}
              onSaveProfile={workspace.saveProfile}
            />
            {(workspace.error || workspace.notice) && <p role="status">{workspace.error || workspace.notice}</p>}
            <p className={styles.handoffNote}>
              {authEnabled ? accountLabel : "Helyi munkatér"} · Ctrl K keresés · Alt N új ötlet · Ctrl S verzió
              mentése · Alt F fókusz
            </p>
            {authEnabled && (
              <button
                className={styles.textButton}
                onClick={async () => {
                  await createSupabaseBrowserClient().auth.signOut();
                  router.replace("/login");
                  router.refresh();
                }}
              >
                <LogOut size={17} /> Kijelentkezés
              </button>
            )}
          </div>
        </Modal>
      )}
      {workspace.error && (
        <div className={styles.errorToast} role="alert">
          {workspace.error}
        </div>
      )}
      {workspace.notice && !workspace.error && (
        <div className={styles.noticeToast} role="status">
          {workspace.notice}
        </div>
      )}
      {captureOpen && (
        <CaptureDialog
          prefill={prefill}
          account={accountLabel}
          busy={Boolean(workspace.busy)}
          error={workspace.error}
          onClose={() => setCaptureOpen(false)}
          onCaptureIdea={workspace.captureIdea}
          onCaptureResearch={workspace.captureResearch}
          onSaved={(item, requested) => {
            setCaptureOpen(false);
            setMobileView("document");
            if (requested) openHandoff(item);
          }}
        />
      )}
      {notebook && <Notebook initial={notebook} local={!authEnabled} close={() => setNotebook(null)} />}
      {permission && <AccessDialog item={permission.item} local={!authEnabled} shareForAI={permission.ai}
        close={() => setPermission(null)}
        saved={async () => {
          const updated = await api.getContentItem(permission.item.id);
          setPermission(null);
          void workspace.refresh();
          if (permission.ai && updated.access.ai_allowed) openHandoff(updated);
        }}
        erased={() => {
          api.clearPendingWrites(permission.item.id);
          let cleared = forgetItem(accountLabel, permission.item.id);
          try {
            localStorage.setItem("contentops:erased", permission.item.id);
            localStorage.removeItem("contentops:erased");
          } catch { cleared = false; }
          if (!cleared) window.alert("A szerverről törölve. Ellenőrizd a böngésző helyi adatait is.");
          window.location.replace(location.pathname);
        }}
      />}
      {handoff && <HostHandoff {...handoff} profile={workspace.profile} onClose={() => setHandoff(null)} />}
      {memoryOpen && <AuthorMemoryDialog onClose={() => setMemoryOpen(false)} />}
    </div>
  );
}
