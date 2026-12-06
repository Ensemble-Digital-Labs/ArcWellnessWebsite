# Blog editor guide (Sanity)

Short guide for publishing posts on arcwellness.net. For deploy/webhook details see [DEPLOYMENT.md](./DEPLOYMENT.md).

## Where to write

1. Open the Arc Wellness Studio.
2. Choose the **Production** workspace (not Staging).
3. Create or edit a **Post**.

Staging is for developers testing the CMS. Real SEO posts belong in Production only — you do **not** copy posts across.

## Preview a draft

1. Fill in title, slug, body, and Featured image at minimum.
2. Click **Open preview**.
3. Sign in with the preview login if asked.
4. Check the draft on the staging site design. Drafts are not public.

You do not need to Publish to preview.

## Publish (go live)

1. In **Production**, click **Publish**.
2. After launch, that triggers a site rebuild. Wait up to about **30 minutes**.
3. Check the live URL: `https://arcwellness.net/blogs/your-slug/`

If it is still missing after 30 minutes, contact the engineering contact for this site (GitHub Actions → **Publish content** run, or a failed webhook).

## Schedule a future date

Set **Published at** to a future date (America/Chicago). The post can be Published in Sanity, but it will not appear on the live site until that calendar day. A daily job picks up newly due posts overnight.

## Edit a live post

1. Open it in **Production**.
2. Edit and **Publish** again.
3. Wait for the rebuild; the same URL updates.

## Unpublish

Prefer **Unpublish** over Delete. Unpublish removes it from the next live build. Before unpublishing, add a **Redirect** if other posts or marketing links still point at that URL.

## Redirect an old URL

Create a **Redirect** document in Production:

- **From slug** — the old blog slug (no `/blogs/` prefix).
- Point it at another post or a site path.

Publish the redirect, then publish or leave related posts as needed. The next content publish applies it.

## Checklist before Publish

- [ ] Correct workspace: **Production**
- [ ] Slug is final (changing it later needs a redirect)
- [ ] Featured image set
- [ ] Preview looks right
- [ ] Published date is intentional (today vs future)
