# Web area

Read the [shared instructions](../AGENTS.md), [web guide](README.md) and [interfaces](../contracts/README.md). Run commands from the repository root.

- Only `web/public/` ships as app content to Cloudflare Pages. Keep build tools, contributor instructions and tests outside that directory.
- Keep UI labels, clue content and example searches in Swedish. Keep documentation in English.
- Coordinate shared formats and generated files with ingestion and database contributors. Preserve search by letters alone and the Supabase clue lookup.
- Run `npm test` and the [browser checks](../handbook/ci.md). Test under the Pages subpath and in the offline build. Release instructions are in the [deployment guide](../handbook/deployment.md).
