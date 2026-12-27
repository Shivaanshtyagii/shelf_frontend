// Lets Android open note and profile links in the ShelfHub app. The fingerprints are public: they belong to the
// certificates that sign the app, as shown in Play Console or by `eas credentials`.
export const dynamic = "force-dynamic";

export function GET() {
  const fingerprints = (process.env.SHELF_ANDROID_CERT_SHA256 ?? "").split(",").map(value => value.trim().toUpperCase())
    .filter(value => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value));
  if (!fingerprints.length) return new Response(null, { status: 404 });
  return Response.json([{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: "in.shelfhub.app", sha256_cert_fingerprints: fingerprints },
  }], { headers: { "Cache-Control": "public, max-age=3600" } });
}
