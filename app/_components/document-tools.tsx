"use client";

import { ExternalLink, Plus, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ContentItemDetail } from "@/types/content";
import { Modal } from "./modal";
import styles from "@/app/workspace.module.css";

const shortDate = new Intl.DateTimeFormat("hu", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});
export const formatTime = (time: string) => shortDate.format(new Date(time));

export function SidePanel({
  title,
  children,
  onClose,
  inline,
  error
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  inline: boolean;
  error?: string | null;
}) {
  const panel = (
    <>
      <header className={styles.panelHead}>
        <h2 id="panel-title">{title}</h2>
        <button className={styles.iconButton} aria-label="Panel bezárása" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <div className={styles.panelBody}>
        {error && !inline && (
          <p className={styles.conflictBanner} role="alert">
            {error}
          </p>
        )}
        {children}
      </div>
    </>
  );
  return inline ? (
    <aside className={styles.panel} aria-labelledby="panel-title">
      {panel}
    </aside>
  ) : (
    <Modal titleId="panel-title" side onClose={onClose}>
      {panel}
    </Modal>
  );
}

type SourcesProps = {
  detail: ContentItemDetail;
  canAdd: boolean;
  busy: boolean;
  onAddSource?: (item: ContentItemDetail, url: string, note: string) => Promise<ContentItemDetail | null>;
};
export function Sources({ detail, busy, canAdd, onAddSource }: SourcesProps) {
  const [adding, setAdding] = useState(false);
  return (
    <section className={styles.sources}>
      <p className={styles.ideaText}>{detail.rawInput}</p>
      <div className={styles.sectionTitle}>
        <h3>
          Források <span>{detail.sources.length}</span>
        </h3>
        {canAdd && onAddSource && (
          <button
            className={styles.iconButton}
            title="Forrás hozzáadása"
            aria-label="Forrás hozzáadása"
            aria-expanded={adding}
            onClick={() => setAdding(!adding)}
          >
            {adding ? <X size={16} /> : <Plus size={18} />}
          </button>
        )}
      </div>
      {adding && canAdd && (
        <form
          className={styles.inspectorForm}
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            if (await onAddSource?.(detail, String(data.get("url")), String(data.get("note")))) setAdding(false);
          }}
        >
          <label>
            Forrás linkje
            <input
              name="url"
              required
              autoFocus
              inputMode="url"
              type="url"
              maxLength={2000}
              placeholder="https://…"
              disabled={busy}
            />
          </label>
          <label>
            Mit támaszt alá?
            <textarea name="note" maxLength={2000} required rows={3} disabled={busy} />
          </label>
          <button className={styles.primaryButton} disabled={busy}>
            Forrás mentése
          </button>
        </form>
      )}
      {!detail.sources.length && !adding && <p className={styles.handoffNote}>Még nincs csatolt forrás.</p>}
      <ol className={styles.sourceList}>
        {detail.sources.map((s, i) => {
          const domain = new URL(s.url).hostname.replace(/^www\./, "");
          return (
            <li key={s.id}>
              <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <a href={s.url} target="_blank" rel="noreferrer" title={s.url}>
                  {s.title || domain} <ExternalLink size={13} />
                </a>
                <small>{s.title ? domain : new URL(s.url).pathname}</small>
                {s.note && <p>{s.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// Match words, including whitespace, to preserve the exact text of both versions.
// Bound the table for very long inputs, where unchanged lines still make useful anchors.
export function diffText(before: string, after: string) {
  let a = before.split(/(\s+)/u),
    b = after.split(/(\s+)/u);
  const limit = 500_000;
  if (a.length * b.length > limit) {
    a = before.split(/(\n+)/);
    b = after.split(/(\n+)/);
  }
  if (a.length * b.length > limit)
    return { left: [{ text: before, changed: true }], right: [{ text: after, changed: true }] };
  const match = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) {
      match[i][j] = a[i] === b[j] ? 1 + match[i + 1][j + 1] : Math.max(match[i + 1][j], match[i][j + 1]);
    }
  type Run = { text: string; changed: boolean };
  const left: Run[] = [],
    right: Run[] = [];
  function append(out: Run[], text: string, changed: boolean) {
    const last = out.at(-1);
    if (last && last.changed === changed) last.text += text;
    else out.push({ text, changed });
  }
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      append(left, a[i++], false);
      append(right, b[j++], false);
    } else if (j === b.length || (i < a.length && match[i + 1][j] >= match[i][j + 1])) {
      append(left, a[i++], true);
    } else append(right, b[j++], true);
  }
  return { left, right };
}

export function Comparison({
  before,
  after,
  from,
  to
}: {
  before: string;
  after: string;
  from: string;
  to: string;
}) {
  const { left, right } = diffText(before, after);
  return (
    <section className={styles.comparison} aria-label="Verzió-összehasonlítás">
      <article>
        <h3>{from}</h3>
        <p>{left.map((run, i) => (run.changed ? <del key={i}>{run.text}</del> : run.text))}</p>
      </article>
      <article>
        <h3>{to}</h3>
        <p>{right.map((run, i) => (run.changed ? <ins key={i}>{run.text}</ins> : run.text))}</p>
      </article>
    </section>
  );
}
