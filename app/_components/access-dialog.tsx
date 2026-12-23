"use client";

import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { Modal } from "./modal";
import { forgetOwnerCode, ownerAction } from "@/lib/contentops-api";
import { useOwnerCodeRemembered } from "@/app/_hooks/use-owner-code";
import type { Access } from "@/types/content";
import styles from "@/app/workspace.module.css";

type Subject = { id: string; title: string; access: Access; updatedAt: string };
export function AccessDialog({ item, notebook, local, shareForAI, close, saved, erased }: {
  item: Subject; notebook?: boolean; local: boolean; shareForAI?: boolean; close: () => void;
  saved: () => Promise<void>; erased: () => void;
}) {
  const [access, setAccess] = useState(item.access);
  const [code, setCode] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const remembered = useOwnerCodeRemembered();
  const privateItem = access.confidentiality === "private";
  const changed = access.ai_allowed !== item.access.ai_allowed ||
    access.publication_allowed !== item.access.publication_allowed ||
    access.confidentiality !== item.access.confidentiality;
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const prefix = notebook ? "knowledge" : "content-items";
      await ownerAction(`/${prefix}/${item.id}/${deleting ? "erase" : "access"}`, {
        expected: item.updatedAt, ...(deleting ? { confirmation } : { access })
      }, code.trim());
      setCode("");
      if (deleting) erased();
      else await saved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "A művelet nem sikerült.");
    } finally { setBusy(false); }
  }
  return <Modal titleId="access-heading" onClose={() => { if (!busy) close(); }}>
    <header className={styles.dialogHeader}>
      <h2 id="access-heading">{deleting ? "Végleges törlés" : "Hozzáférés"}</h2>
      <button className={styles.iconButton} disabled={busy} onClick={close} aria-label="Bezárás"><X size={18}/></button>
    </header>
    <div className={styles.captureForm}>
      <strong className={styles.accessTitle}>{item.title}</strong>
      {deleting ? <>
        <p className={styles.warning}>A tétel az összes hozzá tartozó adattal együtt törlődik. A művelet nem vonható vissza.</p>
        <p className={styles.handoffNote}>A korábbi mentések, exportok, más eszközök helyi szövegei és elküldött másolatok megmaradhatnak.
          A LinkedInen lévő időzítést vagy bejegyzést külön kezeld.</p>
        <label>Megerősítéshez írd be, hogy TÖRLÉS
          <input value={confirmation} autoComplete="off" disabled={busy} onChange={e => setConfirmation(e.target.value)}/>
        </label>
      </> : <>
        {shareForAI && <p className={styles.handoffNote}>Az AI-kérés előtt engedélyezd az asszisztens hozzáférését ehhez a bejegyzéshez.</p>}
        <div className={styles.modePicker}>
          <button disabled={busy} aria-pressed={privateItem}
            onClick={() => setAccess({ confidentiality: "private", ai_allowed: false, publication_allowed: false })}>Privát</button>
          <button disabled={busy} aria-pressed={!privateItem}
            onClick={() => setAccess({ ...access, confidentiality: "shareable" })}>Megosztható</button>
        </div>
        <label className={styles.memoryToggle}>
          <input type="checkbox" disabled={busy || privateItem} checked={access.ai_allowed}
            onChange={e => setAccess({ ...access, ai_allowed: e.target.checked })}/> AI-hozzáférés
        </label>
        <label className={styles.memoryToggle}>
          <input type="checkbox" disabled={busy || privateItem} checked={access.publication_allowed}
            onChange={e => setAccess({ ...access, publication_allowed: e.target.checked })}/> Külső poszthoz felhasználható
        </label>
        <p className={styles.handoffNote}>{privateItem ? "A privát tételt az asszisztens nem látja. A megosztható állapotban a két engedély külön választható." :
          notebook ? "Az AI a jegyzetet és a forrásokat olvashatja. Szerkesztés után a jegyzet ismét privát lesz." :
          "Az asszisztens olvashatja az ötletet, a forrásokat, az aktuális szöveget és visszajelzéseket, valamint új vázlatot menthet."}
          {" "}A közzététel továbbra is kézi döntés.</p>
      </>}
      {local && (remembered ? <p className={styles.handoffNote}>A tulajdonosi kódot ez a lap megjegyezte.{" "}
        <button type="button" className={styles.textButton} disabled={busy} onClick={forgetOwnerCode}>Elfelejtés</button>
      </p> : <label>Tulajdonosi kód
        <input type="password" autoComplete="off" placeholder="K az indítóablakban" disabled={busy}
          value={code} onChange={e => setCode(e.target.value)}/>
      </label>)}
      {error && <p role="alert" className={styles.warning}>{error}</p>}
      <div className={styles.actionRow}>
        <button className={deleting ? styles.eraseButton : styles.primaryButton}
          disabled={busy || (local && !remembered && !code.trim()) || (deleting ? confirmation !== "TÖRLÉS" : !changed)}
          onClick={() => void submit()}>
          {!deleting && <ShieldCheck size={16}/>}{deleting ? "Végleg törlöm" : "Engedélyek mentése"}
        </button>
        <button className={styles.textButton} disabled={busy} onClick={() => {
          setDeleting(!deleting); setCode(""); setConfirmation(""); setError("");
        }}>{deleting ? "Mégse" : "Végleges törlés…"}</button>
      </div>
    </div>
  </Modal>;
}
