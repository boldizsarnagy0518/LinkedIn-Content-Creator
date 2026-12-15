"use client";

import { Archive, ChevronDown, Inbox, Moon, Plus, Search, Settings2, Sun } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Mark } from "./wordmark";
import { PublicationMarker, StatusMarker } from "./status-marker";
import type { QueueFilter } from "@/app/_hooks/use-contentops-workspace";
import type { ContentItemSummary } from "@/types/content";
import { isWorkingCopy, readLocal, workspaceKey } from "@/lib/workspace-drafts";
import styles from "@/app/workspace.module.css";

type Props = {
  account: string;
  items: ContentItemSummary[];
  selectedId: string | null;
  filter: QueueFilter;
  loading: boolean;
  dirty: boolean;
  onFilterChange: (filter: QueueFilter) => void;
  onSelect: (id: string) => void;
  onCapture: () => void;
  onSettings: () => void;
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
const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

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
  const [query, setQuery] = useState("");
  const [published, setPublished] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const currentFilter = published && props.filter === "approved" ? "published" : props.filter;
  const visible = useMemo(() => {
    const needle = normalize(query.trim());
    return props.items.filter((item) => {
      if (
        currentFilter !== "active" &&
        (currentFilter === "published"
          ? !item.publishedVersionId
          : item.status !== currentFilter ||
            (currentFilter === "approved" && item.publishedVersionId === item.currentVersionId))
      )
        return false;
      return !needle || normalize(item.title).includes(needle);
    });
  }, [props.items, currentFilter, query]);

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
        <label className={styles.searchField}>
          <Search size={16} />
          <span className={styles.srOnly}>Keresés a címekben</span>
          <input
            id="find-post"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-keyshortcuts="Control+k Meta+k"
            placeholder="Keresés a címekben"
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter" && visible.length) props.onSelect(visible[0].id);
              if (e.key === "ArrowDown") {
                e.preventDefault();
                list.current?.querySelector("button")?.focus();
              }
            }}
          />
          {!query && <kbd>Ctrl K</kbd>}
        </label>
        <label className={styles.filter}>
          <span className={styles.srOnly}>Szűrés állapot szerint</span>
          <select
            value={currentFilter}
            onChange={(e) => {
              const value = e.target.value as keyof typeof filters;
              setPublished(value === "published");
              props.onFilterChange(value === "published" ? "approved" : value);
            }}
          >
            {Object.entries(filters).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
          <span>{props.items.length === 100 ? "100 legutóbbi" : visible.length}</span>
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
                <p>{query ? "Nincs ilyen cím." : "Itt még nincs bejegyzés."}</p>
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
              : Boolean(readLocal(workspaceKey(props.account, `draft:${item.id}`), isWorkingCopy));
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
