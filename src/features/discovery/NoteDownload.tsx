import { apiUrl } from "@/lib/api";

export function NoteDownload({
  id,
  title,
  label,
  size,
}: {
  id: string;
  title: string;
  label?: string;
  size?: string;
}) {
  return (
    <a
      className={
        label ? "button document-download" : "button secondary note-download"
      }
      href={apiUrl("/notes/" + id + "/download")}
      aria-label={"Download " + title}
      title={size ? "Download PDF (" + size + ")" : "Download PDF"}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
      </svg>
      {label}
    </a>
  );
}
