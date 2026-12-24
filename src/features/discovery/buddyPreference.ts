export type Mode = "On" | "Quiet" | "Hide";
export const introDuration = 90_000;

export function initialPreference(saved: string | null, legacy: string | null, guest: boolean, now: number) {
  if (saved === "Hide" || saved === "On" || saved === "Quiet") return saved;
  if (legacy === "Hide") return "Hide";
  if (!guest || legacy !== null) return "Quiet";
  if (saved === null) return now + introDuration;
  const deadline = Number(saved);
  return deadline > now && deadline <= now + introDuration ? deadline : "Quiet";
}
