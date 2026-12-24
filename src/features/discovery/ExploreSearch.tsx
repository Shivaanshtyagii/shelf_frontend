import { useEffect, useRef, useState } from "react";

const placeholders = [
  "Exam, subject, topic or title…",
  "Try ‘JEE Main Physics’…",
  "Try ‘Organic Chemistry’…",
  "Try ‘Lab Manual’…",
];

function CyclingPlaceholder() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function update() {
      window.clearInterval(timer);
      setIndex(0);
      if (!motion.matches) {
        timer = window.setInterval(() => setIndex(current => (current + 1) % placeholders.length), 3500);
      }
    }

    update();
    motion.addEventListener("change", update);
    return () => {
      motion.removeEventListener("change", update);
      window.clearInterval(timer);
    };
  }, []);

  return <span className="search-example" aria-hidden="true" key={index}>{placeholders[index]}</span>;
}

export function ExploreSearch({ value, onChange }: {
  value: string;
  onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== "/" || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.composedPath().some(target => target instanceof HTMLElement &&
        (target.isContentEditable || target.matches("input, textarea, select, [role='textbox']")))) return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  return (
    <label className="search-main">
      Search
      <span className="explore-search">
        <input ref={input} name="q" type="search" maxLength={120} value={value} onChange={event => onChange(event.target.value)}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder={placeholders[0]} aria-keyshortcuts="/" />
        {!value && !focused && <CyclingPlaceholder />}
        <kbd aria-hidden="true">/</kbd>
      </span>
    </label>
  );
}
