"use client";

import { Archive, BookOpen, ChevronDown, Inbox, Moon, Plus, Search, Settings2, Sun } from "lucide-react";
import { useEffect, useRef } from "react";
import { Mark } from "./wordmark";
import { PublicationMarker, StatusMarker } from "./status-marker";
import type { QueueFilter } from "@/app/_hooks/use-contentops-workspace";
import type { ContentItemSummary } from "@/types/content";
import { draftKeys } from "../_hooks/use-working-copies";
import { workspaceKey } from "@/lib/workspace-drafts";
import styles from "@/app/workspace.module.css";

type Props = {
  account: string;
  items: ContentItemSummary[];
  selectedId: string | null;
  filter: QueueFilter;
  query: string;
  offset: number;
  hasMore: boolean;
  onSearch: (q: string, start?: number, immediate?: boolean) => void;
  loading: boolean;
  dirty: boolean;
  onFilterChange: (filter: QueueFilter) => void;
  onSelect: (id: string) => void;
  onCapture: () => void;
  onSettings: () => void;
  onNotebook?: () => void;
};

const filters = {
  active: "Összes bejegyzés",
  captured: "Ötletek",
  draft: "Vázlatok",
  changes_requested: "Javítandók",
  approved: "Jóváhagyottak",
  published: "Megjelent posztok",
  archived: "Archívum"
};
const date = new Intl.DateTimeFormat("hu", { month: "short", day: "numeric" });

function toggleTheme() {
  const page = document.documentElement;
  const dark = getComputedStyle(page).colorScheme === "dark";
  page.dataset.theme = dark ? "light" : "dark";
  try {
    localStorage.setItem("contentops:theme", page.dataset.theme);
  } catch {
    /* Session only */
  }
}

export function ContentQueue(props: Props) {
  const { query, onSearch: setQuery, filter: currentFilter, items: visible } = props;
  const localDrafts = draftKeys(props.account);
  const list = useRef<HTMLDivElement>(null);
  const pending = useRef<"select" | "focus" | null>(null);
  useEffect(() => {
    if (props.loading || !pending.current) return;
    const target = pending.current;
    pending.current = null;
    if (document.activeElement?.id !== "find-post" || !visible.length) return;
    if (target === "select") props.onSelect(visible[0].id);
    else list.current?.querySelector("button")?.focus();
  }, [props, visible]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [props.offset, currentFilter, query]);

  return (
    <aside className={styles.queue} aria-label="Bejegyzések">
      <div className={styles.brand}>
        <Mark />
        <strong>ContentOps</strong>
      </div>
      <div className={styles.find}>
        <button
          className={styles.newButton}
          onClick={props.onCapture}
          aria-keyshortcuts="Alt+N"
          aria-label="Új ötlet"
        >
          <Plus size={18} /> Új ötlet <kbd aria-hidden="true" />
        </button>
        <button className={styles.textButton} onClick={props.onNotebook}>
          <BookOpen size={17} /> Tudástár
        </button>
        <label className={styles.searchField}>
          <Search size={16} />
          <span className={styles.srOnly}>Keresés a bejegyzésekben</span>
          <input
            id="find-post"
            type="search"
            value={query}
            maxLength={160}
            onChange={(e) => { pending.current = null; setQuery(e.target.value); }}
            aria-keyshortcuts="Control+k Meta+k"
            placeholder="Keresés a bejegyzésekben"
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (props.loading && (e.key === "Enter" || e.key === "ArrowDown")) {
                e.preventDefault();
                pending.current = e.key === "Enter" ? "select" : "focus";
                return;
              }
              if (e.key === "Enter" && visible.length) props.onSelect(visible[0].id);
              if (e.key === "ArrowDown") {
                e.preventDefault();
                list.current?.querySelector("button")?.focus();
              }
            }}
          />
          {!query && <kbd aria-hidden="true">Ctrl K</kbd>}
        </label>
        <label className={styles.filter}>
          <span className={styles.srOnly}>Szűrés állapot szerint</span>
          <select
            value={currentFilter}
            onChange={(e) => {
              const value = e.target.value as keyof typeof filters;
              props.onFilterChange(value);
            }}
          >
            {Object.entries(filters).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
          <span>{props.loading ? "…" : visible.length && (props.offset || props.hasMore) ? `${props.offset + 1}–${props.offset + visible.length}` : visible.length}</span>
        </label>
      </div>
      <div
        className={styles.queueList}
        ref={list}
        aria-busy={props.loading}
        onKeyDown={(e) => {
          if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
          e.preventDefault();
          const el = e.target as HTMLElement;
          const next = e.key === "ArrowDown" ? el.nextElementSibling : el.previousElementSibling;
          if (next instanceof HTMLButtonElement) next.focus();
          else if (e.key === "ArrowUp") document.getElementById("find-post")?.focus();
        }}
      >
        {!visible.length ? (
          <div className={styles.queueEmpty}>
            {props.loading ? (
              <span className={styles.loadingBar}>Betöltés…</span>
            ) : (
              <>
                {props.filter === "archived" ? <Archive size={23} /> : <Inbox size={23} />}
                <p>{query ? "Nincs találat." : "Itt még nincs bejegyzés."}</p>
                {query && (
                  <button className={styles.textButton} onClick={() => setQuery("")}>
                    Keresés törlése
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          visible.map((item) => {
            const active = item.id === props.selectedId;
            const local = active
              ? props.dirty
              : localDrafts.has(workspaceKey(props.account, `draft:${item.id}`));
            return (
              <button
                key={item.id}
                aria-current={active ? "true" : undefined}
                className={styles.queueItem}
                onClick={() => props.onSelect(item.id)}
                title={item.title}
              >
                <strong>{item.title}</strong>
                <span>
                  {local ? (
                    <span className={styles.statusMarker} data-status="local">
                      <span />
                      Helyi módosítás
                    </span>
                  ) : item.publishedVersionId &&
                    item.currentVersionId === item.publishedVersionId &&
                    item.status !== "archived" ? (
                    <PublicationMarker status="published" />
                  ) : (
                    <StatusMarker status={item.status} />
                  )}
                  <time dateTime={item.updatedAt}>{date.format(new Date(item.updatedAt))}</time>
                </span>
              </button>
            );
          })
        )}
      </div>
      {(props.offset > 0 || props.hasMore) && (
        <div className={styles.pages}>
          <button className={styles.textButton} disabled={!props.offset || props.loading}
            onClick={() => setQuery(query, Math.max(0, props.offset - 100), true)}>← Előző</button>
          <button className={styles.textButton} disabled={!props.hasMore || props.loading}
            onClick={() => setQuery(query, props.offset + 100, true)}>Következő →</button>
        </div>
      )}
      <footer className={styles.queueBottom}>
        <button className={styles.textButton} onClick={props.onSettings}>
          <Settings2 size={17} /> Beállítások
        </button>
        <button
          className={styles.iconButton}
          onClick={toggleTheme}
          title="Világos vagy sötét téma"
          aria-label="Téma váltása"
        >
          <Sun className={styles.sun} size={18} />
          <Moon className={styles.moon} size={18} />
        </button>
      </footer>
    </aside>
  );
}
