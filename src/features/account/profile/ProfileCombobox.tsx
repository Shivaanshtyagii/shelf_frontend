import { useEffect, useId, useRef, useState } from "react";

export type Choice = { key: string; label: string; detail?: string };

type Props = {
  label: string;
  name: string;
  value: string;
  maxLength: number;
  disabled?: boolean;
  required?: boolean;
  choices: Choice[];
  onChange: (value: string) => void;
  onSelect: (choice: Choice) => void;
};

export function ProfileCombobox({ label, name, value, maxLength, disabled, required, choices, onChange, onSelect }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const list = useRef<HTMLUListElement>(null);
  const visible = !disabled && open && choices.length > 0;
  const active = visible && highlight < choices.length ? highlight : -1;

  useEffect(() => {
    if (active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(choice: Choice) {
    onSelect(choice);
    setOpen(false);
    setHighlight(-1);
  }

  return <div className="profile-combobox">
    <label htmlFor={id}>{label}</label>
    <input id={id} name={name} value={value} maxLength={maxLength} disabled={disabled} required={required} role="combobox"
      autoComplete="off" aria-autocomplete="list" aria-controls={id + "-list"} aria-expanded={visible}
      aria-activedescendant={active >= 0 ? id + "-" + active : undefined}
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
      onBlur={() => { setOpen(false); setHighlight(-1); }}
      onChange={event => { onChange(event.target.value); setHighlight(-1); setOpen(true); }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape" && visible) {
          event.preventDefault();
          setOpen(false);
          setHighlight(-1);
        } else if (event.key === "Enter" && active >= 0) {
          event.preventDefault();
          choose(choices[active]);
        } else if (choices.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          event.preventDefault();
          setOpen(true);
          setHighlight(event.key === "ArrowDown"
            ? (active + 1) % choices.length
            : (active <= 0 ? choices.length - 1 : active - 1));
        }
      }} />
    <ul id={id + "-list"} ref={list} role="listbox" aria-label={label} hidden={!visible}>
      {choices.map((choice, index) => <li key={choice.key} role="option" id={id + "-" + index}
        aria-selected={index === active} onMouseDown={event => event.preventDefault()}
        onClick={() => choose(choice)}>
        {choice.label}{choice.detail && <small>{choice.detail}</small>}
      </li>)}
    </ul>
  </div>;
}
