"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, FileInput, Plus, Search, X } from "lucide-react";
import { ownerRequest } from "@/lib/contentops-api";
import type { Access } from "@/types/content";
import { AccessDialog } from "./access-dialog";
import { Modal } from "./modal";
import styles from "@/app/workspace.module.css";

const kinds = {
  experience: "Tapasztalat", observation: "Megfigyelés", decision: "Döntés", lesson: "Tanulság",
  opinion: "Vélemény", reading: "Olvasmány", milestone: "Mérföldkő", published_post: "Korábbi poszt"
};
type Kind = keyof typeof kinds;
type Note = {
  body: string; title: string; kind: Kind; experienced_on: string; project: string; tags: string[];
  evidence: { url: string; note: string }[];
};
type Saved = Note & { id: string; updated_at: string; access: Access };
type Result = Omit<Saved, "evidence" | "body">;
type Receipt = { id: string | null; title: string; duplicate: boolean };
const blankFilters = { q: "", tag: "", project: "", since: "", until: "", kind: "" };
const kindOptions = Object.entries(kinds).map(([v, label]) => <option key={v} value={v}>{label}</option>);
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function fresh(): Note {
  return { title: "", body: "", kind: "experience", experienced_on: today(), project: "", tags: [], evidence: [] };
}
function message(error: unknown) {
  return error instanceof Error ? error.message : "A művelet nem sikerült.";
}
function download(data: unknown) {
  const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = `contentops-confidential-knowledge-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function Notebook({ initial, local, close }: {
  initial: "list" | "new"; local: boolean; close: () => void;
}) {
  const [view, setView] = useState<"list" | "new" | "edit" | "import">(initial);
  const [results, setResults] = useState<{ items: Result[]; has_more: boolean } | null>(null);
  const [filters, setFilters] = useState(blankFilters);
  const [offset, setOffset] = useState(0);
  const [record, setRecord] = useState<Saved | null>(null);
  const [access, setAccess] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const lock = useRef(false);

  useEffect(() => {
    if (view !== "list") return;
    let active = true;
    const timer = setTimeout(() => {
      const query = Object.fromEntries(Object.entries(filters).filter(([,v]) => v.trim()));
      ownerRequest<{ items: Result[]; has_more: boolean }>("/knowledge/search", { ...query, offset })
        .then(data => { if (active) { setResults(data); setError(""); } })
        .catch(e => { if (active) setError(message(e)); });
    }, 140);
    return () => { active = false; clearTimeout(timer); };
  }, [filters, offset, view, reload]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    const body = dialog.current;
    body?.closest("dialog")?.scrollTo(0,0);
    if (view === "new" || view === "import") body?.querySelector("textarea")?.focus();
    if (view === "list") body?.querySelector("input")?.focus({ preventScroll: true });
  }, [view]);
  useEffect(() => {
    function removed(e: StorageEvent) {
      if (e.key !== "contentops:note-erased" || !e.newValue) return;
      setResults(null);
      setReload(v => v + 1);
      if (e.newValue === record?.id) {
        setAccess(false); setRecord(null); setDirty(false); setView("list"); setResults(null);
        setNotice("A jegyzetet egy másik lapon törölték.");
      }
    }
    window.addEventListener("storage", removed);
    return () => window.removeEventListener("storage", removed);
  }, [record]);

  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setNotice("");
    try { await task(); } catch (e) { setError(message(e)); }
    finally { setBusy(false); lock.current = false; }
  }
  function filter(patch: Partial<typeof filters>) {
    setResults(null); setError(""); setOffset(0); setFilters({ ...filters, ...patch });
  }
  function leave() {
    return !busy && (!dirty || window.confirm("A még nem mentett jegyzet elvész. Folytatod?"));
  }
  function list(text = "", reset = false) {
    setView("list"); setResults(null); setRecord(null); setDirty(false); setNotice(text); setError("");
    if (reset) { setFilters(blankFilters); setOffset(0); }
  }
  async function open(id: string) {
    const saved = await ownerRequest<Saved>(`/knowledge/${id}`);
    setRecord(saved); setView("edit"); setDirty(false);
  }
  const exit = () => { if (leave()) close(); };
  return <Modal titleId="notebook-title" onClose={exit}>
    <header className={styles.dialogHeader}>
      {view !== "list" && <button className={styles.iconButton} disabled={busy}
        aria-label="Vissza a tudástárhoz" onClick={() => { if (leave()) list(); }}><ArrowLeft size={18}/></button>}
      <h2 id="notebook-title">{{ list: "Tudástár", new: "Új jegyzet", edit: "Jegyzet", import: "Jegyzetek átvétele" }[view]}</h2>
      <button className={styles.iconButton} disabled={busy} aria-label="Bezárás" onClick={exit}><X size={18}/></button>
    </header>
    <div ref={dialog} className={styles.captureForm}>
      {notice && <span role="status" className={styles.handoffNote}>{notice}</span>}
      {error && <span role="alert" className={styles.warning}>{error}</span>}
      {view === "list" ? <>
        <div className={styles.actionRow}>
          <button className={styles.primaryButton} disabled={busy} onClick={() => { setNotice(""); setError(""); setView("new"); }}>
            <Plus size={17}/>Új jegyzet</button>
          <button className={styles.textButton} disabled={busy} onClick={() => { setNotice(""); setError(""); setView("import"); }}>
            <FileInput size={16}/>Importálás</button>
        </div>
        <label className={styles.notebookSearch}><Search size={16}/>
          <input type="search" aria-label="Keresés a tudástárban" value={filters.q} maxLength={200}
            placeholder="Jegyzet, címke vagy forrás" onChange={e => filter({ q: e.target.value })}/>
        </label>
        <details className={styles.disclosure}>
          <summary>Szűrés dátum, típus, projekt és címke szerint</summary>
          <div className={styles.noteGrid}>
            <label>Ettől<input type="date" value={filters.since} onChange={e => filter({ since: e.target.value })}/></label>
            <label>Eddig<input type="date" value={filters.until} onChange={e => filter({ until: e.target.value })}/></label>
            <label>Típus<select value={filters.kind} onChange={e => filter({ kind: e.target.value })}>
              <option value="">Minden típus</option>{kindOptions}</select></label>
            <label>Projekt<input value={filters.project} onChange={e => filter({ project: e.target.value })}/></label>
            <label>Címke<input value={filters.tag} onChange={e => filter({ tag: e.target.value })}/></label>
          </div>
        </details>
        {Object.values(filters).some(Boolean) && <button className={styles.textButton}
          onClick={() => filter(blankFilters)}>Keresés és szűrők törlése</button>}
        {!results && !error && <p role="status">Keresés…</p>}
        {error && <button className={styles.textButton} onClick={() => setReload(v => v + 1)}>Újrapróbálás</button>}
        {results && !results.items.length && <p className={styles.handoffNote}>{Object.values(filters).some(Boolean)
          ? "Nincs ilyen jegyzet." : "Mi történt ma, amit később is felidéznél? Egy mondattal elindulhatsz."}</p>}
        <div className={styles.notes}>
          {results?.items.map(r => <button key={r.id} disabled={busy} onClick={() => void run(() => open(r.id))}>
            <strong>{r.title}</strong>
            <span>{[r.experienced_on, kinds[r.kind], r.project, r.access.ai_allowed ? "AI számára elérhető" : "AI letiltva"].filter(Boolean).join(" · ")}</span>
          </button>)}
        </div>
        {(offset > 0 || results?.has_more) && <div className={styles.pages}>
          <button disabled={!offset} onClick={() => { setResults(null); setOffset(offset - 30); }}>← Előző</button>
          <button disabled={!results?.has_more} onClick={() => { setResults(null); setOffset(offset + 30); }}>Következő →</button>
        </div>}
        <button className={styles.textButton} disabled={busy} onClick={() => {
          if (window.confirm("Az összes privát jegyzet is bekerül a titkosítatlan JSON-fájlba. Biztonságos helyre mented?"))
            void run(async () => download(await ownerRequest("/knowledge/export")));
        }}><Download size={15}/>Teljes tudástár mentése · bizalmas JSON</button>
      </> : view === "import" ? <ImportNotes busy={busy} run={run} done={text => list(text, true)} dirty={setDirty}/> :
        <NoteEditor key={record?.updated_at ?? "new"} record={record} busy={busy} dirty={dirty}
          markDirty={() => { setDirty(true); setNotice(""); }} access={() => setAccess(true)}
          save={note => void run(async () => {
            if (record) {
              setRecord(await ownerRequest<Saved>(`/knowledge/${record.id}`, { note, expected: record.updated_at }, "", "PUT"));
              setDirty(false); setNotice("Mentve · A jegyzet privát.");
            } else {
              const receipt = await ownerRequest<Receipt>("/knowledge", note);
              if (!receipt.id) throw new Error("A mentés nem ellenőrizhető.");
              await open(receipt.id);
              setNotice(receipt.duplicate ? "A szöveg már szerepel a gyűjteményben. Az eredeti jegyzetet nyitottuk meg, az új részleteket külön add hozzá." : "Mentve · Privát jegyzet.");
            }
          })}/>}
    </div>
    {access && record && <AccessDialog local={local} notebook item={{ ...record, updatedAt: record.updated_at }}
      close={() => setAccess(false)}
      saved={async () => { await open(record.id); setAccess(false); setNotice("Hozzáférés mentve."); }}
      erased={() => {
        try {
          localStorage.setItem("contentops:note-erased", record.id);
          localStorage.removeItem("contentops:note-erased");
        } catch { /* No persistent notebook cache. */ }
        setAccess(false); list("A jegyzetet végleg törölted.", true);
      }}/>}
  </Modal>;
}

function NoteEditor({ record, busy, dirty, markDirty, access, save }: {
  record: Saved | null; busy: boolean; dirty: boolean; markDirty: () => void;
  access: () => void; save: (note: Note) => void;
}) {
  const [note, setNote] = useState<Note>(() => record ? {
    title: record.title, body: record.body, experienced_on: record.experienced_on, kind: record.kind,
    project: record.project, tags: record.tags, evidence: record.evidence.map(({ url, note }) => ({ url, note }))
  } : fresh());
  const [tags, setTags] = useState(note.tags.join(", "));
  function change(patch: Partial<Note>) {
    setNote({ ...note, ...patch });
    markDirty();
  }
  function evidence(i: number, patch: Partial<Note["evidence"][number]>) {
    change({ evidence: note.evidence.map((entry, ix) => ix === i ? { ...entry, ...patch } : entry) });
  }
  return <form className={styles.noteEditor} onSubmit={event => {
    event.preventDefault();
    if (!busy && note.body.trim()) save({ ...note, tags: tags.split(",").map(t => t.trim()).filter(Boolean) });
  }}>
    <label>{record ? "Jegyzet szövege" : "Mi történt?"}
      <textarea rows={6} disabled={busy} maxLength={20000} value={note.body} required
        placeholder="Mi lepett meg, mit döntöttél, vagy mit tanultál?"
        onChange={event => change({ body: event.target.value })}/>
    </label>
    <details className={styles.disclosure} open={record ? true : undefined}>
      <summary>Részletek · {kinds[note.kind]} · {note.experienced_on}</summary>
      <label>Cím<input value={note.title} maxLength={160} placeholder="Üresen hagyva az első sor"
        onChange={e => change({ title: e.target.value })}/></label>
      <div className={styles.noteGrid}>
        <label>Típus<select value={note.kind} onChange={e => change({ kind: e.target.value as Kind })}>
          {kindOptions}</select></label>
        <label>Esemény dátuma<input type="date" required value={note.experienced_on}
          onChange={e => change({ experienced_on: e.target.value })}/></label>
        <label>Projekt<input value={note.project} maxLength={100} onChange={e => change({ project: e.target.value })}/></label>
        <label>Címkék<input value={tags} placeholder="Vesszővel elválasztva"
          onChange={e => { setTags(e.target.value); markDirty(); }}/></label>
      </div>
    </details>
    {note.evidence.map((ref, i) => <div key={i} className={styles.noteEditor}>
      <label>Forráslink {i + 1}<input type="url" required maxLength={2000} placeholder="https://…" value={ref.url}
        onChange={e => evidence(i, { url: e.target.value })}/></label>
      <label>Mit támaszt alá?<textarea value={ref.note} rows={2} maxLength={2000}
        onChange={e => evidence(i, { note: e.target.value })}/></label>
      <button type="button" className={styles.textButton} onClick={() =>
        change({ evidence: note.evidence.filter((_, n) => n !== i) })}>Forrás eltávolítása</button>
    </div>)}
    <div className={styles.actionRow}>
      <button type="submit" className={styles.primaryButton} disabled={busy || !note.body.trim() || !dirty}>
        {busy ? "Mentés…" : "Jegyzet mentése"}</button>
      {note.evidence.length < 10 && <button type="button" className={styles.textButton} disabled={busy} onClick={() =>
        change({ evidence: [...note.evidence, { url: "", note: "" }] })}><Plus size={16}/>Forrás</button>}
    </div>
    {record && <button className={styles.textButton} type="button" onClick={access} disabled={busy || dirty}>
      Hozzáférés és törlés</button>}
    <p className={styles.handoffNote}>{dirty || !record ? "Mentés után a jegyzet privát lesz. A hozzáférést később külön engedélyezheted."
      : [record.access.confidentiality === "private" ? "Privát" : "Megosztható",
        record.access.ai_allowed ? "AI engedélyezve" : "AI letiltva",
        record.access.publication_allowed ? "Poszthoz használható" : "Közzététel tiltva"].join(" · ")}</p>
  </form>;
}

export function parsePastedNotes(text: string, posts: boolean, date: string): Note[] {
  return text.replaceAll("\r\n", "\n").split(/^\s*---\s*$/m).map(chunk => {
    const lines = chunk.trim().split("\n");
    const day = /^\d{4}-\d{2}-\d{2}$/.test(lines[0]) ? lines.shift()! : date;
    const link = /^https?:\/\/\S+$/i.test(lines[0] ?? "") ? lines.shift()! : "";
    return { ...fresh(), kind: posts ? "published_post" : "experience", experienced_on: day,
      evidence: link ? [{ url: link, note: "" }] : [], body: lines.join("\n").trim() };
  });
}
function ImportNotes({ busy, run, done, dirty }: {
  busy: boolean; run: (task: () => Promise<void>) => Promise<void>; done: (text: string) => void;
  dirty: (value: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [posts, setPosts] = useState(false);
  const [date, setDate] = useState(today);
  const [preview, setPreview] = useState<Receipt[] | null>(null);
  const notes = parsePastedNotes(text, posts, date);
  const invalid = notes.findIndex(n => !n.body || !n.experienced_on || n.body.length > 20000);
  return <>
    <div className={styles.modePicker}>
      <button disabled={busy} aria-pressed={!posts} onClick={() => { setPosts(false); setDate(today()); setPreview(null); }}>Mobiljegyzetek</button>
      <button disabled={busy} aria-pressed={posts} onClick={() => { setPosts(true); setDate(""); setPreview(null); }}>Korábbi posztok</button>
    </div>
    <p className={styles.handoffNote}>Másold be a saját szövegeidet. Két tétel közé írj külön sorba három kötőjelet (---).
      A szöveg előtt külön sorban megadhatsz dátumot, majd forráslinket. Egyszerre legfeljebb 50 tételt vehetsz át.</p>
    <label>{posts ? "Közzététel napja" : "Esemény napja"} · ha nincs a szövegben
      <input type="date" value={date} disabled={busy} onChange={e => { setDate(e.target.value); setPreview(null); }}/></label>
    <label>Beillesztett szöveg<textarea rows={8} disabled={busy} value={text}
      placeholder={"2026-03-14\nhttps://example.org/forras\nAz első jegyzet…\n---\n2026-03-15\nMásodik jegyzet…"}
      onChange={e => { setText(e.target.value); dirty(Boolean(e.target.value)); setPreview(null); }}/></label>
    {text && invalid >= 0 && <p role="alert">A(z) {invalid + 1}. tételhez érvényes dátum és 1–20 000 karakter szükséges.</p>}
    {notes.length > 50 && <p role="alert">Egyszerre legfeljebb 50 tétel menthető.</p>}
    {!preview ? <button className={styles.primaryButton} disabled={busy || invalid >= 0 || notes.length > 50}
      onClick={() => void run(async () => setPreview(await ownerRequest<Receipt[]>("/knowledge/import/preview", notes)))}>
      Előnézet és ellenőrzés</button> : <>
      <ol className={styles.importList}>{preview.map((r, i) => <li key={i}>
        <strong>{r.duplicate ? "Kimarad · már megvan" : "Új · privát"} · {notes[i].experienced_on}</strong>
        <p>{r.title}</p>{notes[i].evidence[0]?.url}
      </li>)}</ol>
      <button className={styles.primaryButton} disabled={busy || preview.every(r => r.duplicate)}
        onClick={() => void run(async () => {
          const result = await ownerRequest<Receipt[]>("/knowledge/import/confirm", notes);
          done(`${result.filter(r => !r.duplicate).length} új jegyzet mentve. ${result.filter(r => r.duplicate).length} ismétlés kimaradt.`);
        })}>Új tételek mentése ({preview.filter(r => !r.duplicate).length})</button>
    </>}
    <p className={styles.handoffNote}>Csak a kiválasztott saját szöveget illeszd be. A teljes LinkedIn-archívumot hagyd a gépeden.</p>
  </>;
}
