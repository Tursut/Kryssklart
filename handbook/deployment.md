# Release and rollback guide

## What goes live?

Cloudflare Pages Direct Upload serves the committed web/public tree under an unlisted path. There is no automatic upload on merge. Use a dedicated test project with production branch main and no custom domain. Its pages.dev hostname is public. Anyone with the full link can share it. The path and noindex headers are unsuitable for confidential content. Keep the link, logs, build folders and screenshots private.

GitHub Pages remains at its last release. The deploy command never pushes gh-pages. The existing public health check still monitors the old site. Review monitoring, host-specific analytics, Supabase settings, DNS and retirement of the old site separately before launch. Test searches and reports can reach real Supabase data.

## Before releasing the website

Use Node 24 and run `npm ci --ignore-scripts`. Create an ignored .env.cloudflare file at the repository root with these values:

```dotenv
KRYSSKLART_PREVIEW_PATH=<private path segment>
CLOUDFLARE_ACCOUNT_ID=<personal Cloudflare account ID>
CLOUDFLARE_PAGES_PROJECT=<dedicated Direct Upload project name>
```

Reuse the 43-character directory name in the original test package without slashes. For a new link generate once with `node -p "require('node:crypto').randomBytes(32).toString('base64url')"`. Save it privately for subsequent deployments. Rotating the path does not revoke previous deployment URLs. Remove obsolete deployments separately if required.

## Publish and verify

- Dashboard upload requires only the path setting. From reviewed main run `npm test` and `npm run build:pages`. Select Workers & Pages → Create application → Pages → Direct Upload. Upload the printed upload-* folder containing 404.html, _headers and the private directory. Selecting only the inner directory exposes the app at the root. Never upload the repository or the entire pages-build directory.
- For CLI deployment run `npx wrangler login` and `npx wrangler whoami`. Verify the personal account. If the project does not exist yet, run `npx wrangler pages project create PROJECT_NAME --production-branch main` with the intended account selected. The .env.cloudflare settings are loaded by the npm scripts only.
- Review CI and run `npm run test:browser`. Run `npm run deploy` from clean main with origin https://github.com/Tursut/Kryssklart.git. It runs Node tests, checks HEAD against fetched origin/main and uploads a fresh temporary build via locked Wrangler. Both build commands read committed blobs and omit .nojekyll.
- Check the deployed commit in Cloudflare. Verify / and /app.js return 404, then open https://PROJECT.pages.dev/PRIVATE_PATH/ including the trailing slash. Check the noindex and no-referrer headers, styles, letter search and clue search. Keep the full URL out of public issues and CI.

## Roll back the website

In Cloudflare Pages → Deployments choose a verified previous production deployment with the same privacy controls and select Rollback. Verify both root and private path again. Revert the source change through review before the next release. Never restore a historic build containing dictionary data.

## Supabase

Rolling back the website leaves data unchanged. The [initial import](../database/README.md) requires an empty schema setup. For an existing database, each change needs a tested migration plan, a verified backup or other proven recovery path and an approved target project. Test [read access and permissions](testing.md#database-checks) in isolation. Document how old and new clients work during the transition. On failure, pause further writes and follow the recovery plan for that change.
