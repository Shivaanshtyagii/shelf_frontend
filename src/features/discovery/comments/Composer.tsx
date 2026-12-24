import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { ProfileAvatar } from "@/features/account/profile/ProfileAvatar";
import styles from "./comments.module.css";

export type Person = { id: string; username: string; displayName: string; photo?: string | null };

export function Avatar({ person, small = false }: { person: Person; small?: boolean }) {
  return <Link className={styles.avatar} aria-label={person.displayName + "’s profile"} href={"/u/" + person.username}>
    <ProfileAvatar photoId={null} preview={person.photo ?? undefined} size={small ? 32 : 40}
      fallback={<span>{person.displayName.slice(0, 1).toUpperCase()}</span>} />
  </Link>;
}

type Props = {
  path: string;
  uploader: string;
  viewer: Person;
  label: "Comment" | "Reply" | "Save";
  initial?: string;
  onCancel?: () => void;
  submit: (content: string) => Promise<void>;
};

type Token = { start: number; end: number; query: string };

function mentionAt(text: string, cursor: number): Token | undefined {
  const match = text.slice(0, cursor).match(/(?<![\p{L}\p{N}_@])@([a-z0-9_]{0,64})$/iu);
  if (!match) return;
  const tail = text.slice(cursor).match(/^[a-z0-9_]*/i)?.[0] ?? "";
  return { query: match[1], start: cursor - match[0].length, end: cursor + tail.length };
}

export function Composer({ path, uploader, viewer, label, initial = "", onCancel, submit }: Props) {
  const input = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const [text, setText] = useState(initial);
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState<Token>();
  const [users, setUsers] = useState<Person[]>([]);
  const [active, setActive] = useState(0);
  const [hint, setHint] = useState("");
  const query = token?.query;
  const inline = label !== "Comment";

  useEffect(() => {
    if (inline) {
      const el = input.current!;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [inline]);

  useEffect(() => {
    if (query === undefined) return;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      api<Person[]>(path + "/suggestions?q=" + encodeURIComponent(query), { signal: abort.signal })
        .then(result => {
          if (abort.signal.aborted) return;
          setUsers(result);
          setHint(result.length ? "" : "No matching users");
        }).catch(() => { if (!abort.signal.aborted) setHint("Suggestions unavailable"); });
    }, 160);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [query, path]);

  function track(el: HTMLTextAreaElement) {
    const next = mentionAt(el.value, el.selectionStart);
    if (query !== next?.query) {
      setUsers([]);
      setActive(0);
      setHint("Searching…");
    }
    setToken(next);
  }

  function insert(user: Person) {
    if (!token) return;
    const before = text.slice(0, token.start) + "@" + user.username + " ";
    const value = before + text.slice(token.end).replace(/^ /, "");
    if (value.length > 2000) { setError("This mention exceeds the 2,000 character limit."); return; }
    setText(value);
    setToken(undefined);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(before.length, before.length);
    });
  }

  function clear() {
    setText("");
    setToken(undefined);
    setError("");
    setFocused(false);
    input.current?.blur();
    onCancel?.();
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    setToken(undefined);
    try {
      await submit(text.trim());
      clear();
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }

  return <form className={styles.composer} onSubmit={send}
    onFocus={() => setFocused(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    {label !== "Save" && <Avatar person={viewer} small={inline} />}
    <div className={styles.fields}>
      <div className={styles.input}>
        <textarea ref={input} rows={1} maxLength={2000} disabled={busy} aria-label={label === "Save" ? "Edit comment" : label}
          placeholder={label === "Reply" ? "Write a reply… use @ to mention" : "Add a comment or ask a doubt... use @ to mention"}
          value={text} aria-autocomplete="list" aria-controls={token ? listId : undefined}
          aria-activedescendant={token && users[active] ? listId + "-" + active : undefined}
          onChange={e => { setText(e.target.value); track(e.target); }}
          onSelect={e => track(e.currentTarget)}
          onBlur={() => setToken(undefined)}
          onKeyDown={event => {
            if (!token || event.nativeEvent.isComposing) return;
            if (event.key === "Escape") { event.preventDefault(); setToken(undefined); }
            if (!users.length) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next = (active + (event.key === "ArrowDown" ? 1 : -1) + users.length) % users.length;
              setActive(next);
              document.getElementById(listId + "-" + next)?.scrollIntoView({ block: "nearest" });
            } else if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) {
              event.preventDefault();
              insert(users[active]);
            }
          }} />
        {token && <div className={styles.suggestions} onMouseDown={event => event.preventDefault()}>
          <strong>Suggested users</strong>
          {hint && <p role="status">{hint}</p>}
          <div id={listId} role="listbox" aria-label="Suggested users">
            {users.map((user, index) => <button key={user.id} id={listId + "-" + index} type="button"
              role="option" tabIndex={-1} aria-selected={index === active} onClick={() => insert(user)}>
              <ProfileAvatar photoId={null} preview={user.photo ?? undefined} size={32}
                fallback={<span className={styles.avatar}>{user.displayName.slice(0, 1).toUpperCase()}</span>} />
              <span>{user.displayName}<small>@{user.username}</small></span>
              {user.id === uploader && <span className={styles.badge}>Uploader</span>}
            </button>)}
          </div>
        </div>}
      </div>
      {(inline || focused || text) && <div className={styles.submit}>
        <button type="button" disabled={busy} onMouseDown={e => e.preventDefault()} onClick={clear}>Cancel</button>
        <button type="submit" disabled={busy || !text.trim()}>{label}</button>
      </div>}
      {error && <p role="alert">{error}</p>}
    </div>
  </form>;
}
