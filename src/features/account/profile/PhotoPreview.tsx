"use client";

import { useRef, type ReactNode } from "react";
import { ProfileAvatar } from "./ProfileAvatar";
import styles from "../dashboard.module.css";

export function PhotoPreview({ name, photoId, preview, className, children }: {
  name: string;
  photoId: string | null;
  preview?: string;
  className: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className={className} aria-label={`Enlarge ${name}’s profile photo`}
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      {children}
    </button>
    <dialog ref={dialog} className={styles.photoDialog} aria-label={`${name}’s profile photo`}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.photoContent}>
        <div className={styles.photoHeading}>
          <strong>{name}</strong>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <ProfileAvatar photoId={photoId} preview={preview} size={320} loading="lazy" />
      </div>
    </dialog>
  </>;
}
