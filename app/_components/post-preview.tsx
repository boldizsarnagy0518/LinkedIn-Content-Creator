"use client";

import { useEffect, useRef, useState } from "react";
import { Globe2, Monitor, Smartphone, X } from "lucide-react";
import { readLocal, workspaceKey, writeLocal } from "@/lib/workspace-drafts";
import { Modal } from "./modal";
import styles from "@/app/workspace.module.css";

type Identity = { name: string; headline: string };
const isIdentity = (v: unknown): v is Identity => Boolean(v && typeof v === "object" &&
  "name" in v && typeof v.name === "string" && "headline" in v && typeof v.headline === "string");

export function PostPreview({ body, account, label, close }: {
  body: string; account: string; label: string; close: () => void;
}) {
  const identityKey = workspaceKey(account, "preview");
  const [identity, setIdentity] = useState(() => readLocal(identityKey, isIdentity) ?? { name: "", headline: "" });
  const [stored, setStored] = useState(true);
  const [phone, setPhone] = useState(() => window.innerWidth < 640);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  const text = useRef<HTMLDivElement>(null);
  function update(value: Identity) {
    setIdentity(value);
    setStored(writeLocal(identityKey, value));
  }
  useEffect(() => {
    const node = text.current;
    if (!node || expanded) return;
    const measure = () => setClipped(node.scrollHeight > node.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [body, expanded, phone]);
  const name = identity.name.trim() || "Saját profil";
  return <Modal titleId="preview-title" onClose={close}>
    <header className={styles.dialogHeader}>
      <h2 id="preview-title">LinkedIn-előnézet</h2>
      <button className={styles.iconButton} aria-label="Bezárás" onClick={close}><X size={18}/></button>
    </header>
    <div className={styles.preview}>
      <div className={styles.modePicker}>
        <button aria-pressed={!phone} onClick={() => setPhone(false)}><Monitor size={15}/>Asztali</button>
        <button aria-pressed={phone} onClick={() => setPhone(true)}><Smartphone size={15}/>Mobil</button>
      </div>
      <div className={styles.sectionTitle}><strong>{label}</strong>
        <span>{body.length.toLocaleString("hu")} / 3000 karakter</span></div>
      <div className={styles.postViewport} tabIndex={0} role="region" aria-label="Bejegyzés előnézete">
        <article className={styles.post} data-phone={phone}>
          <div className={styles.byline}>
            <span aria-hidden>{name.split(/\s+/).slice(0, 2).map(p => Array.from(p)[0]).join("").toUpperCase()}</span>
            <div><strong>{name}</strong><small>{identity.headline.trim() || "Szakmai bemutatkozás"}</small>
              <small>Most · <Globe2 size={12} aria-label="Nyilvános nézet"/></small></div>
          </div>
          <div className={styles.postText} id="post-preview-text" ref={text} data-expanded={expanded}>
            {body.split(/(https?:\/\/[^\s<>]+)/giu).map((part, i) =>
              i % 2 ? <span className={styles.linkText} key={i}>{part}</span> : part)}
          </div>
          {(clipped || expanded) && <button className={styles.more} aria-expanded={expanded}
            aria-controls="post-preview-text" onClick={() => setExpanded(!expanded)}>
            {expanded ? "Kevesebb" : "Tovább"}</button>}
        </article>
      </div>
      <p className={styles.handoffNote}>Közelítő tördelés. A levágás és a karakterszám a LinkedInen eltérhet.
        A hivatkozások itt inaktívak.</p>
      <details className={styles.disclosure}>
        <summary>Név és bemutatkozás az előnézetben</summary>
        <label>Név<input maxLength={70} value={identity.name} onChange={e => update({ ...identity, name: e.target.value })}/></label>
        <label>Bemutatkozás<input maxLength={180} value={identity.headline} onChange={e => update({ ...identity, headline: e.target.value })}/></label>
        <p className={styles.handoffNote}>{stored ? "Csak ebben a böngészőben marad meg. Az AI-kérésbe nem kerül bele." : "A böngésző nem tudja megőrizni."}</p>
      </details>
    </div>
  </Modal>;
}