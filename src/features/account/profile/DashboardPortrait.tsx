import { useRef } from "react";
import { ProfileAvatar } from "./ProfileAvatar";
import styles from "../dashboard.module.css";

export function DashboardPortrait({ photoId, name, preview, onChange, disabled }: {
  photoId: string | null; name: string; preview?: string; onChange: () => void; disabled?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const avatar = <ProfileAvatar photoId={photoId} preview={preview} size={96} />;

  const camera = <svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden="true">
    <path d="M3 6h5l2-3h4l2 3h5v14H3Z" strokeLinejoin="round"/><circle cx="12" cy="13" r="4"/>
  </svg>;
  return <div className={styles.portrait}>
    {photoId || preview ? <button type="button" className={styles.avatar} aria-label={`Enlarge ${name}’s profile photo`}
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      {avatar}
    </button> : <div className={styles.avatar}>{avatar}</div>}
    <button type="button" className={styles.camera} disabled={disabled} aria-label="Change profile photo" onClick={onChange}>{camera}</button>
    <dialog ref={dialog} className={styles.photoDialog} aria-label={`${name}’s profile photo`}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.photoContent}>
        <div className={styles.photoHeading}>
          <strong>{name}</strong>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <ProfileAvatar photoId={photoId} preview={preview} size={320} />
      </div>
    </dialog>
  </div>;
}
