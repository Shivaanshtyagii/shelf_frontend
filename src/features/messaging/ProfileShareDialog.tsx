import { useRef, useState, type RefObject } from "react";
import styles from "./profileShare.module.css";

export function ProfileShareDialog({ dialog, url, name }: {
  dialog: RefObject<HTMLDialogElement | null>; url: string; name: string;
}) {
  const [embed, setEmbed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const encoded = encodeURIComponent(url);
  const title = encodeURIComponent(name + " on Shelf");
  const destinations = [
    { name: "WhatsApp", mark: "☎", href: "https://wa.me/?text=" + encoded },
    { name: "Facebook", mark: "f", href: "https://www.facebook.com/sharer/sharer.php?u=" + encoded },
    { name: "X", mark: "𝕏", href: "https://twitter.com/intent/tweet?url=" + encoded },
    { name: "Messages", mark: "●", href: "sms:?body=" + encoded },
    { name: "Email", mark: "✉", href: "mailto:?subject=" + title + "&body=" + encoded },
  ];
  const escapedName = name.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const value = embed ? '<a href="' + url + '">' + escapedName + ' on Shelf</a>' : url;

  return <dialog ref={dialog} aria-labelledby="profile-share-title" className={styles.dialog}
    onClose={() => { setEmbed(false); setFeedback(""); strip.current?.scrollTo(0, 0); }}
    onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
    <div className={styles.sheet}>
      <header><h2 id="profile-share-title">Share</h2><button type="button" aria-label="Close share dialog" onClick={() => dialog.current?.close()}>×</button></header>
      <div className={styles.options}>
        <div className={styles.strip} ref={strip}>
          <button aria-pressed={embed} onClick={() => { setEmbed(!embed); setFeedback(""); }}><i aria-hidden="true">‹ ›</i>Embed</button>
          {destinations.map(item => <a key={item.name} href={item.href}
            target={item.href.startsWith("https:") ? "_blank" : undefined} rel="noopener noreferrer">
            <i aria-hidden="true" data-service={item.name}>{item.mark}</i>{item.name}
          </a>)}
        </div>
        <button className={styles.next} aria-label="Scroll sharing options" onClick={() => {
          const el = strip.current;
          if (el) el.scrollTo({ left: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 ? 0 : el.scrollLeft + el.clientWidth / 2, behavior: "smooth" });
        }}>›</button>
      </div>
      <div className={styles.copy}><input aria-label={embed ? "HTML profile link" : "Profile link"} value={value} ref={field} readOnly onFocus={e => e.target.select()}/>
        <button onClick={async () => {
          try { await navigator.clipboard.writeText(value); setFeedback("Copied"); }
          catch { field.current?.focus(); field.current?.select(); setFeedback("Select and copy the text manually."); }
        }}>Copy</button></div>
      <div role="status">{feedback}</div>
    </div>
  </dialog>;
}
