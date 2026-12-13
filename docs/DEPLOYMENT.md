# Arc Wellness — Deployment

## Branch flow

| Branch | Deploys to | How |
|--------|------------|-----|
| `development` / feature branches | Nowhere | Code only — **no** Netlify auto-deploy |
| `staging` | Netlify (preview/staging site) | PR into `staging` → review approval → merge → **GitHub Actions** (`Deploy staging`) |
| `main` | GoDaddy (`https://arcwellness.net`) | PR into `main` → review approval → merge → Actions issue approve/deny → SSH/rsync |

Canonical staging branch name is lowercase **`staging`**.

SEO blog content lives in Sanity. Editors write in the **Production** dataset and preview drafts on Netlify. They do not copy posts from Staging → Production. See [BLOG_EDITOR_GUIDE.md](./BLOG_EDITOR_GUIDE.md) and [SANITY_CMS_PLAN.md](./SANITY_CMS_PLAN.md).

## Naming conventions

Enforced by Cursor rule [`.cursor/rules/git-workflow.mdc`](../.cursor/rules/git-workflow.mdc) and GitHub Actions checks:

| Kind | Format | Example |
|------|--------|---------|
| Start work | Always branch from up-to-date `staging`; never commit on `staging`/`main` | `git checkout -b feature/…` |
| Branch → `staging` | `feature\|bugfix\|hotfix\|chore\|docs\|ci/<kebab>` or `development` | `feature/hero-cta` |
| Branch → `main` | only `staging` | `staging` |
| Commit | `type(scope): summary` | `feat(nav): add sticky header` |
| PR title | `[TICKET] type(scope): description` | `feat: add staging Netlify deploy` |

PR body template: [`.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md).

## Stop Netlify auto-deploy from `development` (required)

Pushes to `development` must **not** publish to Netlify. Only Actions after a merge to `staging` should.

On the Netlify project (`9522cc14-708a-426a-b7bd-9af209c0e7fd`):

1. **Project configuration** → **Build & deploy** → **Continuous Deployment**
2. **Unlink** the GitHub repo, or disable automatic deploys / stop builds so Git pushes do nothing
3. Confirm a push to `development` does **not** start a Netlify deploy

Prefer CLI-only publishes so `Deploy staging` owns the site.

## GitHub Actions workflows

| Workflow | Trigger | What it does |
|----------|---------|--------------|
| `CI (PR)` | PR → `staging` or `main` | `npm ci` + `npm run build` (`CONTENT_SOURCE=json`) |
| `Deploy staging` | Push to `staging`, or Sanity staging webhook (`workflow_dispatch`) | Netlify CLI `deploy --build --prod` |
| `Deploy production` | Push to `main` | Issue approval → `build:godaddy` → SSH/rsync `out/` + `deploy-info.json` |
| `Publish content` | Sanity production webhook (`workflow_dispatch`) + daily Chicago schedule | Rebuild GoDaddy from **live approved code SHA** + fresh Sanity content (no new code approval) |
| `Backup CMS content` | Weekly + manual | Artifact of published production posts/redirects/images (no drafts, no token) |

`Deploy production` (upload job) and `Publish content` share concurrency group `godaddy-production` so they never upload at the same time. Approval stays outside that group. Bursts of Studio publishes are coalesced (~90s) so only the last edit in a burst uploads.

### Staging environment

GitHub → **Settings → Environments → staging**

**Secrets**

- `NETLIFY_AUTH_TOKEN` — Netlify personal access token
- `NETLIFY_SITE_ID` — Netlify project/site ID

**Variables**

| Variable | Typical value |
|----------|----------------|
| `CONTENT_SOURCE` | `sanity` |
| `SANITY_PROJECT_ID` | Sanity project ID |
| `SANITY_DATASET` | `staging` |
| `CMS_INCLUDE_FUTURE` | `true` |
| `CMS_MIN_POSTS` | `15` (or current floor) |

### Production environment

GitHub → **Settings → Environments → production**

**Secrets**

- `SSH_HOST` — full cPanel SSH hostname (e.g. `p3plzcpnl….prod.phx3.secureserver.net`)
- `SSH_USER` — cPanel username
- `SSH_KEY` — private deploy key (no passphrase; public key in server `~/.ssh/authorized_keys`)
- `SSH_KNOWN_HOSTS` — pinned host key line(s) from `ssh-keyscan -t ed25519,rsa $SSH_HOST` (Actions uses `StrictHostKeyChecking=yes`)
- `REMOTE_DOCROOT` — absolute site path (e.g. `/home/USER/public_html/arcwellness.net`)

Connectivity smoke:

```bash
ssh-keyscan -t ed25519,rsa "$SSH_HOST"
ssh -i ~/.ssh/arcwellness-deploy $SSH_USER@$SSH_HOST "ls $REMOTE_DOCROOT | head"
```

**Variables**

| Variable | Typical value |
|----------|----------------|
| `CONTENT_SOURCE` | `json` until launch, then `sanity` |
| `SANITY_PROJECT_ID` | Sanity project ID |
| `SANITY_DATASET` | `production` |
| `CMS_INCLUDE_FUTURE` | `false` |
| `CMS_MIN_POSTS` | same floor as staging |

### Production approval variable

GitHub → **Settings → Secrets and variables → Actions → Variables**

- `PRODUCTION_DEPLOY_APPROVERS` — comma-separated GitHub usernames

Approvers reply with **exactly** `approve`, `approved`, `lgtm`, `deny`, or `denied` on the auto-created deploy issue (the workflow initiator may self-approve if they are listed in `PRODUCTION_DEPLOY_APPROVERS`).

### Netlify (runtime preview only)

Netlify env (not GitHub): `SANITY_PROJECT_ID`, `SANITY_API_READ_TOKEN` (Viewer), `ARC_ADMIN_USERNAME`, `ARC_ADMIN_PASSWORD`, `ARC_ADMIN_SESSION_SECRET`.

## Sanity → GitHub webhooks

Publish in Studio does nothing to GitHub until webhooks exist.

### 1. Fine-grained GitHub token

1. Prefer a company service account.
2. GitHub → **Settings → Developer settings → Fine-grained personal access tokens → Generate**.
3. Resource owner: org that owns this repo.
4. Repository access: **Only select repositories** → `ArcWellnessWebsite`.
5. Permissions: **Actions: Read and write** only. No Contents.
6. Store the token in a password manager. Set a calendar reminder before expiry.
7. Sanity project admins may see webhook headers — that is why Contents must stay off.

### 2. Create webhooks in Sanity

Sanity → project → **API → Webhooks**. Free plan allows two.

| | Staging | Production |
|---|---|---|
| Name | `deploy-staging` | `publish-content` |
| Dataset | `staging` | `production` |
| URL | `https://api.github.com/repos/Ensemble-Digital-Labs/ArcWellnessWebsite/actions/workflows/deploy-staging.yml/dispatches` | `https://api.github.com/repos/Ensemble-Digital-Labs/ArcWellnessWebsite/actions/workflows/publish-content.yml/dispatches` |
| Projection | `{"ref":"staging"}` | `{"ref":"main"}` |
| Trigger on | Create, Update, Delete | same |
| Filter | `_type in ["post", "redirect"]` | same |
| HTTP method | POST | same |
| Drafts / versions | **Off** | **Off** |
| Headers | `Authorization: Bearer <token>` and `Accept: application/vnd.github+json` | same |

Enable the **staging** webhook when you want Publish-on-staging to rebuild Netlify. Keep the **production** webhook **disabled** until launch day.

### 3. Confirm

1. Staging: Publish a staging post → Actions shows **Deploy staging** (`workflow_dispatch`).
2. After launch: Publish a production post → Actions shows **Publish content**.

## `deploy-info.json` (live site)

After each successful production SSH upload, the site root gets `deploy-info.json`:

```json
{
  "commitSha": "<40-char approved code SHA>",
  "contentHash": "<sha256 of posts+redirects snapshot>",
  "postCount": 15,
  "deployedAt": "<ISO timestamp>"
}
```

`Publish content` reads this **over SSH** (not HTTPS), checks out that `commitSha`, syncs fresh Sanity content, and uploads. That way content publishes never ship unapproved code from newer `main` commits.

## Launch day (Sanity on production)

1. Stop adding posts to `data/insights-entries.json`.
2. Import into the `production` dataset (dry run first); review in Studio.
3. Set production env var `CONTENT_SOURCE=sanity`.
4. Merge `staging` → `main` and approve **Deploy production** as usual (writes `deploy-info.json`).
5. Compare live posts, listing, and sitemap with the previous version.
6. Enable the production Sanity webhook. Publish one small edit; confirm **Publish content** succeeds.
7. Invite the SEO manager. On Sanity Free, editors are Administrators.
8. Delete the one-time `arc-import-write` token.

Also check Cloudflare: Browser Cache TTL → **Respect Existing Headers**, and cache rules for HTML/XML. Confirm with:

```bash
curl -sI https://arcwellness.net/library/education/
```

## Rollback

1. Disable the production Sanity webhook.
2. Set production `CONTENT_SOURCE=json`.
3. Run **Deploy production** and approve it.

Posts that exist only in Sanity will disappear until you switch back to `sanity`.

## If a content publish fails

1. GitHub → Actions → **Publish content** → open the failed run.
2. Common causes: missing `deploy-info.json` (no approved code deploy yet), `CONTENT_SOURCE` not `sanity`, SSH secrets, Sanity sync floor (`CMS_MIN_POSTS`), or a bad post/image.
3. Fix the cause; re-Publish in Studio or re-run the workflow on `main`.
4. Code deploys still need the usual approval issue.

## Token renewal

- Renew the fine-grained GitHub webhook token before it expires; update both Sanity webhook Authorization headers.
- Renew Netlify / SSH deploy key / Sanity Viewer tokens when rotated; update GitHub or Netlify env as appropriate.

## Scheduled workflows on public repos

GitHub may disable scheduled workflows on public repositories after **60 days** without repository activity. If overnight future-dated posts stop appearing, check Actions for disabled schedules and re-enable **Publish content** / **Backup CMS content**.

`Publish content` runs daily at **07:30 UTC** (about 1:30–2:30 AM Chicago). GitHub cron can be delayed by hours; the workflow no longer requires the Chicago clock hour to be `00`, so a late run still picks up newly due posts. Scheduled runs with an unchanged content hash skip the upload.

## Local builds

```bash
# Netlify-style (Node runtime features)
npm run build

# GoDaddy static export (writes out/ + zip under deploy/godaddy/)
npm run build:godaddy
```

Manual GoDaddy fallback: see [`deploy/godaddy/DEPLOY.txt`](../deploy/godaddy/DEPLOY.txt).
