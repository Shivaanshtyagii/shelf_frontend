export function UploadProgress({ label, percent }: { label: string; percent?: number }) {
  return <div className="upload-progress">
    <div role="status">{label}{percent !== undefined && <span aria-hidden="true"> · {percent}%</span>}</div>
    <progress aria-label={label} max={100} value={percent} />
  </div>;
}
