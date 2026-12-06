# Sanity CMS for the Arc Wellness blog

- **Part A**: setup a person does in Sanity, GitHub, Netlify and Cloudflare.
- **Part B**: the implementation prompt for Cursor, split into three PRs.

This repository is **public**. Never commit tokens, drafts or dataset exports.

## How it works

| | Staging | Production |
|---|---|---|
| Site | Netlify | GoDaddy static export, `https://arcwellness.net` |
| Code branch | `staging` | `main` |
| Sanity dataset | `staging` | `production` |
| Used for | Developers testing fields, imports and code | The SEO team's real posts |
| Future-dated posts | Shown | Hidden until their date (America/Chicago) |
| On Publish | Runs `deploy-staging.yml` | Runs `publish-content.yml` (no approval) |
| Code changes | PR into `staging` | PR `staging` → `main`, then the existing approval |

The SEO team writes **once, in the `production` dataset**. They check a draft with
"Open preview", which shows it on the Netlify site in the real design. They do not
write in staging and copy across.

Each build downloads published posts and images from Sanity into local files. The
site reads those files, so visitors never depend on Sanity being online.

---

# Part A: Setup by a person

## Before PR 1 is tested

1. **Create the Sanity project.** At <https://www.sanity.io/manage>, use a company-owned
   account. Create an organization (e.g. Ensemble) and a project named `Arc Wellness`.
   Note the **project ID** (not a secret).
2. **Create two datasets**, `staging` and `production`, both with **public** visibility.
   Public means published posts are readable through Sanity's API, including published
   posts with a future date. Drafts are not public.
3. **Check the plan.** New projects start with a trial of paid features. Confirm the
   project moves to Free afterwards, and do not rely on trial-only features.
4. **Create two API tokens** (project → API → Tokens). Store them in a password manager.
   - `arc-preview-read`: Viewer permission, for draft previews.
   - `arc-import-write`: Editor permission, for the one-time import. Delete after launch.
5. **Create local env files** from the `.env.example` files Cursor adds. Never commit them.

## Before PR 2 is tested on staging

6. **GitHub → Settings → Environments → `staging` → Variables:**

   | Variable | Value |
   |---|---|
   | `CONTENT_SOURCE` | `sanity` |
   | `SANITY_PROJECT_ID` | project ID |
   | `SANITY_DATASET` | `staging` |
   | `CMS_INCLUDE_FUTURE` | `true` |
   | `CMS_MIN_POSTS` | `15` |

7. **Netlify → Environment variables** (needed while the site is running):
   `SANITY_PROJECT_ID`, `SANITY_API_READ_TOKEN` (the `arc-preview-read` token),
   `ARC_ADMIN_USERNAME`, `ARC_ADMIN_PASSWORD`, `ARC_ADMIN_SESSION_SECRET`.
   Use a long random password and secret. Share the login with the SEO team for previews.
8. **Deploy the Studio** from `studio/`: `npx sanity login`, then `npx sanity deploy`.
   Choose a hostname such as `arc-wellness`.
9. **Import into `staging`** using the commands Cursor documents, dry run first.

## Before production launch (PR 3)

10. **GitHub → Settings → Environments → `production` → Variables:** the same names, with
    `SANITY_DATASET=production` and `CMS_INCLUDE_FUTURE=false`.
    Keep `CONTENT_SOURCE=json` until launch.
11. **Create a fine-grained GitHub token** for the webhooks: this repository only, with
    **Actions: Read and write** and nothing else. Prefer a company service account, and
    set a reminder before it expires. Sanity project administrators may be able to see it,
    which is why it must not have Contents access.
12. **Create two Sanity webhooks** (project → API → Webhooks). Free allows two.

    | | Staging | Production |
    |---|---|---|
    | Dataset | `staging` | `production` |
    | URL | `https://api.github.com/repos/Ensemble-Digital-Labs/ArcWellnessWebsite/actions/workflows/deploy-staging.yml/dispatches` | `https://api.github.com/repos/Ensemble-Digital-Labs/ArcWellnessWebsite/actions/workflows/publish-content.yml/dispatches` |
    | Projection | `{"ref": "staging"}` | `{"ref": "main"}` |

    Both: trigger on create, update and delete; filter `_type in ["post", "redirect"]`; method POST;
    drafts and versions **off**; headers `Authorization: Bearer <token>` and
    `Accept: application/vnd.github+json`. Leave the production one **disabled** until launch.
13. **Fix page caching.** The live homepage and sitemap are sent with a one-year browser
    cache, although `.htaccess` asks for HTML to be rechecked. In Cloudflare, check
    Caching → Browser Cache TTL and set it to "Respect Existing Headers"; also check Cache
    Rules. If GoDaddy controls Cloudflare, ask its support. Confirm with:
    `curl -sI https://arcwellness.net/library/education/`

## Launch day

1. Stop adding posts to `data/insights-entries.json`.
2. Import into `production` (dry run first) and check all posts in the Studio.
3. Set the production variable `CONTENT_SOURCE=sanity`.
4. Merge `staging` → `main` and approve the deploy as usual.
5. Compare the live posts, listing and sitemap with the previous version.
6. Enable the production webhook. Publish one small edit and confirm it goes live.
7. Invite the SEO manager. On Free, anyone who edits is an Administrator.
8. Delete the `arc-import-write` token.

**Rollback:** disable the production webhook, set `CONTENT_SOURCE=json`, then run
`Deploy production` and approve it. Posts written only in Sanity will not appear until
you switch back.

---

# Part B: Prompt for Cursor

Give Cursor this file and say: *"Read docs/SANITY_CMS_PLAN.md. Implement PR 1 from Part B
only, then stop."* Repeat for PR 2 and PR 3 after each is reviewed and merged.

## Role and rules

You are adding Sanity as the blog CMS for this Next.js 16 site.

- Follow `.cursor/rules/git-workflow.mdc`. Branch from up-to-date `staging`, PR into
  `staging`, and do not commit, push or open a PR until asked.
- Read the relevant guides in `node_modules/next/dist/docs/` before writing Next.js code.
  Check current official docs for Sanity rather than relying on memory.
- Implement one PR at a time. Use `npm`, and pin new GitHub Actions to a commit SHA.
- Do not change blog design, URLs, metadata or structured data output.
- Do not run an import, deploy the Studio, or change remote settings. A person does that.
- Never put a token in client code, a `NEXT_PUBLIC_*` variable, logs or a commit.
- If the code contradicts this plan, stop and explain before continuing.

## Current state

- `data/insights-entries.json` holds 22 entries, all `kind: "blog"` with a structured
  `article`. Types are in `src/content/pages/insights.ts`.
- `src/lib/insightsStore.ts` reads that file synchronously. The listing, article page and
  sitemap all use it, and filter through `src/lib/publishedBlogSlugs.ts`.
- Text uses two inline markers: `**bold**` and `[label](url)`.
- `npm run build` is used by CI and Netlify. `npm run build:godaddy` runs
  `scripts/build-godaddy-static.mjs`, which calls `next build` **directly** and moves
  `src/app/admin` and `src/app/api` aside, because the static export has no server.
- `deploy-production.yml` waits for approval, builds, then uploads `out/` with
  `lftp mirror --reverse --delete`. **Missing content in a build is deleted from the live site.**
- `.gitignore` ignores `/scripts/*` (with exceptions), all `.env*`, and only the root
  `/node_modules`. Add the exceptions and ignores that new files need.

## Architecture to implement

Use a **build-time snapshot**, not runtime fetching on public pages:

1. `npm run content:sync` runs before both builds.
2. With `CONTENT_SOURCE=json` (the default for local development and PR CI only), it uses
   the committed JSON unchanged.
3. With `CONTENT_SOURCE=sanity`, it fetches published posts, converts them to
   `InsightEntry[]`, downloads images, and writes a git-ignored snapshot.
4. `getInsightEntries()` stays synchronous and reads the selected source.

Put the Sanity-to-`InsightEntry` conversion in one pure module, shared by the sync script
and the preview page. Use `tsx` if scripts need to import TypeScript.

---

## PR 1: Studio, content model and import

Branch: `feature/sanity-studio`. This must not change the website's output.

### Studio
- Create a standalone TypeScript Studio in `studio/` with its own `package.json` and
  lockfile, so it can move to a shared Ensemble repository later.
- Add two clearly labelled workspaces, `Production` (first) and `Staging`, using the same
  schema and the two datasets. Make it hard to confuse them.
- Exclude `studio/` from the root `tsconfig.json` and ESLint config. Ignore its
  `node_modules`, build output and env files.

### Schema
- Create a `post` document covering **every** field of `InsightEntry`, including those used
  by only a few posts. Derive the legacy flat `body` with `flattenInsightArticle` where
  possible instead of showing it to editors.
- Group fields as Content, Sections, FAQ, SEO and Advanced. Use plain-English labels and
  help text. Put schema overrides and medical metadata under Advanced.
- Use a `date` field for `publishedAt`, and convert it to the existing display format
  (`04 Dec 2026`) without timezone shifts. Explain in its help text that a future date
  holds the post back on the live site until that day.
- Where existing content contains bold or links, use rich text limited to paragraphs, bold
  and links. Disable headings, lists and embeds there. Use plain text elsewhere.
- Model a section's list as optional, with three choices: bullets, cards or compare.
  Card bodies can be prose or bullets. Sanity does not allow arrays directly inside arrays.
- Use Sanity image fields with required alt text.
- Validate required fields, unique slugs matching the existing pattern, and link targets
  (site paths, `https:`, `mailto:`, `tel:` only). Warn, but do not block, on long SEO titles
  and descriptions. Warn that changing a live slug needs a redirect for the old URL.

- Create a `redirect` document for old blog URLs, with an old slug and a destination: either
  a reference to a post or a site path. Accept only a plain slug for the source (always under
  `/blogs/`), never a pattern. Reject duplicate sources and redirects to themselves.
- Before **unpublish** or **delete**, show the editor which published posts still link to this
  one, by title, and suggest adding a redirect first. Warn, but let them continue, because
  urgent removals must not be blocked. Recommend unpublish over delete. Keep Sanity's normal
  behaviour for both actions.

### Conversion and import
- Write the shared converter from a Sanity post to `InsightEntry`.
- Write an import script for `data/insights-entries.json` that:
  - requires an explicit `--dataset` and defaults to a dry run; writing needs `--apply`;
  - uses stable document IDs from entry IDs. IDs must not contain `.`, because Sanity
    treats those as non-public;
  - uploads each unique image once, ignoring `?v=` query strings;
  - refuses to overwrite existing posts unless `--replace` is passed;
  - imports all entries as published. The date rule in PR 2 hides future ones.
- Add a round-trip test: JSON → Sanity shape → converter → JSON. All 22 entries must match
  exactly, apart from image URLs. List any other unavoidable difference for approval.

### Acceptance
- `npm run build` and `npm run lint` give the same result as on `staging`.
- The Studio builds and type-checks, and the round-trip test passes.
- `studio/README.md` covers local use, deploying, importing, and copying production content
  to staging.

---

## PR 2: Website reads from Sanity, plus draft previews

Branch: `feature/sanity-content-source`.

### Content sync
- Add `content:sync` and run it from **both** `npm run build` and
  `scripts/build-godaddy-static.mjs`. Make sure `npm run dev` also works on a fresh clone.
- Fetch from the API directly, not Sanity's CDN, so a just-published edit is included. Use
  the published perspective, a fixed API version, and no token.
- Download images to a git-ignored folder under `public/assets/insights/`. Request WebP at a
  sensible maximum width, never enlarged. Name files by asset hash and size, because assets
  are cached for a year. Public pages must not load images from Sanity.
- With `CMS_INCLUDE_FUTURE` not `true`, exclude posts dated after today in
  **America/Chicago**. Accept an injectable "now" for tests.
- **Fail the build** with a message naming the post and field if: the request or an image
  download fails, config is missing, a post is invalid, slugs repeat, or fewer than
  `CMS_MIN_POSTS` remain. Never fall back silently to old or empty content.

### Site
- In Sanity mode, ignore `PUBLISHED_BLOG_SLUGS`; being published and due is enough. Keep the
  list for JSON mode. Put this rule in one place and use it on the listing, article page,
  metadata and sitemap.
- Unknown slugs must return a 404 on both hosts. Make sure a Netlify function can read the
  snapshot if it needs to.
- Escape `<` in the JSON-LD output, because the content now comes from a CMS.

### Redirects and broken links
- Include redirects in the content snapshot. Generate permanent (301) redirects for both
  hosts: rules in the built copy of `.htaccess` for GoDaddy, and Next.js redirects for Netlify.
  Handle URLs with and without a trailing slash. Never edit the committed `.htaccess` at build
  time, and keep its existing redirects, which take priority.
- Place the generated rules before the trailing-slash and clean-URL rules. Validate and escape
  every value, because one malformed rule can take down the whole site.
- Ignore a redirect while its old URL is still a live post, so an editor can add the redirect
  first and then unpublish. Also skip it, with a warning, if its destination is not live or it
  forms a loop. Point redirect chains straight at the final destination.
- Check every internal `/blogs/…` link in the published posts. Report links to missing posts,
  naming the post and the link, in the build log and workflow summary. Links covered by a
  working redirect are fine. This is a **warning, not a build failure**.

### Draft preview (Netlify only)
- Add a dynamic page under `src/app/preview/` that shows a post by document ID, using the
  existing `InsightDetailContent`, with a visible "Draft preview" banner.
- Accept only `staging` or `production` as the dataset, defaulting to `production`. Validate
  the document ID and pass it as a query parameter, never by building a query string.
- Require the existing admin session (`isAdminAuthenticated`). Otherwise redirect to
  `/admin/login?next=…`. Make the login accept only same-site paths in `next`.
- Fetch on the server with `SANITY_API_READ_TOKEN`, using the drafts perspective. Never cache
  it. Mark it `noindex`. Show a helpful message when a draft is incomplete.
- Allow `cdn.sanity.io` images for this project only.
- Move `src/app/preview` aside in `scripts/build-godaddy-static.mjs`, like `admin` and `api`.
- Add an "Open preview" action in the Studio that opens the page in a new tab with the right
  ID and dataset. Configure the site URL through a Studio env variable.

### Workflows
- Pass the GitHub environment variables from Part A into the build steps of
  `deploy-staging.yml` and `deploy-production.yml`.
- `scripts/build-godaddy-static.mjs` and both deploy workflows must **fail if
  `CONTENT_SOURCE` is not set explicitly** to `json` or `sanity`. A silent `json` default
  would let a code deploy remove every post that exists only in Sanity. Only local
  development and PR CI may default to `json`.
- Keep PR CI on `CONTENT_SOURCE=json`, so it needs no Sanity access. Run the tests there.

### Acceptance
- JSON mode produces the same blog pages as before.
- Sanity mode, using the imported staging dataset, matches JSON mode for text, metadata,
  JSON-LD and sitemap URLs, apart from image URLs.
- Tests cover the date rule around midnight Chicago time and each build-failure case.
- Tests cover redirects (live source, missing destination, loop, chain, unsafe input) and the
  broken-link report. Generated rules pass an Apache configuration check in CI.
- The GoDaddy `out/` folder contains no preview or admin pages, no token, and no
  `cdn.sanity.io` URLs. The script's final zip step needs the `zip` command, which Windows
  often lacks, so verify the full script on Linux or in CI.
- A signed-out visitor cannot see a draft.

---

## PR 3: Publish to GoDaddy without approval

Branch: `ci/sanity-publish`.

### Track which code is live
- After a successful upload, `deploy-production.yml` writes `deploy-info.json` to the server
  with the commit SHA and a hash of the content snapshot (posts and redirects). Upload it **last**, and exclude it
  from the mirror so `--delete` does not remove it.
- Make `lftp` stop and return a failure when any command fails. The current command may
  report success after a failed transfer.

### `publish-content.yml`
- Triggers: `workflow_dispatch` (called by Sanity) and a daily `schedule` shortly after
  midnight in Chicago all year round, so future-dated posts appear on their day.
- Run only from `main`, with the `production` environment and read-only permissions.
- **Never publish unapproved code.** Read the live SHA from `deploy-info.json` over FTP, not
  HTTPS, which may be cached. Validate its format and confirm it is an ancestor of
  `origin/main`. Check out and build **that commit**, not the latest `main`. If the file is
  missing or invalid, fail and explain that a normal approved deploy must run first.
- Exit early with a clear message if `CONTENT_SOURCE` is not `sanity`.
- On scheduled runs, skip the build and upload when the content hash matches the live one.
- Then run the GoDaddy build, upload the same way, and update `deploy-info.json` last. Share
  the upload logic between both workflows. Because this workflow checks out an older commit,
  make sure the upload script comes from a known, compatible version.
- Write a summary with the code SHA, post count and result.

### Prevent overlapping uploads
- Put the production deploy job and this job in one **job-level** concurrency group, with
  `cancel-in-progress: false` and `queue: max`, so a blog publish cannot cancel a waiting
  code deploy. The approval job must stay outside the group.
- Read the live SHA and fetch content **inside** the locked job. Otherwise a publish that
  waited behind a code deploy would put the old code back.
- Combine bursts of publishes so that ten quick edits do not cause ten full uploads, while
  the final edit always goes live.

### Other
- Add a no-cache rule for `.xml` and `deploy-info.json` in `deploy/godaddy/.htaccess`.
- Add a weekly backup of **published** production content, redirects and images as a workflow artifact.
  This repository is public, so it must not include drafts or use a token.
- Update `docs/DEPLOYMENT.md` with both environments, the variables, launch, rollback, token
  renewal and what to do when a publish fails. Note that GitHub can disable scheduled
  workflows in public repositories after 60 days without activity.
- Add a one-page, non-technical `docs/BLOG_EDITOR_GUIDE.md`: write, preview, publish, set a
  future date, edit, unpublish, redirect an old URL, and who to contact if a post is not live after 30 minutes.

### Acceptance
- With unapproved commits on `main`, a content publish still builds the approved commit.
- A failed or undersized content sync uploads nothing.
- A publish during a code deploy waits, then uses the new code.
- A normal code deploy still requires approval.
- A code deploy after launch keeps posts that exist only in Sanity, and does not bring back
  posts that were unpublished there.

---

## Not in these PRs

- Removing `/admin/insights`, its API routes, the JSON file and the slug list. Do this after
  about two weeks of stable use. Keep `/admin/review`, the login and the preview page, and
  change the login's default destination.
- Uploading only changed files, and encrypted FTP (the current upload turns encryption off).
  Both are worthwhile, but change them separately from the CMS launch.
