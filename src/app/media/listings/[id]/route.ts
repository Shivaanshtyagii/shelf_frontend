import { apiUrl } from "@/lib/api";

export async function GET(request: Request, { params }: RouteContext<"/media/listings/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const preview = new URL(request.url).searchParams.get("preview");
  const published = preview === "explore" || preview === "campus" || preview === "full";
  const publishedFile = "/published/" + id + "/file";
  const resolveFile = (path: string) => fetch(new URL(apiUrl(path), process.env.SHELF_WEB_ORIGIN ?? "http://localhost:3000"), {
    headers: { cookie: request.headers.get("cookie") ?? "" }, redirect: "manual", cache: "no-store", signal: request.signal,
  });
  let auth = await resolveFile(published ? publishedFile + "?preview=" + (preview !== "full")
    : "/listings/" + id + "/attachment?inline=true");
  if (preview === "reader" && [401, 403, 404].includes(auth.status)) {
    await auth.body?.cancel();
    auth = await resolveFile(publishedFile + "?preview=true");
  }
  if (auth.status !== 302) return new Response(null, { status: auth.status >= 400 ? auth.status : 502 });
  const location = new URL(auth.headers.get("location") ?? "", "https://invalid.invalid");
  if (location.protocol !== "https:" || !location.hostname.endsWith(".r2.cloudflarestorage.com")) {
    return new Response(null, { status: 502 });
  }
  const range = request.headers.get("range");
  const file = await fetch(location, { headers: range ? { Range: range } : {}, redirect: "error",
    cache: "no-store", signal: request.signal });
  if (!file.ok || file.headers.get("content-type")?.split(";")[0] !== "application/pdf") {
    await file.body?.cancel();
    return new Response(null, { status: file.ok ? 415 : file.status });
  }
  const headers = new Headers({ "Content-Type": "application/pdf", "Cache-Control": "private, no-store" });
  for (const name of ["content-range", "content-length", "accept-ranges"]) {
    const value = file.headers.get(name);
    if (value) headers.set(name, value);
  }
  for (const cookie of auth.headers.getSetCookie()) headers.append("set-cookie", cookie);
  return new Response(file.body, { status: file.status, headers });
}
