# Shelf web

Next.js App Router and TypeScript. The four primary routes are Explore, Your College, Campus Marketplace, and Upload / Scan. The account dashboard links to the dedicated My Stuff page. Account and moderation are separate routes. Route files in `src/app` compose screens. Each folder in `src/features` owns a workflow or business domain, including its API types in `model.ts` where needed. For example, Upload composes the local scanner with the listing editor, and My Stuff composes the pickup panel with account activity. Reusable UI lives in `src/ui`. Shared HTTP transport and display formatting live in `src/lib`.

## Local development

Use Node.js 22 or later. Start the [Spring Boot backend](../backend/README.md), then run these commands from `frontend`.

```sh
npm ci
npm run dev:neon
```

Open http://localhost:3000. The frontend handles Neon Auth at `/api/auth` and forwards app requests from `/api/shelf` to Spring Boot on port 8080 by default. Set `SHELF_API_ORIGIN` if Spring runs on a different address. The [backend setup instructions](../backend/README.md#managed-neon-sign-in-on-the-development-branch) list the Neon Auth variables needed in `frontend/.env.local`.

Camera capture is supported by the device file picker when available. Scan conversion and PDF download run locally. Saving a cloud attachment requires a verified account and the backend's upload capability.

```sh
npm run typecheck
npm test
npm run build
```

### Google Maps pickup locations

Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local` and restart Next.js to enable Google place suggestions. Enable Maps JavaScript API, Places API (New), and Maps Embed API in the key’s Google Cloud project. Restrict the browser key to those APIs and your local and production website origins. For the production build, set the GitHub Actions repository variable with the same name. Existing text addresses continue to open in Google Maps.

### Bulk campus PDFs

On **Upload / Scan**, a signed-in, college-verified user can expand **Bulk import PDFs for Your College**. Pick PDFs or an extracted folder (not a ZIP). Paths such as `Year 1/SEM 1/Mathematics/questions/file.pdf` supply semester and subject suggestions; review metadata and assign the correct branch before uploading. Files flagged as possible personal or non-course records are excluded from the **Select ready PDFs** shortcut. Review rights and suitability before selecting any files.

The bulk importer saves free campus listings as drafts first and checks for matching listing metadata in your existing drafts and listings. After reviewing, explicitly select saved drafts and confirm publishing. Keep the page open for batch progress and use **Stop after this file** if needed. Saved drafts can still be managed from **My Stuff** after leaving the page. For an uncertain save, check **My Stuff** before retrying.
