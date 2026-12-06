"use client";

import { useState, type PointerEvent } from "react";

const notes = [
  { paper: "cream", subject: "ECE • Sem 5", title: "Signals & Systems PYQs", footer: "24 pages • PDF" },
  { paper: "sage", subject: "CSE • Core", title: "DSA Revision Cheatsheet", footer: "18 pages • Handwritten" },
  { paper: "sand", subject: "Lab Manual", title: "OS Lab Experiments 1–8", footer: "42 pages • Verified" },
];

function tilt(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== "mouse" || !window.matchMedia("(min-width: 48rem) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
  const deck = event.currentTarget;
  const bounds = deck.getBoundingClientRect();
  const angle = (fraction: number) => Math.max(-6, Math.min(6, (fraction - 0.5) * 12));
  deck.style.setProperty("--tilt-x", -angle((event.clientY - bounds.top) / bounds.height) + "deg");
  deck.style.setProperty("--tilt-y", angle((event.clientX - bounds.left) / bounds.width) + "deg");
}

export function HeroNoteDeck() {
  const [front, setFront] = useState(0);
  return <div className="hero-deck" role="group" aria-label="Sample study sheets" onPointerMove={tilt}
    onPointerLeave={event => {
      event.currentTarget.style.removeProperty("--tilt-x");
      event.currentTarget.style.removeProperty("--tilt-y");
    }}>
    <div className="deck-tilt"><div className="deck-float">
      {notes.map((note, i) => {
        const position = (i - front + notes.length) % notes.length;
        return <button key={note.paper} type="button" className="deck-sheet" data-paper={note.paper} data-position={position}
          aria-label={note.title + (position === 0 ? ", show next sheet" : ", bring to front")}
          onClick={() => setFront(position === 0 ? (front + 1) % notes.length : i)}>
          <span className="sheet-subject">{note.subject}</span>
          <strong className="sheet-title">{note.title}</strong>
          <span className="sheet-lines" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="sheet-footer">{note.footer}</span>
        </button>;
      })}
    </div></div>
    <span className="deck-announcement" aria-live="polite">{notes[front].title}</span>
  </div>;
}
