import { useEffect, useState } from "react";
import { getBackupStatus } from "@/lib/contentops-api";
import styles from "@/app/workspace.module.css";

export function BackupStatus() {
  const [message, setMessage] = useState("Mentés ellenőrzése…");
  useEffect(() => {
    let active = true;
    getBackupStatus().then(result => {
      if (!active) return;
      if (result.state === "hosted") setMessage("A távoli adatbázis mentését a tárhelyen ellenőrizd.");
      else if (result.state === "pending") setMessage("A napi másolat az első mentéskor készül el.");
      else if (result.state === "verified") setMessage(
        `Ellenőrzött napi másolat · ${result.date} · legfeljebb ${result.keep} példány. A napi első mentés utáni állapotot őrzi.`);
      else setMessage("A napi mentés nem ellenőrizhető. Nézd meg a szabad helyet és készíts kézi másolatot.");
    }).catch(() => { if (active) setMessage("A biztonsági mentés állapota nem érhető el."); });
    return () => { active = false; };
  }, []);
  return <p className={styles.handoffNote} role="status">{message}</p>;
}