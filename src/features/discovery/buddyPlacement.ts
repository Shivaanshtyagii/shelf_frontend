const routes = new Map<string, "full" | "dock">([
  ["/", "full"],
  ["/college", "full"],
  ["/campus-marketplace", "full"],
  ["/upload", "full"],
  ["/account", "full"],
  ["/account/dashboard", "dock"],
  ["/my-stuff", "dock"],
  ["/saved-notes", "dock"],
  ["/messages", "dock"],
  ["/moderation", "dock"],
] as const);

export function buddyPlacement(path: string, query: Pick<URLSearchParams, "has">) {
  if (path === "/account" && ["mode", "token", "error", "verified"].some(key => query.has(key))) return "hidden";
  if (/^\/(?:members|notes)\/[^/]+$/.test(path)) return "dock";
  return routes.get(path) ?? "hidden";
}
