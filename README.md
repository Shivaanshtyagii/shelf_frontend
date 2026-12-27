# Shelf web

Next.js App Router and TypeScript. The four primary routes are Explore, Your College, Campus Marketplace, and Upload / Scan. The account dashboard links to the dedicated My Stuff page. Account and moderation are separate routes. Route files in `src/app` compose screens. Each folder in `src/features` owns a workflow or business domain, including its API types in `model.ts` where needed. For example, Upload composes the local scanner with the listing editor, and My Stuff composes the pickup panel with account activity. Reusable UI lives in `src/ui`. Shared HTTP transport and display formatting live in `src/lib`.

## Local development

Use Node.js 22 or later. Start the [Spring Boot backend](../backend/README.md), then run these commands from `frontend`.

```sh
npm ci
npm run dev:neon
```

Open http://localhost:3000. The frontend handles Neon Auth at `/api/auth` and forwards app requests from `/api/shelf` to Spring Boot on port 8080 by default. Set `SHELF_API_ORIGIN` if Spring runs on a different address. The [backend setup instructions](../backend/README.md#managed-neon-sign-in-on-the-development-branch) list the Neon Auth variables needed in `frontend/.env.local`.

Browsers use session cookies on `/api/shelf`, and writes need Shelf's `Origin`. The mobile app sends `Authorization: Bearer <Neon JWT>` without cookies or an `Origin`. Spring validates that token and its 401 is returned unchanged so the app can refresh. Malformed authorization, or authorization sent with cookies, gets a 400.

Camera capture is supported by the device file picker when available. Scan conversion and PDF download run locally. Saving a cloud attachment requires a verified account and the backend's upload capability.

```sh
npm run typecheck
npm test
npm run build
```

### Google Maps pickup locations

Only after reviewing billing and setting provider quotas, set `NEXT_PUBLIC_ENABLE_GOOGLE_PLACES=true` and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local` and restart Next.js to enable Google place suggestions. Enable Maps JavaScript API, Places API (New), and Maps Embed API in the key’s Google Cloud project. Restrict the browser key to those APIs and your local and production website origins. For the production build, explicitly pass both variables at build time. Existing text addresses continue to open in Google Maps.

### Mobile app pages

- `/mobile-auth/return` hands a Google sign-in back to the app. `/mobile-auth/reset` is where password reset emails from the app land. It offers the app and this site's own form.
- `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association` let note and profile links open in the app. They answer 404 until `SHELF_ANDROID_CERT_SHA256` and `SHELF_APPLE_TEAM_ID` are set in the server's environment. Both values are public.
