// Lets iPhones open note and profile links in the ShelfHub app. The team ID is public.
export const dynamic = "force-dynamic";

export function GET() {
  const team = process.env.SHELF_APPLE_TEAM_ID ?? "";
  if (!/^[A-Z0-9]{10}$/.test(team)) return new Response(null, { status: 404 });
  return Response.json({
    applinks: { details: [{ appIDs: [team + ".in.shelfhub.app"], components: [{ "/": "/notes/*" }, { "/": "/members/*" }, { "/": "/u/*" }] }] },
  }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
