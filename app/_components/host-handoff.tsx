"use client";

import { Check, Clipboard, ExternalLink, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Modal } from "@/app/_components/modal";
import type { AuthorMemory, ContentItemDetail, WritingProfile } from "@/types/content";
import { getAuthorMemory, getContentItem } from "@/lib/contentops-api";
import { buildBrief, defaultFields, fieldLabels, profileFields, type BriefOptions } from "@/lib/workspace-drafts";
import styles from "@/app/workspace.module.css";

export function HostHandoff({
  item,
  profile,
  onClose
}: {
  item: ContentItemDetail;
  profile: WritingProfile | null;
  revision?: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const [connected, setConnected] = useState(false);
  const [angles, setAngles] = useState(false);
  const [count, setCount] = useState(3);
  const [memory, setMemory] = useState<AuthorMemory | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [selection, setSelection] = useState({ fields: defaultFields, sample: -1, sources: true, feedback: true });
  const [edits, setEdits] = useState<Record<string, string>>({});
  const key = `${connected}-${angles ? count : 0}`;
  const options = { ...selection, connected, angles, count };
  const prompt = edits[key] ?? buildBrief(item, profile, memory, options);
  const allowed = memory?.mcp_fields ?? defaultFields;
  const enabled = selection.fields.filter(f => !connected || allowed.includes(f));
  const values = { ...memory, style: profile?.styleInstructions, audience: profile?.targetAudience };
  useEffect(() => {
    let active = true;
    getAuthorMemory().then(m => { if (active) setMemory(m); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  function change(patch: Partial<Omit<BriefOptions, "connected" | "angles">>) {
    if (Object.keys(edits).length && !window.confirm(
      "Az adatválasztás újraépíti a kéréseket. A kézzel módosított kérések elvesznek. Folytatod?"
    )) return;
    setEdits({});
    setSelection({ ...selection, ...patch });
    reset();
  }
  const reset = () => {
    setCopied(false);
    setError(false);
  };
  return (
    <Modal titleId="handoff-title" onClose={onClose}>
      <header className={styles.dialogHeader}>
        <h2 id="handoff-title">Kérés előkészítése</h2>
        <button className={styles.iconButton} aria-label="Bezárás" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <div className={styles.captureForm}>
        <strong>
          {item.title}
          {item.versions.length > 0 && ` · v${item.versions.at(-1)?.versionNumber}`}
        </strong>
        <div className={styles.modePicker}>
          <button
            aria-pressed={!connected}
            onClick={() => {
              setConnected(false);
              reset();
            }}
          >
            ChatGPT / Claude
          </button>
          <button
            aria-pressed={connected}
            onClick={() => {
              setConnected(true);
              reset();
            }}
          >
            MCP-kapcsolat
          </button>
        </div>
        <p className={styles.handoffNote}>
          {connected
            ? "A kérés egy már csatlakoztatott kliensnek szól. A tartós hozzáférést a profilban szabályozhatod."
            : "Töröld a privát részleteket, majd másold a kérést a beszélgetésbe. A választ illeszd vissza a szerkesztőbe."}
        </p>
        <label className={styles.memoryToggle}>
          <input
            type="checkbox"
            checked={angles}
            onChange={(e) => {
              setAngles(e.target.checked);
              reset();
            }}
          />{" "}
          Előbb nézőpontokat kérek
        </label>
        {angles && <label>Nézőpontok száma
          <select value={count} onChange={event => { setCount(Number(event.target.value)); reset(); }}>
            <option value="3">Három</option>
            <option value="2">Kettő</option>
          </select>
        </label>}
        <details className={styles.disclosure} onToggle={event => setExpanded(event.currentTarget.open)}>
          <summary>Mit adok át? · {profile?.language === "hu" ? "Magyar" : "Angol"} poszt</summary>
          {expanded && <>
            <p className={styles.handoffNote}>Az eredeti ötlet és a legutóbbi mentett szöveg a feladat része.
              {connected && " A jelölések a kérést szűkítik. Az MCP külön hívással más bejegyzéseket is olvashat."}</p>
            {failed && <p role="alert">A profil nem érhető el. Ellenőrizd a kérést másolás előtt.</p>}
            {profileFields.map(f => {
              if (f === "examples" || !values[f]) return null;
              const locked = connected && !allowed.includes(f);
              return <div key={f}>
                <label className={styles.memoryToggle}>
                  <input type="checkbox" checked={enabled.includes(f)} disabled={locked}
                    onChange={e => change({ fields: e.target.checked ? [...selection.fields, f] : selection.fields.filter(k => k !== f) })} />
                  {fieldLabels[f]}{locked && " · az MCP-ben tiltva"}
                </label>
                {enabled.includes(f) && <p className={styles.contextText}>{values[f]}</p>}
              </div>;
            })}
            {Boolean(item.sources.length) && <label className={styles.memoryToggle}>
              <input type="checkbox" checked={selection.sources} onChange={e => change({ sources: e.target.checked })} />
              Források és jegyzetek ({item.sources.length})
            </label>}
            {item.feedback.some(f => f.versionId === item.currentVersionId) && <label className={styles.memoryToggle}>
              <input type="checkbox" checked={selection.feedback} onChange={e => change({ feedback: e.target.checked })} />
              Az aktuális verzió visszajelzései
            </label>}
            {memory?.past_posts.some(p => p.use_as_example) && (!connected || allowed.includes("examples")) &&
              <label>Írásminta a kérés szövegében
                <select value={selection.sample} onChange={e => change({ sample: Number(e.target.value),
                  fields: [...selection.fields.filter(f => f !== "examples"), "examples"] })}>
                  <option value="-1">Minta nélkül</option>
                  {memory.past_posts.map((p, i) => p.use_as_example && <option key={i} value={i}>{p.title}</option>)}
                </select>
              </label>}
            {connected && <p className={styles.handoffNote}>Az MCP az aktuálisan mentett adatokat olvassa. Ellenőrizd a hívás paramétereit a kliensben.</p>}
          </>}
        </details>
        {edits[key] !== undefined && <span className={styles.handoffNote}>Kézzel szerkesztett kérés. A ténylegesen átadott szöveget alább látod.</span>}
        <textarea
          className={styles.promptText}
          aria-label="AI-asszisztensnek átadható kérés"
          value={prompt}
          onChange={(event) => {
            setEdits({ ...edits, [key]: event.target.value });
            reset();
          }}
          rows={9}
        />
        {error && <p role="alert">A hozzáférés vagy a verzió nem ellenőrizhető. Nyisd meg újra a kérést.</p>}
        <div className={styles.actionRow}>
          <button
            className={styles.primaryButton}
            disabled={!prompt.trim()}
            onClick={async () => {
              try {
                const latest = await getContentItem(item.id);
                if (!latest.access?.ai_allowed || latest.updatedAt !== item.updatedAt) {
                  setError(true);
                  return;
                }
                await navigator.clipboard.writeText(prompt);
                setCopied(true);
                setError(false);
              } catch {
                setError(true);
              }
            }}
          >
            {copied ? <Check size={16} /> : <Clipboard size={16} />}
            {copied ? "Kérés másolva" : "Kérés másolása"}
          </button>
          <a className={styles.secondaryButton} href="https://claude.ai/new" target="_blank" rel="noreferrer">
            Claude <ExternalLink size={14} />
          </a>
          <a className={styles.secondaryButton} href="https://chatgpt.com/" target="_blank" rel="noreferrer">
            ChatGPT <ExternalLink size={14} />
          </a>
        </div>
        <p className={styles.handoffNote}>
          Semmit sem küldünk el automatikusan. A kérés módosításai bezáráskor elvesznek.
        </p>
      </div>
    </Modal>
  );
}
