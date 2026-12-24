"use client";

import { useEffect, useRef } from "react";
import "./study-buddy.css";

type Reaction = "alert" | "encouraging";
export function buddyReact(reaction: Reaction) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("shelf:buddy", { detail: reaction }));
}

export function StudyBuddyMascot({ state }: { state: Reaction | "idle" | "sleep" | "curious" }) {
  const owl = useRef<SVGSVGElement>(null);
  const asleep = state === "sleep";

  useEffect(() => {
    if (!owl.current || asleep || typeof window.matchMedia !== "function") return;
    const svg = owl.current;
    const allowed = window.matchMedia("screen and (min-width: 64rem) and (min-height: 26rem) and (pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let x = 0, y = 0;
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      svg.removeAttribute("style");
    }
    function move(event: PointerEvent) {
      if (event.pointerType === "touch" || document.hidden) return;
      x = event.clientX;
      y = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = svg.getBoundingClientRect();
        if (!box.width) return reset();
        const dx = x - box.left - box.width / 2;
        const dy = y - box.top - box.height / 2;
        const scale = Math.max(180, Math.hypot(dx, dy));
        svg.style.setProperty("--look-x", 3 * dx / scale + "px");
        svg.style.setProperty("--look-y", 3 * dy / scale + "px");
        svg.style.setProperty("--tilt", 4 * dx / scale + "deg");
      });
    }
    function stop() {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("mouseleave", reset);
      window.removeEventListener("blur", reset);
      reset();
    }
    function sync() {
      stop();
      if (!allowed.matches || document.hidden) return;
      window.addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("mouseleave", reset);
      window.addEventListener("blur", reset);
    }
    sync();
    allowed.addEventListener("change", sync);
    return () => {
      allowed.removeEventListener("change", sync);
      stop();
    };
  }, [asleep]);

  return <svg ref={owl} aria-hidden="true" width="72" height="72" viewBox="0 0 72 72" fill="#1b5242" data-state={state}>
    <ellipse cx="36" cy="66" rx="28" ry="3" fill="#d5e7dd"/>
    <rect x="10" y="26" width="52" height="38" rx="19"/>
    <g className="buddy-head">
      <path d="M36 17Q33 3 20 4Q22 15 36 17M36 17Q36 1 51 2Q49 14 36 17" fill="#589d70"/>
      <path d="M9 31L8 10L23 16Q36 10 49 16L64 10L63 31Q66 54 36 55Q6 54 9 31" fill="#2f6f5b"/>
      <path d="M36 24C9 5 0 49 36 51C72 49 63 5 36 24" fill="#e8f2ec"/>
      <path d="M32 38L36 44L40 38" fill="#e9a747"/>
      <path d="M32 31H40" stroke="#163e33" strokeWidth="2"/>
      {[23,49].map(cx => <g key={cx} transform={`translate(${cx} 31)`}>
        <circle r="10.6" fill="#f7faf8" stroke="#163e33" strokeWidth="2.4"/>
        {asleep || state === "encouraging"
          ? <path d={asleep ? "M-5 0Q0 6 5 0" : "M-5 2Q0 -5 5 2"} fill="none" stroke="#163e33" strokeWidth="2.5" strokeLinecap="round"/>
          : <g className="buddy-pupil"><circle r={state === "curious" ? 6 : 4.6}/><circle cx="-1.5" cy="-1.5" r="1.6" fill="white"/></g>}
      </g>)}
    </g>
    <path d="M12 46Q24 43 36 50Q48 43 60 46V62Q48 60 36 66Q24 60 12 62Z" fill="#f7faf8" stroke="#1b5242" strokeWidth="2"/>
    <path d="M36 50V65M17 52L30 54M17 56L27 58M42 54L55 52" stroke="#94b9a5" strokeWidth="1.6"/>
    <path d="M48 46V58L51 55L54 58V45" fill="#e9a747"/>
    {state === "alert" && <g><circle cx="62" cy="12" r="10" fill="#ffda86"/><path d="M62 6V13M62 15V18" stroke="#1b5242" strokeWidth="3"/></g>}
  </svg>;
}
