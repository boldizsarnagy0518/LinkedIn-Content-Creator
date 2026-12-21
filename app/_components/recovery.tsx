import styles from "@/app/workspace.module.css";

type RecordCopy<T> = { key: string; value: T; stamp: number };

export function Recovery<T extends { body: string; title?: string; urls?: string; summary?: string }>({ records, restore, remove, blocked, current }: {
  records: RecordCopy<T>[];
  restore: (value: T) => void;
  remove: (record: RecordCopy<T>) => void;
  blocked: boolean;
  current: string;
}) {
  if (!records.length) return null;
  return <details className={styles.disclosure}>
    <summary>Másik helyi példány ({records.length})</summary>
    {records.map(record => <div key={record.key} className={styles.snapshot}>
      <strong>{record.stamp ? new Date(record.stamp).toLocaleString("hu-HU") : "Korábban félbehagyott szöveg"}</strong>
      <p>{[record.value.title, record.value.body, record.value.urls, record.value.summary].filter(Boolean).join("\n")}</p>
      <div className={styles.actionRow}>
        <button type="button" className={styles.secondaryButton} disabled={blocked}
          onClick={() => {
            if (!current || window.confirm("A kiválasztott szöveg váltja fel a helyi munkapéldányt. Folytatod?"))
              restore(record.value);
          }}>Átvétel erre a lapra</button>
        <button type="button" className={styles.textButton} disabled={blocked} onClick={() => remove(record)}>
          Példány törlése
        </button>
      </div>
    </div>)}
  </details>;
}