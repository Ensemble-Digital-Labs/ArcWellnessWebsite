# Arc Wellness Sanity Studio

Standalone Studio for the Arc Wellness blog. Two workspaces share one schema:

1. **Production** — SEO team's live dataset (`production`)
2. **Staging** — developer testing (`staging`)

With `CONTENT_SOURCE=sanity`, builds sync published posts into `data/cms-snapshot/`.
Local/PR CI default to `CONTENT_SOURCE=json` (committed JSON).

Set `SANITY_STUDIO_PREVIEW_URL` to the Netlify staging origin (no trailing slash) so
**Open preview** opens `/preview?id=…&dataset=…` (admin login required).

## Local use

1. Copy `.env.example` to `.env` and set `SANITY_STUDIO_PROJECT_ID`.
2. Install and run:

```bash
cd studio
npm install
npm run dev
```

Open the URL Sanity prints (usually `http://localhost:3333`). Use the workspace switcher — **Production** is listed first. Prefer Staging while testing schemas and imports.

```bash
npm run typecheck
npm run build
```

## Deploy the hosted Studio

```bash
npx sanity login
cd studio
npm run deploy
```

Choose a hostname such as `arc-wellness`. Set the same `SANITY_STUDIO_PROJECT_ID` in the hosted Studio environment if prompted.

## Import posts from the site JSON

From the **repo root** (not `studio/`):

```bash
# Dry run against staging (default)
npm run content:import -- --dataset staging

# Write to staging
npm run content:import -- --dataset staging --apply

# Overwrite existing documents
npm run content:import -- --dataset staging --apply --replace
```

Requires root `.env` (see repo `.env.example`):

- `SANITY_PROJECT_ID`
- `SANITY_API_WRITE_TOKEN` — the `arc-import-write` Editor token (delete after launch)

Import uses stable document IDs from each entry's `id`, uploads each unique image once (ignores `?v=`), and publishes all posts. Future dates are filtered at build time in PR 2.

## Copy production content to staging

After both datasets exist:

```bash
# Export published production documents (run while logged in)
npx sanity dataset export production production.tar.gz --api-version 2025-01-01

# Import into staging (overwrites staging dataset content)
npx sanity dataset import production.tar.gz staging --replace
```

Or re-run the JSON import against `--dataset staging`.

## Round-trip test

From the repo root:

```bash
npm run test:sanity-roundtrip
```

Compares JSON → Sanity shape → `InsightEntry` for all 22 posts. Image URLs are ignored. Legacy flat `body` is compared against `flattenInsightArticle(article)` because Studio does not edit `body`.
