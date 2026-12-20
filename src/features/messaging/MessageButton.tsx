"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Inbox } from "./Inbox";
import "./messaging.css";

export function MessageButton({
  recipient,
  name,
}: {
  recipient: string;
  name: string;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open && !collapsed)
      dock.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [open, collapsed]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <>
      <button
        ref={trigger}
        className="secondary"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          setCollapsed(false);
        }}
      >
        Message
      </button>
      {open &&
        createPortal(
          <section
            ref={dock}
            role="dialog"
            aria-label={"Message " + name}
            className="chat-dock"
            onKeyDown={(event) => {
              if (event.key === "Escape") close();
            }}
          >
            <header>
              <Link className="chat-profile-link" href={"/members/" + recipient} onClick={close}><strong>{name}</strong></Link>
              <Link
                href={"/messages?to=" + recipient}
                aria-label="Open in inbox"
                title="Open in inbox"
              >
                ↗
              </Link>
              <button
                aria-label={
                  collapsed ? "Expand conversation" : "Minimize conversation"
                }
                aria-expanded={!collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                {collapsed ? "▴" : "−"}
              </button>
              <button aria-label="Close conversation" onClick={close}>
                ×
              </button>
            </header>
            <div hidden={collapsed}>
              <Inbox key={recipient} to={recipient} compact collapsed={collapsed} />
            </div>
          </section>,
          document.body,
        )}
    </>
  );
}
