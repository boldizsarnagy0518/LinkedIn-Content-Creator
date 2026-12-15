"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "@/app/workspace.module.css";

export function Modal({
  titleId,
  onClose,
  children,
  side = false
}: {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    if (!side) dialog?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, [side]);
  return (
    <dialog
      ref={ref}
      className={styles.captureDialog}
      data-side={side}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
