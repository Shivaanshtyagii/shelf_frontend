import { useId, useRef, useState } from "react";
import data from "./exams.json";
import type { Listing } from "./model";

const catalog: Record<string, Record<string, string[]>> = data;
const exams = Object.keys(catalog).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const other = "__other__";

type FieldProps = { options: string[]; disabled: boolean };

function Subject({ options, initial, disabled, onChange }: FieldProps & {
  initial: string;
  onChange: (choice: string) => void;
}) {
  const [choice, setChoice] = useState(initial && !options.includes(initial) ? other : initial);
  const custom = !options.length || choice === other;
  return <>
    {options.length > 0 && <label>Subject
      <select required disabled={disabled} name={custom ? undefined : "subject"} value={choice}
        onChange={event => {
          setChoice(event.target.value);
          onChange(event.target.value);
        }}>
        <option disabled value="">Choose a subject</option>
        {options.map(value => <option key={value}>{value}</option>)}
        <option value={other}>Other</option>
      </select>
    </label>}
    {custom && <label>{options.length ? "Other subject" : "Subject"}
      <input name="subject" required disabled={disabled} pattern=".*\S.*" maxLength={80}
        defaultValue={options.includes(initial) ? "" : initial} />
    </label>}
  </>;
}

const maxTopics = 10;

function Topics({ options, initial, disabled }: FieldProps & { initial: string[] }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [topics, setTopics] = useState(initial);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const full = topics.length >= maxTopics;
  const selected = new Set(topics.map(topic => topic.toLowerCase()));
  const query = text.trim().toLowerCase();
  const matches = options.filter(topic => !selected.has(topic.toLowerCase()) && topic.toLowerCase().includes(query));
  const expanded = open && !disabled && !full && matches.length > 0;

  function add(value: string) {
    const key = value.trim().toLowerCase();
    if (key && !full && !selected.has(key)) {
      const topic = options.find(option => option.toLowerCase() === key) ?? value.trim();
      setTopics([...topics, topic]);
    }
    setText("");
    setActive(-1);
    setOpen(false);
  }

  return <div className="topic-field">
    <label htmlFor={id}>Topics</label>
    {topics.length > 0 && <div className="topic-tags">
      {topics.map(topic => <span key={topic}>
        <input type="hidden" name="topics" value={topic} />
        {topic}
        <button type="button" aria-label={"Remove " + topic} disabled={disabled} onClick={() => {
          setTopics(topics.filter(value => value !== topic));
          setActive(-1);
          input.current?.focus();
        }}>×</button>
      </span>)}
    </div>}
    <div className="topic-entry">
      <input id={id} ref={input} role="combobox" aria-autocomplete="list" autoComplete="off"
        aria-expanded={expanded} aria-controls={expanded ? id + "-list" : undefined}
        aria-activedescendant={expanded && matches[active] ? id + "-" + active : undefined}
        placeholder={full ? "10 topics added" : "Type a topic and press Enter"}
        required={!topics.length} pattern=".*\S.*" maxLength={100} disabled={disabled} readOnly={full}
        value={text} name={query && !selected.has(query) ? "topics" : undefined}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={event => { setText(event.target.value); setOpen(true); setActive(-1); }}
        onBlur={() => { setOpen(false); setActive(-1); }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add(expanded && matches[active] ? matches[active] : text);
          } else if (event.key === "Escape") {
            setOpen(false);
            setActive(-1);
          } else if (matches.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            setOpen(true);
            setActive(event.key === "ArrowDown" ? (active + 1) % matches.length : active <= 0 ? matches.length - 1 : active - 1);
          }
        }} />
      {expanded && <div className="topic-options" role="listbox" id={id + "-list"} aria-label="Suggested topics">
        {matches.map((topic, index) => <div role="option" key={topic} id={id + "-" + index}
          aria-selected={active === index} onMouseDown={event => event.preventDefault()}
          onClick={() => add(topic)}>{topic}</div>)}
      </div>}
    </div>
  </div>;
}

export function ExploreFields({ original, disabled }: { original?: Listing; disabled: boolean }) {
  const [exam, setExam] = useState(original?.examName ?? "");
  const [subject, setSubject] = useState(original?.subject ?? "");
  const subjects = catalog[exam] ?? {};
  const options = Object.keys(subjects);
  const needsSubject = !subject && options.length > 0;
  const initialSubject = exam === original?.examName ? original.subject : "";
  return <>
    <label>Exam name
      <select name="examName" required disabled={disabled} value={exam} onChange={event => {
        setExam(event.target.value);
        setSubject(event.target.value === original?.examName ? original.subject : "");
      }}>
        <option value="" disabled>Choose an exam</option>
        {original?.examName && !exams.includes(original.examName) && <option>{original.examName}</option>}
        {exams.map(value => <option key={value}>{value}</option>)}
      </select>
    </label>
    <Subject key={exam} disabled={disabled || !exam}
      options={options} initial={initialSubject} onChange={setSubject} />
    <Topics key={JSON.stringify([exam, subject])} disabled={disabled || !exam || needsSubject}
      options={subjects[subject] ?? []} initial={initialSubject && subject === initialSubject ? original?.topics ?? [] : []} />
  </>;
}
