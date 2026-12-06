import { useRef } from "react";
import { ProfileAvatar } from "./ProfileAvatar";
import styles from "../dashboard.module.css";

export function DashboardPortrait({ photoId, name }: { photoId: string | null; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const avatar = <ProfileAvatar photoId={photoId} size={96} />;

  if (!photoId) return <div className={styles.avatar}>{avatar}</div>;

  return <>
    <button type="button" className={styles.avatar} aria-label={`Enlarge ${name}’s profile photo`}
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      {avatar}
    </button>
    <dialog ref={dialog} className={styles.photoDialog} aria-label={`${name}’s profile photo`}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.photoContent}>
        <div className={styles.photoHeading}>
          <strong>{name}</strong>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <ProfileAvatar photoId={photoId} size={320} />
      </div>
    </dialog>
  </>;
}
