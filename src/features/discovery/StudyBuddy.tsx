"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { StudyBuddyMascot } from "@/ui/StudyBuddyMascot";
import { useHeaderMember } from "@/features/account/AccountMenu";
import { initialPreference, type Mode } from "./buddyPreference";
import { buddyPlacement } from "./buddyPlacement";
import { useBuddyGuide } from "./useBuddyGuide";
import { buddyTip } from "./buddyTips";

const storageKey = "shelf.studyBuddy";
const guestKey = storageKey + ".v2.guest";

export function StudyBuddy() {
  const path = usePathname();
  const placement = buddyPlacement(path, useSearchParams());
  const member = useHeaderMember();
  const key = member === undefined ? "" : member ? storageKey + ".v2." + member.id : guestKey;
  const [choice, setChoice] = useState<{ key: string; value: Mode | number }>();
  const eligible = placement !== "hidden";

  useEffect(() => {
    if (!key || !eligible || choice?.key === key) return;
    const desktop = window.matchMedia?.("screen and (min-width: 64rem) and (min-height: 26rem)");
    function start() {
      if (!key || document.hidden || !desktop?.matches) return;
      let value: Mode | number = "Quiet";
      try {
        const storage = window.localStorage;
        value = initialPreference(storage.getItem(key), storage.getItem(storageKey), member === null, Date.now());
        if (member && storage.getItem(guestKey) === null) storage.setItem(guestKey, "Quiet");
        storage.setItem(key, String(value));
      } catch { value = "Quiet"; }
      setChoice({ key, value });
    }
    start();
    desktop?.addEventListener("change", start);
    document.addEventListener("visibilitychange", start);
    return () => {
      desktop?.removeEventListener("change", start);
      document.removeEventListener("visibilitychange", start);
    };
  }, [key, eligible, choice?.key, member]);

  useEffect(() => {
    if (!choice || typeof choice.value !== "number") return;
    const deadline = choice.value;
    function expire() {
      setChoice(current => current && current === choice ? { key: current.key, value: "Quiet" } : current);
    }
    function check() {
      if (Date.now() >= deadline) expire();
    }
    const timer = window.setTimeout(expire, Math.max(0, deadline - Date.now()));
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [choice]);

  function change(next: Mode) {
    setChoice({ key, value: next });
    if (!key) return;
    try { window.localStorage.setItem(key, next); } catch {}
  }

  if (!eligible) return null;
  const value = choice?.key === key ? choice.value : undefined;
  const mode = typeof value === "number" ? "Intro" : value ?? "Quiet";
  return <Dock key={path} mode={mode} change={change} tip={placement === "full" ? buddyTip(path) : undefined} />;
}

function Dock({ mode, change, tip }: { mode: Mode | "Intro"; change: (mode: Mode) => void; tip?: string }) {
  const [dismissed, dismiss] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [curious, setCurious] = useState(false);
  const [reaction, setReaction] = useState<"alert" | "encouraging">();
  const active = (mode === "On" || mode === "Intro") && !hidden;
  const guide = useBuddyGuide(active);
  const showTip = active && tip && !dismissed;

  useEffect(() => {
    const sync = () => setHidden(document.hidden || !!document.fullscreenElement);
    sync();
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let timer: number;
    function focus() {
      setCurious(!!document.activeElement?.closest(".search-bar, .hero-filters, .marketplace-filters, .campus-material-filters"));
    }
    function respond(event: Event) {
      setReaction((event as CustomEvent).detail);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setReaction(undefined), 3500);
    }
    focus();
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", focus);
    window.addEventListener("shelf:buddy", respond);
    return () => {
      window.clearTimeout(timer);
      setReaction(undefined);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", focus);
      window.removeEventListener("shelf:buddy", respond);
    };
  }, [active]);

  useEffect(() => {
    if (!showTip) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) dismiss(true);
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [showTip]);

  return <aside className="study-buddy" aria-label="Study Buddy">
    {mode === "Hide" ? <button onClick={() => change("On")}>Show buddy</button> : <>
      <div className="buddy-guide" ref={guide}>
        <StudyBuddyMascot state={!active ? "sleep" : reaction ?? (curious ? "curious" : "idle")} />
        <span />
      </div>
      <select aria-label="Study Buddy mode" value={mode} onChange={event => change(event.target.value as Mode)}>
        {mode === "Intro" && <option disabled>Intro</option>}
        <option>On</option><option>Quiet</option><option>Hide</option>
      </select>
      {showTip && <div className="buddy-intro">{tip}<button aria-label="Dismiss study tip" onClick={() => dismiss(true)}>×</button></div>}
    </>}
  </aside>;
}
