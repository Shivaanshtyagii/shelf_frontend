@AGENTS.md

## ShelfHub repositories

This is the Next.js website, live at https://shelfhub.in. Its siblings are `shelf_backend` (Spring API), `shelf_mobile` (Expo app) and `shelfhub-admin` (console). A branch or merge here does not update them. Keep API changes backward compatible, and deploy the API before the clients that need it.

## Working in a cloud session

- Run `npm ci` first. CI uses Node 24.
- Check with `npm run typecheck`, `npm test` and `npm run build`. These need no credentials. Local env files are absent, so sign-in and live data are unavailable. Never ask for production secrets.
- Push a feature branch and open a pull request. **Merging to `main` deploys to the live site**: CI publishes a package and the server installs it within minutes. The owner decides when to merge.
- After a merge, confirm that CI succeeded and `https://shelfhub.in/api/shelf/health` responds. A green build alone does not prove the new revision is running, so check something the change made visible.
