export type ProgressState = { label: string; percent?: number; detail?: string };

export function UploadProgress({ label, percent, detail, floating = false }: ProgressState & { floating?: boolean }) {
  return <div className={floating ? "upload-progress upload-card" : "upload-progress"}>
    <div className="upload-heading">
      <span role="status">{label}</span>
      {percent !== undefined && <strong aria-hidden="true">{percent}%</strong>}
    </div>
    <progress aria-label={label} max={100} value={percent} />
    {detail && <small>{detail}</small>}
  </div>;
}
