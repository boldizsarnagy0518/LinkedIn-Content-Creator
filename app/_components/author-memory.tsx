"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "@/app/_components/modal";
import { getAuthorMemory, saveAuthorMemory } from "@/lib/contentops-api";
import { fieldLabels, defaultFields, profileFields } from "@/lib/workspace-drafts";
import type { AuthorMemory } from "@/types/content";
import styles from "@/app/workspace.module.css";

export function AuthorMemoryDialog({ onClose }: { onClose: () => void }) {
  const [memory, setMemory] = useState<AuthorMemory | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const submitting = useRef(false);
  useEffect(() => {
    let active = true;
    getAuthorMemory().then((value) => { if (active) setMemory(value); })
      .catch(() => { if (active) setError("A profil betöltése nem sikerült. Zárd be és nyisd meg újra."); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    function warn(event: BeforeUnloadEvent) { if (dirty) event.preventDefault(); }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function close() {
    if (!busy && (!dirty || window.confirm("A nem mentett profilmódosítások elvesznek. Bezárod?"))) onClose();
  }
  function update(value: AuthorMemory) { setMemory(value); setDirty(true); setSaved(false); }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!memory || submitting.current) return;
    submitting.current = true; setBusy(true); setError(null);
    try { setMemory(await saveAuthorMemory(memory)); setDirty(false); setSaved(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "A mentés nem sikerült."); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <Modal titleId="author-memory-title" onClose={close}>
    <header className={styles.dialogHeader}>
      <h2 id="author-memory-title">Profil és korábbi posztok</h2>
      <button className={styles.iconButton} onClick={close} disabled={busy} aria-label="Bezárás">×</button>
    </header>
    <form className={styles.captureForm} onSubmit={save}>
      {error && <p role="alert">{error}</p>}
      {!memory ? <p>Profil betöltése…</p> : <>
        <label><span>Szakmai háttér és témák</span>
          <textarea rows={6} maxLength={12000} value={memory.background} disabled={busy}
            placeholder="Mivel foglalkozol, milyen tapasztalataid vannak, miről szeretsz írni? Milyen célból posztolsz?"
            onChange={(event) => update({ ...memory, background: event.target.value })} />
        </label>
        <details className={styles.disclosure}>
          <summary>Szakterületek, projektek és személyes tények</summary>
          {(["expertise", "projects", "facts", "avoid"] as const).map(f =>
            <label key={f}>{fieldLabels[f]}
              <textarea rows={3} disabled={busy} maxLength={f === "projects" ? 4000 : f === "avoid" ? 2000 : 3000}
                value={memory[f] ?? ""} onChange={e => update({ ...memory, [f]: e.target.value })} />
            </label>)}
          <p className={styles.handoffNote}>Csak ellenőrzött, megosztható részleteket írj ide. Hagyd ki az ügyféladatokat és a belső adatokat.</p>
        </details>
        <details className={styles.disclosure}>
          <summary>Mit olvashat az MCP a profilból?</summary>
          <p className={styles.handoffNote}>A nyelv mindig elérhető. Csak az alábbi engedélyezett részeket kérheti le egy csatlakoztatott kliens.
            Ez a beállítás a bejegyzésekhez és a forrásokhoz való hozzáférést nem korlátozza.</p>
          {profileFields.map(f => {
            const fields = memory.mcp_fields ?? defaultFields;
            return <label key={f} className={styles.memoryToggle}>
              <input type="checkbox" checked={fields.includes(f)} disabled={busy} onChange={e => update({
                ...memory, mcp_fields: e.target.checked ? [...fields, f] : fields.filter(k => k !== f)
              })} />{fieldLabels[f]}
            </label>;
          })}
        </details>
        <p className={styles.handoffNote}>Másold be a saját korábbi posztjaidat. Külön jelöld meg, melyikből kaphat mintát az asszisztens. Nem indul külön modellbetanítás.</p>
        {memory.past_posts.map((post, index) => <fieldset key={index} className={styles.memoryPost} disabled={busy}>
          <legend>Korábbi poszt {index + 1}</legend>
          <label><span>Cím</span><input value={post.title} maxLength={160} required onChange={(event) => update({ ...memory, past_posts: memory.past_posts.map((entry, i) => i === index ? { ...entry, title: event.target.value } : entry) })} /></label>
          <label><span>Témák</span><input value={post.topics} maxLength={500} placeholder="Például: Python, tanulás, saját projektek" onChange={(event) => update({ ...memory, past_posts: memory.past_posts.map((entry, i) => i === index ? { ...entry, topics: event.target.value } : entry) })} /></label>
          <label><span>Poszt szövege</span><textarea rows={7} value={post.body} maxLength={5000} required onChange={(event) => update({ ...memory, past_posts: memory.past_posts.map((entry, i) => i === index ? { ...entry, body: event.target.value } : entry) })} /></label>
          <label className={styles.memoryToggle}><input type="checkbox" checked={post.use_as_example} onChange={(event) => update({ ...memory, past_posts: memory.past_posts.map((entry, i) => i === index ? { ...entry, use_as_example: event.target.checked } : entry) })} /><span>Használja írásmintaként</span></label>
          <button type="button" className={styles.secondaryButton} onClick={() => { if (window.confirm("Eltávolítod ezt a posztot a gyűjteményből?")) update({ ...memory, past_posts: memory.past_posts.filter((_, i) => i !== index) }); }}>Poszt eltávolítása</button>
        </fieldset>)}
        <button type="button" className={styles.secondaryButton} disabled={busy || memory.past_posts.length >= 50} onClick={() => update({ ...memory, past_posts: [{ title: "", body: "", topics: "", use_as_example: false }, ...memory.past_posts] })}>Korábbi poszt hozzáadása ({memory.past_posts.length}/50)</button>
        <p className={styles.handoffNote}>Az MCP csak külön engedéllyel kap a megjelölt mintákból, alapból egyet, kérésre legfeljebb tízet. A kézi kérésben te választhatsz egy mintát.</p>
        <button className={styles.primaryButton} disabled={busy || !dirty || memory.past_posts.some((post) => !post.title.trim() || !post.body.trim())}>{busy ? "Mentés…" : "Profil és posztok mentése"}</button>
        {saved && <p role="status">Elmentve. A következő MCP-kérés már használhatja.</p>}
      </>}
    </form>
  </Modal>;
}
