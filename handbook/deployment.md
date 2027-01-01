# Release and rollback guide

## Automatic releases from GitHub

Use [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) in a new Pages project. The temporary workers.dev upload is independent. A Direct Upload project cannot be converted to Git integration. No Cloudflare token in GitHub or local release command is needed.

1. In Workers & Pages create a **Pages** application and choose **Connect to Git** or **Import an existing Git repository**. Use the personal GitHub account Tursut and limit the installation to Tursut/Kryssklart.
2. Select production branch `main`, preset **None**, repository root (leave root directory blank), command `npm run build`, output directory `dist`. Set `NODE_VERSION=24`. Never use the repository root or web/public as the output directory.
3. Before the first deployment set the **Production** secret `KRYSSKLART_PREVIEW_PATH` to the 43-character directory name from the temporary ZIP, without slashes. Leave `KRYSSKLART_SITE` unset. Do not copy secrets to Preview environments. In branch controls enable automatic production deployments and disable preview branch builds. Here Production means the main branch, including while it serves an unlisted test.
4. Save and deploy. Open the assigned pages.dev hostname followed by the secret path and a trailing slash. Check that / and /app.js give 404 and the unlisted page has noindex and no-referrer. Verify both search modes and check the commit under Deployments. Anyone with the full link can open it. Keep logs, URLs, build folders and screenshots private. Test queries and reports can reach real Supabase data.

The required GitHub check protects main before merge. Pages builds independently on a push to main. It checks the Cloudflare branch and commit, runs the Node suite and assembles a fresh dist from committed web/public blobs. Failed builds leave the prior deployment in place. Check Cloudflare deployment status separately from Actions. Do not rely on an Actions email for Pages failures.

## Browser security checks (#67)

[The build](../web/pages.mjs) writes a single `/*` rule to [Cloudflare Pages _headers](https://developers.cloudflare.com/pages/configuration/headers/). It covers static responses. Redirects take precedence and Pages Functions must set their own headers. The local Python server, standalone HTML, old GitHub Pages site and separate Worker do not apply this file. Keep each line under the 2,000-character limit.

- CSP defaults to denying resources. Only same-origin scripts, styles, fonts and images are allowed. Inline scripts, workers, embedded content, base URL changes and native form submissions are blocked. The UI handles forms in JavaScript. External source links remain normal navigations.
- Both builds allow connections to the two search RPCs and the voluntary report RPC on the configured Supabase project. Only the public build adds `observe_search` and EU Mixpanel tracking. Both delivery paths still check for `https://kryssklart.se/` and privacy signals in the browser, including when the public build is served on pages.dev. CSP cannot enforce API access or prevent copying.
- Keep `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`. Before enabling any Cloudflare feature that injects scripts, review its privacy impact and test compatibility. Avoid broad script exceptions.

### Verify each authorized deployment

1. Run [local checks](ci.md#reproduce-the-checks-locally) first. After deployment, open a fresh browser profile with cache disabled. In Network inspect the HTML, app.js, stylesheet and a missing URL. Compare the effective policies and revision with the matching build. Check JavaScript and CSS MIME types. While unlisted, confirm a 404 at the root and `noindex` on all responses. Keep test paths, request logs and screenshots private.
2. Check both search tabs with synthetic queries, expand the source credits and follow a license or attribution link. Confirm no Referer header and no unexpected policy errors. Test the report dialog without submitting real data. Confirm no statistics on unlisted paths and pages.dev. At launch repeat on the apex with DNT and GPC separately. Each should suppress both analytics destinations while searches work. In a clean profile without either signal verify expected traffic to the two approved endpoints.
3. For the domain switch in [#54](https://github.com/Tursut/Kryssklart/issues/54), confirm registrar control, Cloudflare zone ownership, DNS and certificate coverage before switching traffic. Verify HTTP redirects to HTTPS on the intended host, the canonical URL and the indexing rules for the selected mode. Do not send private paths over HTTP. Evaluate HSTS separately once HTTPS and rollback are reliable. Do not preload or cover subdomains without verifying them.
4. If browser protections break a required flow, [roll back](#roll-back-the-website) to a verified deployment in the same mode. Review the failing directive, update the minimum required sources and rerun checks. Record only the revision, mode, browser, pass/fail summary and remaining checks in [#67](https://github.com/Tursut/Kryssklart/issues/67).

## Launch at kryssklart.se (separate owner decision)

- Add the domain to the same Cloudflare account on the Free plan. Review existing DNS including mail, TXT records and DNSSEC with the registrar before changing nameservers. Use the two nameservers assigned by Cloudflare and wait for **Active**. Review the [apex domain requirements](https://developers.cloudflare.com/pages/configuration/custom-domains/).
- In the Pages project select **Custom domains** → **Set up a custom domain** → `kryssklart.se`. Check for conflicting records and Worker routes first. Wait for active TLS. While still unlisted, verify the private path works on the new host and the root returns 404.
- **Only at launch**, remove `KRYSSKLART_PREVIEW_PATH` in Production and set `KRYSSKLART_SITE=kryssklart.se`. Trigger a fresh deployment of current main. Missing or conflicting settings stop the build. The public build serves the app at / with a canonical URL. It is also reachable on pages.dev. Configure a hostname redirect if desired.
- Verify HTTPS, both searches, privacy controls, error reporting and expected analytics at the apex. The new client allows search observations and Mixpanel only at https://kryssklart.se/ with privacy checks. Coordinate the [health mode switch](ci.md#availability-and-search-alerts) with this deployment. Verify both the live revision and a manual health run. Old deployments may retain previous links.

## Search visibility at launch

**While unlisted**, the build returns 404 for the root, `/robots.txt` and `/sitemap.xml`. Cloudflare may serve a managed robots file on the custom domain. Inspect the effective response separately. Verify `noindex` in the HTML and the X-Robots-Tag header. Do not submit a test URL to search engines or link preview tools. An unlisted link is accessible to anyone who has it. The former GitHub Pages address returned 404 during preparation of #54. Leave the test build without a canonical link and keep any working public address unchanged until launch.

**After the owner approves launch**, use the public build settings above and check the following.

1. Confirm the certificate is valid and `https://kryssklart.se/` returns 200. Verify HTTP and any configured alternatives such as `www` redirect permanently to the HTTPS address. Check the public pages.dev alias. Redirect duplicate homepages where possible. Test old links including `https://tursut.github.io/Kryssklart/`. A redirect from GitHub Pages requires control of that host. If unavailable, update incoming links you control, including the repository README. Never redirect private paths or forward search terms.
2. View the initial HTML with JavaScript off. Check the title, description, Swedish instructions, stylesheet and logo. The page and response headers must allow indexing. The canonical link and `og:url` must point to the same clean homepage even with a query string. Check that the absolute sharing image URL serves a PNG. Re-enable JavaScript and try both search modes.
3. Check the [crawler rules](#crawler-rules) at the domain root. Verify `/sitemap.xml` returns XML with just the canonical homepage. Never list results, query strings, data files or test paths.
4. In [Google Search Console](https://search.google.com/search-console/about), verify the domain property using the DNS TXT record Google supplies. Submit the public sitemap, inspect the homepage and run the live URL test. Request indexing once it passes. Check the Google-selected canonical after indexing. Monitor impressions and clicks for relevant Swedish queries. Indexing and the displayed snippet are up to the search engine.

If reverting to unlisted mode, follow [rollback](#roll-back-the-website), recheck the 404 and noindex protections and review cached results and old deployments separately. Removing a sitemap does not remove a page from search.

## Crawler rules

[Pages](../web/pages.mjs) generates `/robots.txt` only for the public build. The unlisted build omits the file and keeps both `noindex` directives readable. Never list a private path in crawler rules. The local source server and standalone file do not generate the policy.

- The wildcard allows search, links, citations, user visits and rendering resources. This includes Googlebot, bingbot and OAI-SearchBot. [OpenAI](https://developers.openai.com/api/docs/bots) distinguishes ChatGPT search from GPTBot training and user-triggered ChatGPT-User visits, which may ignore robots.txt.
- A separate group asks GPTBot and [Common Crawl](https://commoncrawl.org/ccbot) to skip this site. Their specific rules take precedence over the wildcard. Keep JavaScript, CSS, fonts and images accessible to search engines. See [Google's matching rules](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec).
- There are no dedicated dictionary downloads or result paths to exclude. Neither build bundles the word list or `synlex.js`. The Synlex license is public. Search fragments never reach Pages. Both searches request pages of up to 12 answers from Supabase on a different host.
- [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309.html) applies at the root of each scheme, host and port. The old GitHub Pages project could only use `https://tursut.github.io/robots.txt`, with any restrictions scoped to `/Kryssklart/`. A project subdirectory file has no effect. Do not change rules for sibling projects. Check pages.dev separately if it still serves content.

Rules are voluntary. They cannot stop copying, govern GitHub or control Supabase. Keep [server quotas and pagination](../database/search/README.md#search-limits-upgrade-63), verify throttling separately and review any new public exports, licenses and offline behavior before changing data distribution.

### Check the delivered policy

1. Run `npm test` to check both build modes. For a locally generated public build, run `python3 web/checks/robots.py < dist/robots.txt` from the repository root, substituting the actual build directory. This uses synthetic URLs and makes no requests.
2. Only after launch, run `curl -fsS -D - -o /tmp/kryssklart-robots.txt https://kryssklart.se/robots.txt`. Verify HTTP 200 without redirects or challenges and a UTF-8 `text/plain` body. Run `python3 web/checks/robots.py < /tmp/kryssklart-robots.txt` and compare the file with the built version.
3. Check [Cloudflare managed robots.txt](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/) and bot access settings if the delivered rules differ or search crawlers cannot fetch assets. Cloudflare can prepend rules or block requests independently. Verify actual rendering in Search Console. If necessary restore the previous policy in the same deployment mode and allow for crawler caches.

## Retire the old hosts

After the Cloudflare check on main succeeds, verify the live revision and unlisted protections. [Configure the GitHub health secret](ci.md#availability-and-search-alerts). Unpublish the old GitHub Pages site in repository Settings → Pages, preserving the protected gh-pages branch and history. Disable the temporary Worker's workers.dev route and preview URLs in its settings and check that the former address no longer serves the app. Do not remove the Git-connected Pages project. Retiring the old hosts does not launch the apex.

## Manual fallback for a separate unlisted Direct Upload project

Use Node 24 and run `npm ci --ignore-scripts`. Create an ignored .env.cloudflare file at the repository root with these values:

```dotenv
KRYSSKLART_PREVIEW_PATH=<private path segment>
CLOUDFLARE_ACCOUNT_ID=<personal Cloudflare account ID>
CLOUDFLARE_PAGES_PROJECT=<dedicated Direct Upload project name>
```

Reuse the 43-character directory name in the original test package without slashes. For a new link generate once with `node -p "require('node:crypto').randomBytes(32).toString('base64url')"`. Save it privately for subsequent deployments. Rotating the path does not revoke previous deployment URLs. Remove obsolete deployments separately if required.

### Publish and verify

- Dashboard upload requires only the path setting. From reviewed main run `npm test` and `npm run build:pages`. Select Workers & Pages → Create application → Pages → Direct Upload. Upload the printed upload-* folder containing 404.html, _headers and the private directory. Selecting only the inner directory exposes the app at the root. Never upload the repository or the entire pages-build directory.
- For CLI deployment run `npx wrangler login` and `npx wrangler whoami`. Verify the personal account. If the project does not exist yet, run `npx wrangler pages project create PROJECT_NAME --production-branch main` with the intended account selected. The .env.cloudflare settings are loaded by the npm scripts only.
- Review CI and run `npm run test:browser`. Run `npm run deploy` from clean main with origin https://github.com/Tursut/Kryssklart.git. It runs Node tests, checks HEAD against fetched origin/main and uploads a fresh temporary build via locked Wrangler. Both build commands read committed blobs and omit .nojekyll.
- Check the deployed commit in Cloudflare. Verify / and /app.js return 404, then open https://PROJECT.pages.dev/PRIVATE_PATH/ including the trailing slash. Check the noindex and no-referrer headers, styles, letter search and clue search. Keep the full URL out of public issues and CI.

## Roll back the website

Pause automatic deployments before rollback and restore the intended Production variables for the next build. In Cloudflare Pages → Deployments choose a verified previous production deployment with the same privacy controls and select Rollback. Verify both root and private path again. Revert the source change through review before the next release. Never restore a historic build containing dictionary data.

## Supabase

Rolling back the website leaves data unchanged. The [initial import](../database/README.md) requires an empty schema setup. For an existing database, each change needs a tested migration plan, a verified backup or other proven recovery path and an approved target project. Test [read access and permissions](testing.md#database-checks) in isolation. Document how old and new clients work during the transition. On failure, pause further writes and follow the recovery plan for that change.
